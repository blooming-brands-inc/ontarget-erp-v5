import { getAllPlanPricing } from "@/lib/pricing";
import {
  PLAN_LIMITS,
  PLAN_PRICING,
  getTotalUserLimit,
  type PlanType,
} from "@/lib/plan-limits";
import { SiteHeader } from "@/components/stitch/site-header";
import { Hero } from "@/components/stitch/hero";
import { TrustChain } from "@/components/stitch/trust-chain";
import { Pillars } from "@/components/stitch/pillars";
import { Story } from "@/components/stitch/story";
import { VerificationLog } from "@/components/stitch/verification-log";
import { Faq } from "@/components/stitch/faq";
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
    "Everything for one company: staff and pay, invoices and books, projects, customers, your shop and your files. Ledger proof is optional.",
  GROWTH:
    "Two more companies and room for a bigger team. Each company keeps its own books, staff and customers.",
  ENTERPRISE:
    "Ten companies, 100 people included and 1 TB of storage.",
};

type PricingRow = Awaited<ReturnType<typeof getAllPlanPricing>>[number];

function describeLimits(plan: PlanType) {
  const limits = PLAN_LIMITS[plan];
  // Same helper the staff route enforces with (`app/api/workforce/staff`), so a
  // card can never advertise a seat count the API will not grant.
  const users = getTotalUserLimit(plan);

  // "Companies", not "entities": a buyer reads this line before they read anything
  // else, and the plan labels elsewhere say company.
  const companies =
    limits.companies === Infinity
      ? "Unlimited companies"
      : `${limits.companies} ${limits.companies === 1 ? "company" : "companies"}`;

  // Enterprise sells seats above the included 25; calling the included ones a flat
  // cap made the top plan read as smaller than Growth, which allows 50.
  const userLabel =
    users === Infinity
      ? "unlimited users"
      : `${users} people${plan === "ENTERPRISE" ? " included" : ""}`;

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
        <Story />
        <VerificationLog />
        <Pricing plans={buildPlans(pricingRows)} />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
