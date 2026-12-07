import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";

/**
 * Coupon codes the super admin creates. A coupon is a percentage discount, a
 * flat rate amount off, the legacy "whole price becomes $X" flat fee, or a free
 * trial, and it can apply to the first month only or every month.
 */

const DISCOUNT_TYPES = ["PERCENTAGE", "AMOUNT_OFF", "FLAT_FEE", "FREE_TRIAL"];

function serialise(coupon: {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  flatFeeAmount: unknown;
  percentageOff: number | null;
  amountOff: unknown;
  appliesTo: string;
  freeTrialDays: number | null;
  isActive: boolean;
  expiresAt: Date | null;
  maxUses: number | null;
  timesUsed: number;
  createdAt: Date;
}) {
  return {
    id: coupon.id,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    flatFeeAmount:
      coupon.flatFeeAmount === null || coupon.flatFeeAmount === undefined
        ? null
        : Number(coupon.flatFeeAmount),
    percentageOff: coupon.percentageOff,
    amountOff:
      coupon.amountOff === null || coupon.amountOff === undefined
        ? null
        : Number(coupon.amountOff),
    appliesTo: coupon.appliesTo,
    freeTrialDays: coupon.freeTrialDays,
    isActive: coupon.isActive,
    expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
    maxUses: coupon.maxUses,
    timesUsed: coupon.timesUsed,
    createdAt: coupon.createdAt.toISOString(),
  };
}

async function listCoupons() {
  return db.promoCode.findMany({ orderBy: { createdAt: "desc" } });
}

async function requireSuperAdmin(req: NextRequest) {
  const validation = await validateSessionForAPI(req);
  if (!validation.valid) return { denial: validation.response };
  if (validation.user.role !== "SUPER_ADMIN") {
    return {
      denial: NextResponse.json(
        { error: "Unauthorized - Super Admin only" },
        { status: 403 }
      ),
    };
  }
  return { user: validation.user };
}

export async function GET(req: NextRequest) {
  const { denial } = await requireSuperAdmin(req);
  if (denial) return denial;

  try {
    const coupons = (await listCoupons()).map(serialise);
    return NextResponse.json({ coupons });
  } catch (error) {
    console.error("Error listing coupons:", error);
    return NextResponse.json(
      { error: "Failed to list coupons" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { user, denial } = await requireSuperAdmin(req);
  if (denial) return denial;

  try {
    const body = await req.json();
    const code =
      typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";

    if (!code) {
      return NextResponse.json({ error: "Code is required" }, { status: 400 });
    }
    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
      return NextResponse.json(
        {
          error:
            "Code must be 3-40 characters: letters, numbers, hyphen or underscore",
        },
        { status: 400 }
      );
    }

    const discountType = body?.discountType;
    if (!DISCOUNT_TYPES.includes(discountType)) {
      return NextResponse.json(
        { error: "Invalid discount type" },
        { status: 400 }
      );
    }

    const appliesTo =
      body?.appliesTo === "EVERY_MONTH" ? "EVERY_MONTH" : "FIRST_MONTH";

    const percentageOff =
      body?.percentageOff === undefined ||
      body?.percentageOff === null ||
      body?.percentageOff === ""
        ? null
        : Number(body.percentageOff);
    const amountOff =
      body?.amountOff === undefined ||
      body?.amountOff === null ||
      body?.amountOff === ""
        ? null
        : Number(body.amountOff);
    const flatFeeAmount =
      body?.flatFeeAmount === undefined ||
      body?.flatFeeAmount === null ||
      body?.flatFeeAmount === ""
        ? null
        : Number(body.flatFeeAmount);
    const freeTrialDays =
      body?.freeTrialDays === undefined ||
      body?.freeTrialDays === null ||
      body?.freeTrialDays === ""
        ? null
        : Number(body.freeTrialDays);
    const maxUses =
      body?.maxUses === undefined || body?.maxUses === null || body?.maxUses === ""
        ? null
        : Number(body.maxUses);

    for (const [label, value] of [
      ["percentageOff", percentageOff],
      ["amountOff", amountOff],
      ["flatFeeAmount", flatFeeAmount],
    ] as const) {
      if (value !== null && (!Number.isFinite(value) || value < 0)) {
        return NextResponse.json(
          { error: `${label} must be a positive number` },
          { status: 400 }
        );
      }
    }

    if (percentageOff !== null && percentageOff > 100) {
      return NextResponse.json(
        { error: "percentageOff must be between 0 and 100" },
        { status: 400 }
      );
    }

    if (discountType === "PERCENTAGE" && !percentageOff) {
      return NextResponse.json(
        { error: "A percentage coupon needs a percentageOff" },
        { status: 400 }
      );
    }
    if (discountType === "AMOUNT_OFF" && !amountOff) {
      return NextResponse.json(
        { error: "A flat rate coupon needs an amountOff" },
        { status: 400 }
      );
    }
    if (discountType === "FLAT_FEE" && !flatFeeAmount) {
      return NextResponse.json(
        { error: "A flat fee coupon needs a flatFeeAmount" },
        { status: 400 }
      );
    }
    if (discountType === "FREE_TRIAL" && !freeTrialDays) {
      return NextResponse.json(
        { error: "A free trial coupon needs freeTrialDays" },
        { status: 400 }
      );
    }
    if (freeTrialDays !== null && (!Number.isInteger(freeTrialDays) || freeTrialDays < 0)) {
      return NextResponse.json(
        { error: "freeTrialDays must be a whole number" },
        { status: 400 }
      );
    }
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
      return NextResponse.json(
        { error: "maxUses must be a whole number of at least 1, or empty" },
        { status: 400 }
      );
    }

    let expiresAt: Date | null = null;
    if (body?.expiresAt) {
      const parsed = new Date(body.expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "expiresAt must be a valid date" },
          { status: 400 }
        );
      }
      expiresAt = parsed;
    }

    const isActive = body?.isActive === undefined ? true : Boolean(body.isActive);

    // Only the amount that belongs to the chosen type is stored, so an old
    // value cannot keep applying after the type changes.
    const stored = {
      description:
        typeof body?.description === "string" && body.description.trim()
          ? body.description.trim()
          : null,
      discountType,
      appliesTo,
      percentageOff: discountType === "PERCENTAGE" ? percentageOff : null,
      amountOff: discountType === "AMOUNT_OFF" ? amountOff : null,
      flatFeeAmount: discountType === "FLAT_FEE" ? flatFeeAmount : null,
      freeTrialDays: discountType === "FREE_TRIAL" ? freeTrialDays : null,
      maxUses,
      expiresAt,
      isActive,
      createdBy: user?.id ?? null,
    };

    const coupon = await db.promoCode.upsert({
      where: { code },
      update: stored,
      create: { code, ...stored, timesUsed: 0 },
    });

    return NextResponse.json({ success: true, coupon: serialise(coupon) });
  } catch (error) {
    console.error("Error saving coupon:", error);
    return NextResponse.json(
      { error: "Failed to save coupon" },
      { status: 500 }
    );
  }
}
