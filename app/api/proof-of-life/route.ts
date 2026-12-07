import { NextRequest, NextResponse } from "next/server";
import { listPublicRecords } from "@/lib/life-proof";

export const dynamic = "force-dynamic";

/**
 * Public record feed: only ERP subscribers whose company switched Hedera
 * anchoring on. Nothing sensitive is returned - the company, the record type,
 * the anchoring identifiers and the timestamps.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requested = Number(searchParams.get("take") ?? 20);
    const cursor = searchParams.get("cursor");

    const page = await listPublicRecords({
      take: Number.isFinite(requested) ? requested : 20,
      cursor: cursor && cursor.length <= 64 ? cursor : null,
    });

    const response = NextResponse.json(page);
    response.headers.set(
      "Cache-Control",
      "public, max-age=30, stale-while-revalidate=60"
    );
    return response;
  } catch (error) {
    console.error("[proof-of-life] listing failed:", error);
    return NextResponse.json(
      { error: "Failed to load anchored records" },
      { status: 500 }
    );
  }
}
