import { NextRequest, NextResponse } from "next/server";
import { resetMonthlyBudgets } from "@/lib/hedera/cost-manager";

/**
 * POST /api/cron/reset-hedera-budgets
 * Cron endpoint to reset monthly Hedera budgets
 *
 * Should be called at the start of each month via:
 * - Vercel Cron Job
 * - External cron service (with auth token)
 * - Manual trigger for testing
 */
export async function POST(request: NextRequest) {
  try {
    // Verify cron secret to prevent unauthorized access. This endpoint resets
    // every company's budget, so it must fail closed when the secret is unset.
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      console.error(
        "[Cron] CRON_SECRET is not set; refusing to reset Hedera budgets."
      );
      return NextResponse.json(
        { error: "Cron endpoint is not configured" },
        { status: 503 }
      );
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await resetMonthlyBudgets();

    return NextResponse.json({
      success: true,
      message: "Monthly budgets reset successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to reset monthly budgets:", error);
    return NextResponse.json(
      {
        error: "Failed to reset budgets",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// Allow GET for manual testing in development
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }

  return POST(request);
}
