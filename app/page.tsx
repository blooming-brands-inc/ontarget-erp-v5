import { getAllPlanPricing } from "@/lib/pricing";
import { PLAN_LIMITS, PLAN_PRICING, type PlanType } from "@/lib/plan-limits";
import { SiteHeader } from "@/components/stitch/site-header";
import { Hero } from "@/components/stitch/hero";
import { TrustChain } from "@/components/stitch/trust-chain";
import { Pillars } from "@/components/stitch/pillars";
import { VerificationLog } from "@/components/stitch/verification-log";
import { Pricing, type PlanCard } from "@/components/stitch/pricing";
import { FinalCta } from "@/components/stitch/final-cta";
import { SiteFooter } from "@/components/stitch/site-footer";

// Plan prices are edited by the SUPER_ADMIN in pricing management and must be
// what a visitor sees on the next request. Rendered statically, the page baked
// the prices in at build time, so an edit only appeared after the next deploy.
export const dynamic = "force-dynamic";

const PLAN_ORDER: PlanType[] = ["ESSENTIAL", "GROWTH", "ENTERPRISE"];

const PLAN_SUMMARY: Record<string, string> = {
  ESSENTIAL:
    "Core ERP, Hedera Consensus notarization, and the public Trust Score badge. HR, accounting, projects, hosting, CMS and AI site builder replace about $430/month of separate tools.",
  GROWTH:
    "Multi-party revenue splits, zero-knowledge lender portals, and custom branding. Adds the ecommerce storefront and multi-entity books: about $1,600/month of tools replaced.",
  ENTERPRISE:
    "Dedicated Hedera topic isolation, 24/7 support, SLA and custom cold-storage vaults. Unlimited entities with 25 seats included, then per-seat bands — replacing roughly $3,600/month of separate systems.",
};

type PricingRow = Awaited<ReturnType<typeof getAllPlanPricing>>[number];

function describeLimits(plan: PlanType) {
  const limits = PLAN_LIMITS[plan];
  const users =
    limits.adminAccounts +
    limits.managerAccounts +
    limits.staffAccounts +
    limits.contractorAccounts +
    limits.supplierAccounts;

  const companies =
    limits.companies === Infinity ? "Unlimited entities" : `${limits.companies} ${limits.companies === 1 ? "entity" : "entities"}`;

  const userLabel =
    users === Infinity ? "unlimited users" : `${users} users`;

  const storage =
    limits.storageGB === Infinity
      ? "unlimited storage"
      : limits.storageGB >= 1024
        ? `${limits.storageGB / 1024} TB storage`
        : `${limits.storageGB} GB storage`;

  return `${companies} • ${userLabel} • ${storage}`;
}

/**
 * Merges the live plan pricing rows with the seeded defaults so the homepage
 * still renders real numbers before the pricing table has been populated.
 */
function buildPlans(rows: PricingRow[]): PlanCard[] {
  const byPlan = new Map(rows.map((row) => [row.id, row]));

  return PLAN_ORDER.map((plan) => {
    const row = byPlan.get(plan);
    const fallback = PLAN_PRICING[plan];

    const monthly = row?.monthlyPrice ?? fallback.monthlyPrice;
    const annualMonthly = row?.annualPriceMonthly ?? fallback.annualPriceMonthly ?? fallback.annualPrice / 12;
    const annualTotal = row?.annualPrice ?? fallback.annualPrice;

    return {
      id: plan,
      name: fallback.name,
      limits: describeLimits(plan),
      summary: PLAN_SUMMARY[plan],
      monthly,
      promoMonthly: row?.monthlyPromoPrice ?? fallback.monthlyPromoPrice ?? null,
      promoAppliesTo: row?.promoAppliesTo ?? null,
      annualMonthly,
      annualSavings: Math.max(0, monthly * 12 - annualTotal),
      popular: row?.isPopular ?? Boolean(fallback.isPopular),
    };
  });
}

export default async function Homepage() {
  const pricingRows = await getAllPlanPricing();

  return (
    <div className="ot-root min-h-screen">
      <SiteHeader />
      <main>
        <Hero />
        <TrustChain />
        <Pillars />
        <VerificationLog />
        <Pricing plans={buildPlans(pricingRows)} />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
