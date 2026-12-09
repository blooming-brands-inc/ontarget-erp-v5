import { db } from "@/lib/db";
import { decrypt, migrateLegacyRowSecrets } from "@/lib/encryption";
import { createPaymentProvider } from "@/lib/payment-providers";
import { PaymentProviderName } from "@/lib/payment-providers/constants";
import type { PaymentGateway, Prisma } from "@prisma/client";

/**
 * Payments service helpers for root-company checkout
 */

interface PriceConfig {
  priceId: string;
  [key: string]: unknown;
}

interface GatewayConfig {
  prices?: Record<string, PriceConfig>;
  [key: string]: unknown;
}

/**
 * Re-encrypt any legacy CBC secret on the gateway as AES-256-GCM before it is
 * used, so a Stripe key written by the deleted lib/crypto.ts is migrated on first
 * read instead of being served through the retired primitive.
 */
async function migrateLegacySecrets(gateway: PaymentGateway): Promise<void> {
  await migrateLegacyRowSecrets(
    gateway,
    GATEWAY_SECRET_FIELDS,
    (id, updates) =>
      db.paymentGateway.update({
        where: { id },
        data: updates as Prisma.PaymentGatewayUpdateInput,
      }),
  );
}

/** Every encrypted column on a payment gateway row. */
const GATEWAY_SECRET_FIELDS = [
  "publicKey",
  "secretKey",
  "webhookSecret",
] as const satisfies readonly (keyof PaymentGateway & string)[];


/**
 * Get the payment gateway for the root company
 * @returns The root company's enabled payment gateway, or null if not found
 */
export async function getRootGateway() {
  const root = await db.company.findFirst({ where: { isRoot: true } });
  if (!root) return null;

  // Prefer an enabled gateway that has a publishable key configured (avoid returning gateways
  // with null publicKey which will cause clients to fail when fetching the publishable key)
  let gateway = await db.paymentGateway.findFirst({
    where: { companyId: root.id, isEnabled: true, publicKey: { not: null } },
  });

  if (!gateway) {
    // Fallback to any enabled gateway
    gateway = await db.paymentGateway.findFirst({
      where: { companyId: root.id, isEnabled: true },
    });
  }

  if (!gateway) return null;
  await migrateLegacySecrets(gateway);
  return gateway;
}

/**
 * Get the payment gateway for a specific company
 * @param companyId - The company ID to look up
 * @returns The company's enabled payment gateway, or null if not found
 */
export async function getGatewayForCompany(companyId: string) {
  if (!companyId) return null;

  // Prefer a gateway with a configured publicKey to avoid missing publishable key errors
  let gateway = await db.paymentGateway.findFirst({
    where: { companyId, isEnabled: true, publicKey: { not: null } },
  });

  if (!gateway) {
    gateway = await db.paymentGateway.findFirst({
      where: { companyId, isEnabled: true },
    });
  }

  if (!gateway) return null;
  await migrateLegacySecrets(gateway);
  return gateway;
}

/**
 * Instantiate a Stripe provider from a payment gateway record
 * @param gateway - The payment gateway database record
 * @returns A configured Stripe payment provider instance
 * @throws Error if gateway is invalid or not configured for Stripe
 */
export function instantiateStripeProviderFromGateway(gateway: PaymentGateway) {
  if (!gateway)
    throw new Error(
      "Failed to instantiate provider: No payment gateway configured"
    );
  if (gateway.provider !== PaymentProviderName.STRIPE) {
    throw new Error(
      `Failed to instantiate provider: Expected ${PaymentProviderName.STRIPE}, got ${gateway.provider}`
    );
  }

  const secretKey = gateway.secretKey ? decrypt(gateway.secretKey) : undefined;
  if (!secretKey)
    throw new Error(
      "Failed to instantiate provider: No secret key configured for gateway"
    );

  // Security: Validate key format matches test mode setting
  // Restricted keys (rk_) are valid for server-side calls and must pass too.
  const isKeyTest =
    secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_");
  const isKeyLive =
    secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_");

  if (!isKeyTest && !isKeyLive) {
    throw new Error(
      "Failed to instantiate provider: Invalid Stripe secret key format"
    );
  }

  if (gateway.isTestMode && isKeyLive) {
    throw new Error(
      "Security Error: Test mode is enabled but live Stripe key detected. Please use test keys (sk_test_...)"
    );
  }

  if (!gateway.isTestMode && isKeyTest) {
    throw new Error(
      "Security Error: Live mode is enabled but test Stripe key detected. Please use live keys (sk_live_...)"
    );
  }

  const webhookSecret = gateway.webhookSecret
    ? decrypt(gateway.webhookSecret)
    : undefined;

  return createPaymentProvider(PaymentProviderName.STRIPE, {
    secretKey,
    webhookSecret,
    isTestMode: gateway.isTestMode,
  });
}

/**
 * Get the Stripe price ID for a subscription plan from gateway config
 * @param gateway - The payment gateway database record
 * @param plan - The plan name (e.g., "basic", "professional")
 * @returns The Stripe price ID, or null if not found
 */
export function getPriceIdForPlan(
  gateway: PaymentGateway,
  plan: string
): string | null {
  try {
    const cfg = (gateway.config as GatewayConfig) || {};
    const prices = cfg.prices || {};
    return prices[plan]?.priceId || null;
  } catch (error) {
    console.error("Error getting price ID for plan:", error);
    return null;
  }
}

/**
 * Get the plan name from a Stripe price ID
 * @param gateway - The payment gateway database record
 * @param priceId - The Stripe price ID
 * @returns The plan name, or null if not found
 */
export function getPlanFromPriceId(
  gateway: PaymentGateway,
  priceId: string
): string | null {
  try {
    const cfg = (gateway.config as GatewayConfig) || {};
    const prices = cfg.prices || {};
    for (const [plan, entry] of Object.entries(prices)) {
      if (entry?.priceId === priceId) return plan;
    }
    return null;
  } catch (error) {
    console.log("Error getting plan from price ID:", error);
    return null;
  }
}

/**
 * Get the Stripe price ID for a plan from the root company gateway
 * @param plan - The plan name
 * @returns The Stripe price ID, or null if not found
 */
export async function getRootPriceId(plan: string) {
  const gateway = await getRootGateway();
  if (!gateway) return null;
  return getPriceIdForPlan(gateway, plan);
}

const paymentsService = {
  getRootGateway,
  getGatewayForCompany,
  instantiateStripeProviderFromGateway,
  getPriceIdForPlan,
  getPlanFromPriceId,
  getRootPriceId,
};

export default paymentsService;
