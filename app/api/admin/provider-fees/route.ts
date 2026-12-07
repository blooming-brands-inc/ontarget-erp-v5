import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI } from "@/lib/validate-session";
import {
  getProviderFeeInfo,
  saveProviderFee,
  syncProviderFeeFromStripe,
} from "@/lib/provider-fees";

/**
 * The provider fee (what Stripe charges us) shown next to the platform fee in
 * pricing management. Super admin only: it is an internal cost, not public
 * pricing, and unlike the platform fee it is not set by us.
 */

async function requireSuperAdmin(req: NextRequest) {
  const validation = await validateSessionForAPI(req);
  if (!validation.valid) return validation.response;
  if (validation.user.role !== "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "Unauthorized - Super Admin only" },
      { status: 403 }
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  const denial = await requireSuperAdmin(req);
  if (denial) return denial;

  try {
    return NextResponse.json({ providerFee: await getProviderFeeInfo() });
  } catch (error) {
    console.error("Error reading provider fee:", error);
    return NextResponse.json(
      { error: "Failed to read provider fee" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const denial = await requireSuperAdmin(req);
  if (denial) return denial;

  try {
    const body = await req.json();

    if (body?.action === "sync") {
      const result = await syncProviderFeeFromStripe();
      return NextResponse.json({ providerFee: result });
    }

    const percent = Number(body?.percent);
    const fixed = Number(body?.fixed);

    if (!Number.isFinite(percent) || !Number.isFinite(fixed)) {
      return NextResponse.json(
        { error: "percent and fixed must be numbers" },
        { status: 400 }
      );
    }
    if (percent < 0 || percent > 100) {
      return NextResponse.json(
        { error: "percent must be between 0 and 100" },
        { status: 400 }
      );
    }
    if (fixed < 0) {
      return NextResponse.json(
        { error: "fixed cannot be negative" },
        { status: 400 }
      );
    }

    const providerFee = await saveProviderFee({
      percent,
      fixed,
      updatedBy: null,
    });

    return NextResponse.json({ providerFee });
  } catch (error) {
    console.error("Error saving provider fee:", error);
    return NextResponse.json(
      { error: "Failed to save provider fee" },
      { status: 500 }
    );
  }
}
