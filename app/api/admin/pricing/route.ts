import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { clearPricingCache } from "@/lib/pricing";
import {
  annualMonthlyEquivalent,
  applyDiscountRule,
  roundMoney,
  type DiscountRule,
} from "@/lib/fees";

/**
 * Columns every deployment has, used when the promotion columns are not in the
 * database yet (a deploy that lands before its migration). The plan picker and
 * pricing management read this endpoint, so it must not 500 in that window.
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

export async function GET() {
  try {
    let pricing;

    try {
      pricing = await db.planPricing.findMany({
        orderBy: { monthlyPrice: "asc" },
      });
    } catch (error) {
      console.error(
        "Pricing read failed, retrying legacy columns:",
        error
      );
      const rows = await db.planPricing.findMany({
        orderBy: { monthlyPrice: "asc" },
        select: LEGACY_COLUMNS,
      });
      pricing = rows.map((row) => ({
        id: row.plan,
        ...row,
        promoDiscountType: null,
        promoValue: null,
        promoAppliesTo: null,
      }));
    }

    return NextResponse.json({ pricing });
  } catch (error) {
    console.error("Error fetching pricing:", error);
    return NextResponse.json(
      { error: "Failed to fetch pricing" },
      { status: 500 }
    );
  }
}

/**
 * The editable columns. Everything else in the body is ignored, so a stray
 * `id`, `plan` or `createdBy` cannot be written through this endpoint.
 */
const NUMERIC_FIELDS = [
  "monthlyPrice",
  "annualPrice",
  "annualPriceMonthly",
  "transactionFeePercent",
  "transactionFeeFixed",
  "baseStorageGB",
  "extraStoragePricePer100GB",
  "extraStoragePricePerGB",
] as const;

type NumericField = (typeof NUMERIC_FIELDS)[number];

/** Fields measured as a percentage, validated 0–100. */
const FEE_PERCENT_FIELDS = new Set<NumericField>(["transactionFeePercent"]);

type PromoUpdate = {
  promoDiscountType?: string | null;
  promoValue?: number | null;
  promoAppliesTo?: string | null;
  monthlyPromoPrice?: number | null;
  isPopular?: boolean;
};

export async function POST(req: NextRequest) {
  try {
    // Validate session and check for SUPER_ADMIN
    const validation = await validateSessionForAPI(req);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Unauthorized - Super Admin only" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { plan, pricing } = body;

    if (!plan || !pricing) {
      return NextResponse.json(
        { error: "Plan and pricing data required" },
        { status: 400 }
      );
    }

    // Validate plan
    const validPlans = ["ESSENTIAL", "GROWTH", "ENTERPRISE"];
    if (!validPlans.includes(plan)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    const updates: Partial<Record<NumericField, number>> & PromoUpdate = {};

    for (const field of NUMERIC_FIELDS) {
      const raw = pricing[field];
      if (raw === undefined || raw === null || raw === "") continue;

      const value = Number(raw);
      if (!Number.isFinite(value)) {
        return NextResponse.json(
          { error: `${field} must be a number` },
          { status: 400 }
        );
      }
      if (value < 0) {
        return NextResponse.json(
          { error: `${field} cannot be negative` },
          { status: 400 }
        );
      }
      if (FEE_PERCENT_FIELDS.has(field) && value > 100) {
        return NextResponse.json(
          { error: `${field} must be between 0 and 100` },
          { status: 400 }
        );
      }
      updates[field] = value;
    }

    // The per-month figure for annual billing is derived, never trusted from
    // the client: annualPrice / 12 is what the pricing page advertises and what
    // the annual checkout compares against.
    if (updates.annualPrice !== undefined) {
      updates.annualPrice = roundMoney(updates.annualPrice);
      updates.annualPriceMonthly = annualMonthlyEquivalent(updates.annualPrice);
    }

    const existing = await db.planPricing.findUnique({ where: { plan } });
    const effectiveMonthly = updates.monthlyPrice ?? existing?.monthlyPrice ?? 0;
    const effectiveAnnual = updates.annualPrice ?? existing?.annualPrice ?? 0;

    // Flexible promotion. This is the source of truth; monthlyPromoPrice is
    // derived from it so the marketing surfaces keep showing a promo price.
    if ("promoDiscountType" in pricing) {
      const rawType =
        typeof pricing.promoDiscountType === "string"
          ? pricing.promoDiscountType.trim().toUpperCase()
          : "";

      if (
        rawType === "" ||
        rawType === "NONE" ||
        pricing.promoDiscountType === null
      ) {
        updates.promoDiscountType = null;
        updates.promoValue = null;
        updates.promoAppliesTo = null;
        updates.monthlyPromoPrice = null;
      } else {
        if (rawType !== "PERCENT" && rawType !== "FLAT") {
          return NextResponse.json(
            { error: "promoDiscountType must be PERCENT or FLAT" },
            { status: 400 }
          );
        }

        const value = Number(pricing.promoValue);
        if (!Number.isFinite(value) || value <= 0) {
          return NextResponse.json(
            { error: "promoValue must be greater than 0" },
            { status: 400 }
          );
        }
        if (rawType === "PERCENT" && value > 100) {
          return NextResponse.json(
            { error: "A percentage promotion must be between 0 and 100" },
            { status: 400 }
          );
        }
        if (rawType === "FLAT" && value > effectiveMonthly) {
          return NextResponse.json(
            { error: "A flat promotion cannot exceed the monthly price" },
            { status: 400 }
          );
        }

        const appliesTo =
          pricing.promoAppliesTo === "EVERY_MONTH"
            ? "EVERY_MONTH"
            : "FIRST_MONTH";

        const rule: DiscountRule = {
          discountType: rawType,
          value,
          appliesTo,
        };

        updates.promoDiscountType = rawType;
        updates.promoValue = value;
        updates.promoAppliesTo = appliesTo;
        updates.monthlyPromoPrice = applyDiscountRule(
          effectiveMonthly,
          effectiveAnnual,
          "MONTHLY",
          rule
        ).firstPeriod;
      }
    } else if ("monthlyPromoPrice" in pricing) {
      // Legacy path: a bare promo price with no rule behind it.
      const raw = pricing.monthlyPromoPrice;
      if (raw === null || raw === "") {
        updates.monthlyPromoPrice = null;
      } else if (raw !== undefined) {
        const value = Number(raw);
        if (!Number.isFinite(value)) {
          return NextResponse.json(
            { error: "monthlyPromoPrice must be a number" },
            { status: 400 }
          );
        }
        updates.monthlyPromoPrice = value;
      }
    }

    if (typeof pricing.isPopular === "boolean") {
      updates.isPopular = pricing.isPopular;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No pricing fields to update" },
        { status: 400 }
      );
    }

    // Update or create pricing
    const updated = await db.planPricing.upsert({
      where: { plan },
      update: {
        ...updates,
        createdBy: user.id,
        updatedAt: new Date(),
      },
      // The required columns have no database default, so a first-time create
      // fills whatever the form did not send rather than failing the whole save.
      create: {
        plan,
        monthlyPrice: updates.monthlyPrice ?? 0,
        annualPrice: updates.annualPrice ?? (updates.monthlyPrice ?? 0) * 12,
        annualPriceMonthly:
          updates.annualPriceMonthly ?? updates.monthlyPrice ?? 0,
        transactionFeePercent: updates.transactionFeePercent ?? 0,
        transactionFeeFixed: updates.transactionFeeFixed ?? 0,
        baseStorageGB: updates.baseStorageGB ?? 0,
        extraStoragePricePer100GB: updates.extraStoragePricePer100GB ?? 0,
        extraStoragePricePerGB: updates.extraStoragePricePerGB ?? 0,
        monthlyPromoPrice: updates.monthlyPromoPrice ?? null,
        promoDiscountType: updates.promoDiscountType ?? null,
        promoValue: updates.promoValue ?? null,
        promoAppliesTo: updates.promoAppliesTo ?? null,
        isPopular: updates.isPopular ?? false,
        createdBy: user.id,
      },
    });

    // The saved price is what customers pay, so every surface that renders it
    // must drop what it is holding: the in-process pricing cache and the cached
    // pages that read the row.
    clearPricingCache();
    revalidatePath("/");
    revalidatePath("/select-plan");

    return NextResponse.json({ success: true, pricing: updated });
  } catch (error) {
    console.error("Error updating pricing:", error);
    return NextResponse.json(
      { error: "Failed to update pricing" },
      { status: 500 }
    );
  }
}
