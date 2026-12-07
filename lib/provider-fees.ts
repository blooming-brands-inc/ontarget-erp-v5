import Stripe from "stripe";
import { db } from "./db";
import { decrypt } from "./encryption";
import { PROVIDER_FEE_DEFAULTS, fitFeeLine, roundMoney } from "./fees";

export { fitFeeLine };

/**
 * What the payment provider actually charges per transaction, read from the
 * provider and stored separately from the platform fee.
 *
 * The platform fee is a business decision the super admin edits in pricing
 * management. This is a cost of doing business that Stripe reports on each
 * charge (the `fee` on a balance transaction), so it is measured from real
 * transactions instead of being typed in by hand.
 */

export const PROVIDER = "STRIPE";

export type ProviderFeeSource = "PROVIDER_SYNC" | "MANUAL" | "PUBLISHED";

export interface ProviderFeeInfo {
  provider: string;
  percent: number;
  fixed: number;
  source: ProviderFeeSource | string;
  sampleCount: number;
  lastSyncedAt: string | null;
  description: string;
}

const SOURCE_DESCRIPTIONS: Record<string, string> = {
  PROVIDER_SYNC: "Measured from real charges on our payment provider account",
  MANUAL: "Entered by a super admin",
  PUBLISHED: "Provider's published rate (not yet synced from the account)",
};

/** Current provider fee: the stored row, or the published rate before one exists. */
export async function getProviderFeeInfo(): Promise<ProviderFeeInfo> {
  let row: Awaited<ReturnType<typeof db.providerFee.findUnique>> = null;
  try {
    row = await db.providerFee.findUnique({ where: { provider: PROVIDER } });
  } catch (error) {
    // The table arrives with a migration. Until then the published rate is the
    // honest answer, and pricing management should still load.
    console.error("Provider fee table unavailable, using published rate:", error);
  }

  if (!row) {
    return {
      provider: PROVIDER_FEE_DEFAULTS.provider,
      percent: PROVIDER_FEE_DEFAULTS.percent,
      fixed: PROVIDER_FEE_DEFAULTS.fixed,
      source: "PUBLISHED",
      sampleCount: 0,
      lastSyncedAt: null,
      description: SOURCE_DESCRIPTIONS.PUBLISHED,
    };
  }

  return {
    provider: PROVIDER_FEE_DEFAULTS.provider,
    percent: row.percent,
    fixed: row.fixed,
    source: row.source,
    sampleCount: row.sampleCount,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    description:
      SOURCE_DESCRIPTIONS[row.source] ?? SOURCE_DESCRIPTIONS.PUBLISHED,
  };
}

/** Store a rate the super admin typed in. */
export async function saveProviderFee(input: {
  percent: number;
  fixed: number;
  updatedBy?: string | null;
}): Promise<ProviderFeeInfo> {
  const percent = roundMoney(Math.min(Math.max(input.percent, 0), 100));
  const fixed = roundMoney(Math.max(input.fixed, 0));

  await db.providerFee.upsert({
    where: { provider: PROVIDER },
    update: { percent, fixed, source: "MANUAL", updatedBy: input.updatedBy ?? null },
    create: {
      provider: PROVIDER,
      percent,
      fixed,
      source: "MANUAL",
      updatedBy: input.updatedBy ?? null,
    },
  });

  return getProviderFeeInfo();
}

type FeeSample = { amountCents: number; feeCents: number };

async function resolveStripeKey(): Promise<string | null> {
  if (process.env.STRIPE_SECRET_KEY) return process.env.STRIPE_SECRET_KEY;

  const rootCompany = await db.company.findFirst({
    where: { isRoot: true },
    select: { id: true },
  });
  if (!rootCompany) return null;

  const gateway = await db.paymentGateway.findFirst({
    where: {
      companyId: rootCompany.id,
      provider: "stripe",
      isEnabled: true,
      secretKey: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!gateway?.secretKey) return null;

  try {
    return decrypt(gateway.secretKey).trim();
  } catch (error) {
    console.error("Could not decrypt the Stripe key for provider-fee sync:", error);
    return null;
  }
}

/**
 * Reads recent charges from Stripe and stores the rate they imply. Nothing is
 * written when Stripe is not connected or has no charge history yet; the
 * caller gets a reason instead of a silent zero.
 */
export async function syncProviderFeeFromStripe(): Promise<
  ProviderFeeInfo & { synced: boolean; reason?: string }
> {
  const secretKey = await resolveStripeKey();
  if (!secretKey) {
    return {
      ...(await getProviderFeeInfo()),
      synced: false,
      reason:
        "Stripe is not connected. Add the platform Stripe key, or enter the provider rate by hand.",
    };
  }

  let samples: FeeSample[] = [];
  try {
    const stripe = new Stripe(secretKey, { apiVersion: "2025-10-29.clover" });
    const transactions = await stripe.balanceTransactions.list({ limit: 100 });

    samples = transactions.data
      .filter(
        (transaction) =>
          transaction.currency === "usd" &&
          transaction.amount > 0 &&
          transaction.fee > 0 &&
          (transaction.type === "charge" || transaction.type === "payment")
      )
      .map((transaction) => ({
        amountCents: transaction.amount,
        feeCents: transaction.fee,
      }));
  } catch (error) {
    console.error("Stripe provider-fee sync failed:", error);
    return {
      ...(await getProviderFeeInfo()),
      synced: false,
      reason: "Stripe rejected the request. Check the platform key and try again.",
    };
  }

  const fitted = fitFeeLine(samples);
  if (!fitted) {
    return {
      ...(await getProviderFeeInfo()),
      synced: false,
      reason: "No charges with fees yet, so there is nothing to measure.",
    };
  }

  await db.providerFee.upsert({
    where: { provider: PROVIDER },
    update: {
      percent: fitted.percent,
      fixed: fitted.fixed,
      source: "PROVIDER_SYNC",
      sampleCount: fitted.sampleCount,
      lastSyncedAt: new Date(),
      updatedBy: null,
    },
    create: {
      provider: PROVIDER,
      percent: fitted.percent,
      fixed: fitted.fixed,
      source: "PROVIDER_SYNC",
      sampleCount: fitted.sampleCount,
      lastSyncedAt: new Date(),
    },
  });

  return { ...(await getProviderFeeInfo()), synced: true };
}
