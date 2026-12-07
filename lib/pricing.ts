import { db } from "@/lib/db";
import { PLAN_LIMITS, type PlanType } from "@/lib/plan-limits";

type PricingData = {
  name: string;
  monthlyPrice: number;
  monthlyPromoPrice: number | null;
  annualPrice: number;
  annualPriceMonthly: number;
  promoDiscountType: string | null;
  promoValue: number | null;
  promoAppliesTo: string | null;
  transactionFee: string;
  transactionFeePercent: number;
  transactionFeeFixed: number;
  baseStorageGB: number;
  extraStoragePricePer100GB: number;
  extraStoragePricePerGB: number;
  isPopular: boolean;
};

/**
 * Columns every deployment has. Used only when the promotion columns are not
 * in the database yet (a deploy that lands before its migration), so the
 * public pricing pages keep rendering instead of falling back to defaults.
 */
const LEGACY_COLUMNS = {
  plan: true,
  monthlyPrice: true,
  monthlyPromoPrice: true,
  annualPrice: true,
  annualPriceMonthly: true,
  transactionFeePercent: true,
  transactionFeeFixed: true,
  baseStorageGB: true,
  extraStoragePricePer100GB: true,
  extraStoragePricePerGB: true,
  isPopular: true,
} as const;

type PricingRow = {
  plan: string;
  monthlyPrice: number;
  monthlyPromoPrice: number | null;
  annualPrice: number;
  annualPriceMonthly: number;
  transactionFeePercent: number;
  transactionFeeFixed: number;
  baseStorageGB: number;
  extraStoragePricePer100GB: number;
  extraStoragePricePerGB: number;
  isPopular: boolean;
};

function toPricingData(row: PricingRow): PricingData {
  return {
    name: row.plan,
    monthlyPrice: row.monthlyPrice,
    monthlyPromoPrice: row.monthlyPromoPrice,
    annualPrice: row.annualPrice,
    annualPriceMonthly: row.annualPriceMonthly,
    promoDiscountType: null,
    promoValue: null,
    promoAppliesTo: null,
    transactionFee: `${row.transactionFeePercent}% + $${row.transactionFeeFixed}`,
    transactionFeePercent: row.transactionFeePercent,
    transactionFeeFixed: row.transactionFeeFixed,
    baseStorageGB: row.baseStorageGB,
    extraStoragePricePer100GB: row.extraStoragePricePer100GB,
    extraStoragePricePerGB: row.extraStoragePricePerGB,
    isPopular: row.isPopular,
  };
}

// Cache for pricing to avoid excessive DB calls
let pricingCache: Map<string, PricingData> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 60000; // 1 minute cache

/**
 * Get pricing for a specific plan from database
 * Falls back to hardcoded values if database is unavailable
 */
export async function getPlanPricing(plan: PlanType) {
  try {
    // Check cache first
    const now = Date.now();
    if (pricingCache && now - cacheTimestamp < CACHE_TTL) {
      const cached = pricingCache.get(plan);
      if (cached) return cached;
    }

    let pricingData: PricingData | null = null;

    try {
      const pricing = await db.planPricing.findUnique({ where: { plan } });

      if (pricing) {
        pricingData = {
          name: plan,
          monthlyPrice: pricing.monthlyPrice,
          monthlyPromoPrice: pricing.monthlyPromoPrice,
          annualPrice: pricing.annualPrice,
          annualPriceMonthly: pricing.annualPriceMonthly,
          promoDiscountType: pricing.promoDiscountType,
          promoValue: pricing.promoValue,
          promoAppliesTo: pricing.promoAppliesTo,
          transactionFee: `${pricing.transactionFeePercent}% + $${pricing.transactionFeeFixed}`,
          transactionFeePercent: pricing.transactionFeePercent,
          transactionFeeFixed: pricing.transactionFeeFixed,
          baseStorageGB: pricing.baseStorageGB,
          extraStoragePricePer100GB: pricing.extraStoragePricePer100GB,
          extraStoragePricePerGB: pricing.extraStoragePricePerGB,
          isPopular: pricing.isPopular,
        };
      }
    } catch (error) {
      // Promotion columns not in the database yet: read what exists.
      console.error(
        "Plan pricing read failed, retrying legacy columns:",
        error
      );
      const legacy = await db.planPricing.findUnique({
        where: { plan },
        select: LEGACY_COLUMNS,
      });
      if (legacy) pricingData = toPricingData(legacy);
    }

    if (!pricingData) return null;

    // Update cache
    if (!pricingCache) pricingCache = new Map();
    pricingCache.set(plan, pricingData);
    cacheTimestamp = now;

    return pricingData;
  } catch (error) {
    console.error("Error fetching plan pricing:", error);
    return null;
  }
}

/**
 * Get all plan pricing from database
 */
export async function getAllPlanPricing() {
  try {
    let pricing: PricingData[] = [];

    try {
      const rows = await db.planPricing.findMany({
        orderBy: { monthlyPrice: "asc" },
      });

      pricing = rows.map((p) => ({
        name: p.plan,
        monthlyPrice: p.monthlyPrice,
        monthlyPromoPrice: p.monthlyPromoPrice,
        annualPrice: p.annualPrice,
        annualPriceMonthly: p.annualPriceMonthly,
        promoDiscountType: p.promoDiscountType,
        promoValue: p.promoValue,
        promoAppliesTo: p.promoAppliesTo,
        transactionFee: `${p.transactionFeePercent}% + $${p.transactionFeeFixed}`,
        transactionFeePercent: p.transactionFeePercent,
        transactionFeeFixed: p.transactionFeeFixed,
        baseStorageGB: p.baseStorageGB,
        extraStoragePricePer100GB: p.extraStoragePricePer100GB,
        extraStoragePricePerGB: p.extraStoragePricePerGB,
        isPopular: p.isPopular,
      }));
    } catch (error) {
      // Promotion columns not in the database yet: read what exists.
      console.error(
        "Plan pricing list failed, retrying legacy columns:",
        error
      );
      const rows = await db.planPricing.findMany({
        orderBy: { monthlyPrice: "asc" },
        select: LEGACY_COLUMNS,
      });
      pricing = rows.map(toPricingData);
    }

    return pricing.map((p) => ({
      id: p.name,
      name: p.name,
      monthlyPrice: p.monthlyPrice,
      monthlyPromoPrice: p.monthlyPromoPrice,
      annualPrice: p.annualPrice,
      annualPriceMonthly: p.annualPriceMonthly,
      promoDiscountType: p.promoDiscountType,
      promoValue: p.promoValue,
      promoAppliesTo: p.promoAppliesTo,
      transactionFee: p.transactionFee,
      transactionFeePercent: p.transactionFeePercent,
      transactionFeeFixed: p.transactionFeeFixed,
      baseStorageGB: p.baseStorageGB,
      extraStoragePricePer100GB: p.extraStoragePricePer100GB,
      extraStoragePricePerGB: p.extraStoragePricePerGB,
      isPopular: p.isPopular,
      limits: PLAN_LIMITS[p.name as PlanType],
    }));
  } catch (error) {
    console.error("Error fetching all plan pricing:", error);
    return [];
  }
}

/**
 * Clear the pricing cache (call this after updating pricing)
 */
export function clearPricingCache() {
  pricingCache = null;
  cacheTimestamp = 0;
}
