import { db } from "./db";
import { getPlanPricing } from "./pricing";
import { PLAN_PRICING, type PlanType } from "./plan-limits";
import { computeFeeCents } from "./fees";

/**
 * The platform fee is stored on the plan's pricing row (`transactionFeePercent`
 * and `transactionFeeFixed`), which is what the super admin edits in pricing
 * management. Falling back to the compiled defaults only matters before a row
 * exists.
 *
 * This used to read a hardcoded `PLATFORM_FEE_BY_PLAN` map (Essential 3.9,
 * Growth 3.5, Enterprise 3.2), so a fee saved in pricing management changed the
 * landing page but not the amount actually withheld. The fixed component was
 * not charged at all.
 */
async function resolvePlatformFee(planName: string): Promise<{
  percent: number;
  fixed: number;
}> {
  const configured = await getPlanPricing(planName as PlanType);
  if (configured) {
    return {
      percent: configured.transactionFeePercent ?? 0,
      fixed: configured.transactionFeeFixed ?? 0,
    };
  }

  const fallback = PLAN_PRICING[planName as PlanType];
  if (fallback && typeof fallback.transactionFeePercent === "number") {
    return {
      percent: fallback.transactionFeePercent,
      fixed: fallback.transactionFeeFixed ?? 0,
    };
  }

  return { percent: 0, fixed: 0 };
}

/**
 * Calculate platform fee for a storefront transaction
 * @param companyId - Company making the sale
 * @param amountInCents - Transaction amount in cents
 * @returns Object with fee percentage, fee amount in cents, and net amount
 */
export async function calculatePlatformFee(
  companyId: string,
  amountInCents: number
): Promise<{
  feePercent: number;
  feeFixed: number;
  feeAmountCents: number;
  netAmountCents: number;
  planName: string;
}> {
  // Get company with subscription and plan
  const company = await db.company.findUnique({
    where: { id: companyId },
    include: {
      subscriberSubscriptions: {
        where: { status: "ACTIVE" },
        select: {
          plan: true,
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!company) {
    throw new Error(`Company not found: ${companyId}`);
  }

  // Check for custom platform fee override
  if (company.customPlatformFeePercent !== null) {
    const feePercent = Number(company.customPlatformFeePercent);
    const feeAmountCents = computeFeeCents(amountInCents, feePercent, 0);
    return {
      feePercent,
      feeFixed: 0,
      feeAmountCents,
      netAmountCents: amountInCents - feeAmountCents,
      planName: "Custom",
    };
  }

  // Get active subscription
  const subscription = company.subscriberSubscriptions[0];
  if (!subscription) {
    throw new Error(`No active subscription found for company: ${companyId}`);
  }

  const planName = subscription.plan;
  const { percent, fixed } = await resolvePlatformFee(planName);

  if (percent === 0 && fixed === 0) {
    console.warn(`No platform fee configured for plan: ${planName}`);
  }

  const feeAmountCents = computeFeeCents(amountInCents, percent, fixed);

  return {
    feePercent: percent,
    feeFixed: fixed,
    feeAmountCents,
    netAmountCents: amountInCents - feeAmountCents,
    planName,
  };
}

/**
 * Check if company should use platform fees
 * (i.e., they're using the fallback root gateway instead of their own connected account)
 * @param companyId - Company ID
 * @returns boolean - true if platform fees should apply
 */
export async function shouldChargePlatformFee(
  companyId: string
): Promise<boolean> {
  const company = await db.company.findUnique({
    where: { id: companyId },
    select: {
      stripeConnectedAccountId: true,
      stripeAccountStatus: true,
    },
  });

  if (!company) {
    return false;
  }

  // Only charge platform fees if they DON'T have an active connected account
  // (i.e., they're using the root/fallback gateway)
  return !(
    company.stripeConnectedAccountId && company.stripeAccountStatus === "active"
  );
}

/**
 * Get platform fee info for display purposes
 * @param companyId - Company ID
 * @returns Platform fee information
 */
export async function getPlatformFeeInfo(companyId: string): Promise<{
  hasConnectedAccount: boolean;
  accountStatus: string | null;
  willChargeFee: boolean;
  feePercent: number;
  feeFixed: number;
  planName: string;
}> {
  const company = await db.company.findUnique({
    where: { id: companyId },
    include: {
      subscriberSubscriptions: {
        where: { status: "ACTIVE" },
        select: {
          plan: true,
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!company) {
    throw new Error(`Company not found: ${companyId}`);
  }

  const hasConnectedAccount =
    !!company.stripeConnectedAccountId &&
    company.stripeAccountStatus === "active";

  const subscription = company.subscriberSubscriptions[0];
  const planName = subscription?.plan ?? "NONE";

  let feePercent = 0;
  let feeFixed = 0;

  if (company.customPlatformFeePercent !== null) {
    feePercent = Number(company.customPlatformFeePercent);
  } else if (subscription) {
    const resolved = await resolvePlatformFee(planName);
    feePercent = resolved.percent;
    feeFixed = resolved.fixed;
  }

  return {
    hasConnectedAccount,
    accountStatus: company.stripeAccountStatus,
    willChargeFee: !hasConnectedAccount,
    feePercent,
    feeFixed,
    planName,
  };
}
