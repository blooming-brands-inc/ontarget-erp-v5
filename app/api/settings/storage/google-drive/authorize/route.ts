import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { decryptStorageSecrets } from "@/lib/storage/adapters";

/**
 * Kicks off the Google Drive authorization. The client id/secret must already
 * be saved on the active GOOGLE_DRIVE provider row, because Google returns the
 * refresh token only after a real consent round trip.
 */
export async function GET(request: NextRequest) {
  const settingsUrl = new URL("/dashboard/settings", request.url);

  const validation = await validateSessionForAPI(request);
  if (!validation.valid) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!["SUPER_ADMIN", "ADMIN"].includes(validation.user.role)) {
    settingsUrl.searchParams.set("storageError", "forbidden");
    return NextResponse.redirect(settingsUrl);
  }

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
  if (!clientId) {
    settingsUrl.searchParams.set("storageError", "save_credentials_first");
    return NextResponse.redirect(settingsUrl);
  }

  const state = randomUUID();
  const cookieStore = await cookies();
  cookieStore.set("gd_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: process.env.NODE_ENV === "production",
  });

  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/settings/storage/google-drive/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  // drive.file grants access only to files this app creates.
  authUrl.searchParams.set("scope", "https://www.googleapis.com/auth/drive.file");
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent"); // forces a refresh_token every time
  authUrl.searchParams.set("include_granted_scopes", "true");
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl);
}
