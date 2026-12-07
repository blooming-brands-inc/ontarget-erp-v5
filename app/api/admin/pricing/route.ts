import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { clearPricingCache } from "@/lib/pricing";
import { annualMonthlyEquivalent, roundMoney } from "@/lib/fees";

export async function GET() {
  try {
    const pricing = await db.planPricing.findMany({
      orderBy: { monthlyPrice: "asc" },
    });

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

    const updates: Partial<Record<NumericField, number>> & {
      monthlyPromoPrice?: number | null;
      isPopular?: boolean;
    } = {};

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

    // Only the promo price may be cleared.
    if ("monthlyPromoPrice" in pricing) {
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
