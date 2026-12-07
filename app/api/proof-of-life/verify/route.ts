import { NextRequest, NextResponse } from "next/server";
import { verifyPublicRecord } from "@/lib/life-proof";

export const dynamic = "force-dynamic";

/**
 * Public verification for a guest holding a transaction id (Hashscan form
 * `0.0.x-secs-nanos` or SDK form `0.0.x@secs.nanos`) or the SHA-256 hash that
 * was anchored. A transaction id is additionally checked against Hedera's
 * mirror node, so a match in our database is never the only evidence.
 */
export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("query") ?? "").trim();

  if (!query) {
    return NextResponse.json(
      { error: "Provide a Hedera transaction ID or a SHA-256 hash" },
      { status: 400 }
    );
  }
  if (query.length > 128) {
    return NextResponse.json(
      { error: "That is too long to be a transaction ID or a hash" },
      { status: 400 }
    );
  }

  try {
    const result = await verifyPublicRecord(query);
    const response = NextResponse.json(result);
    // Verification is a lookup of current state; never cache it at the edge.
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("[proof-of-life] verification failed:", error);
    return NextResponse.json(
      { error: "Failed to verify that record" },
      { status: 500 }
    );
  }
}
