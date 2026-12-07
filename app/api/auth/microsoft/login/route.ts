import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/auth/microsoft/login
// Initiates Microsoft OAuth flow
export async function GET(request: NextRequest) {
  try {
    // Get plan from query parameter (if coming from register page)
    const { searchParams } = new URL(request.url);
    const plan = searchParams.get("plan");

    // Get Microsoft OAuth settings from database
    const oauthSettings = await db.oAuthProviderSetting.findUnique({
      where: { provider: "microsoft" },
    });

    if (!oauthSettings || !oauthSettings.enabled) {
      return NextResponse.json(
        { error: "Microsoft OAuth is not enabled" },
        { status: 400 }
      );
    }

    if (!oauthSettings.clientId) {
      return NextResponse.json(
        { error: "Microsoft OAuth is not properly configured" },
        { status: 500 }
      );
    }

    // Build Microsoft OAuth authorization URL
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/microsoft/callback`;
    const scope = "openid email profile User.Read";

    // "common" accepts any Microsoft directory. A single-tenant app registration
    // has to use its own tenant id, otherwise Entra rejects the request with
    // AADSTS50194.
    const tenant = oauthSettings.tenantId?.trim() || "common";
    const authUrl = new URL(
      `https://login.microsoftonline.com/${encodeURIComponent(
        tenant
      )}/oauth2/v2.0/authorize`
    );
    authUrl.searchParams.set("client_id", oauthSettings.clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", scope);
    authUrl.searchParams.set("response_mode", "query");
    authUrl.searchParams.set("prompt", "select_account");

    // Pass plan through state parameter if provided
    if (plan && ["ESSENTIAL", "GROWTH", "ENTERPRISE"].includes(plan)) {
      authUrl.searchParams.set("state", JSON.stringify({ plan }));
    }

    // Redirect user to Microsoft OAuth consent screen
    return NextResponse.redirect(authUrl.toString());
  } catch (error) {
    console.error("Error initiating Microsoft OAuth:", error);
    return NextResponse.json(
      { error: "Failed to initiate Microsoft authentication" },
      { status: 500 }
    );
  }
}
