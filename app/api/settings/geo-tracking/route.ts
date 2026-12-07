import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";

// Returned to the client in place of a stored key, so the real key never leaves
// the server. If it comes back in a request it means "keep what you have".
const MASKED_API_KEY = "••••••••";

export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);

    if (!validation.valid) {
      console.error("[Geo Tracking GET] Validation failed:", validation.reason);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (validation.user.role !== "SUPER_ADMIN") {
      console.error(
        "[Geo Tracking GET] User is not SUPER_ADMIN:",
        validation.user.role
      );
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await db.geoTrackingSetting.findFirst();

    return NextResponse.json({
      enabled: settings?.enabled || false,
      provider: settings?.provider || "IP_API",
      apiKey: settings?.apiKey ? MASKED_API_KEY : "",
    });
  } catch (error) {
    console.error("Error fetching geo tracking settings:", error);
    console.error("Error details:", JSON.stringify(error, null, 2));
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);

    if (!validation.valid) {
      console.error(
        "[Geo Tracking POST] Validation failed:",
        validation.reason
      );
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (validation.user.role !== "SUPER_ADMIN") {
      console.error(
        "[Geo Tracking POST] User is not SUPER_ADMIN:",
        validation.user.role
      );
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const { enabled, provider, apiKey: submittedApiKey } = body;
    // Never persist the mask: an untouched field must keep the stored key.
    const apiKey =
      submittedApiKey === MASKED_API_KEY ? undefined : submittedApiKey;

    // Validate provider
    const validProviders = ["IP_API", "IPINFO", "IPGEOLOCATION"];
    if (provider && !validProviders.includes(provider)) {
      return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
    }

    // Check if settings exist
    const existing = await db.geoTrackingSetting.findFirst();

    if (existing) {
      // Update existing settings
      await db.geoTrackingSetting.update({
        where: { id: existing.id },
        data: {
          enabled: enabled !== undefined ? enabled : existing.enabled,
          provider: provider || existing.provider,
          apiKey: apiKey !== undefined ? apiKey || null : existing.apiKey,
          updatedAt: new Date(),
        },
      });
    } else {
      // Create new settings
      await db.geoTrackingSetting.create({
        data: {
          enabled: enabled ?? false,
          provider: provider || "IP_API",
          apiKey: apiKey || null,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving geo tracking settings:", error);
    console.error("Error stack:", error instanceof Error ? error.stack : "N/A");
    console.error("Error details:", JSON.stringify(error, null, 2));
    return NextResponse.json(
      {
        error: "Failed to save settings",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
