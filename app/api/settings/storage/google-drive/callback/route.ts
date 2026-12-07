import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import {
  decryptStorageSecrets,
  encryptStorageSecrets,
} from "@/lib/storage/adapters";

/**
 * Google redirects here after consent. Stores the refresh token (encrypted) on
 * the active GOOGLE_DRIVE provider so uploads can run without a user present.
 */
export async function GET(request: NextRequest) {
  const settingsUrl = new URL("/dashboard/settings", request.url);

  const validation = await validateSessionForAPI(request);
  if (!validation.valid) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const error = request.nextUrl.searchParams.get("error");
  if (error) {
    settingsUrl.searchParams.set("storageError", error);
    return NextResponse.redirect(settingsUrl);
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gd_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    settingsUrl.searchParams.set("storageError", "invalid_state");
    return NextResponse.redirect(settingsUrl);
  }
  cookieStore.delete("gd_oauth_state");

  const provider = await db.storageProvider.findFirst({
    where: { provider: "GOOGLE_DRIVE", isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  if (!provider) {
    settingsUrl.searchParams.set("storageError", "save_credentials_first");
    return NextResponse.redirect(settingsUrl);
  }

  const config = decryptStorageSecrets(
    JSON.parse(provider.config || "{}") as Record<string, unknown>
  );
  const clientId = typeof config.clientId === "string" ? config.clientId : "";
  const clientSecret =
    typeof config.clientSecret === "string" ? config.clientSecret : "";

  if (!clientId || !clientSecret) {
    settingsUrl.searchParams.set("storageError", "save_credentials_first");
    return NextResponse.redirect(settingsUrl);
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/settings/storage/google-drive/callback`,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const tokenData = (await tokenResponse.json().catch(() => ({}))) as {
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResponse.ok || !tokenData.refresh_token) {
    console.error(
      "Google Drive token exchange failed:",
      tokenData.error_description || tokenData.error
    );
    settingsUrl.searchParams.set(
      "storageError",
      tokenData.error === "invalid_client"
        ? "invalid_client"
        : "no_refresh_token"
    );
    return NextResponse.redirect(settingsUrl);
  }

  await db.storageProvider.update({
    where: { id: provider.id },
    data: {
      config: JSON.stringify(
        encryptStorageSecrets({
          ...config,
          refreshToken: tokenData.refresh_token,
        })
      ),
      isConnected: true,
      lastTestedAt: new Date(),
    },
  });

  settingsUrl.searchParams.set("storage", "google_drive_connected");
  return NextResponse.redirect(settingsUrl);
}
