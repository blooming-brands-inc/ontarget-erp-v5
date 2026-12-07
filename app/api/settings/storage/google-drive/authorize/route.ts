import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { decryptStorageSecrets } from "@/lib/storage/adapters";

/**
 * Kicks off Google Drive authorization.
 *
 * `?scope=GLOBAL` connects the platform's shared drive and needs the client
 * id/secret saved on the global provider row. `?scope=<companyId>` connects a
 * company's own drive: it reuses the platform OAuth client the super admin
 * configured, verifies the caller owns or administers that company, and never
 * asks the customer for a client id or secret.
 */
export async function GET(request: NextRequest) {
  const settingsUrl = new URL("/dashboard/settings", request.url);
  const scope = request.nextUrl.searchParams.get("scope") || "GLOBAL";
  const isGlobal = scope === "GLOBAL";

  const validation = await validateSessionForAPI(request);
  if (!validation.valid) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isGlobal) {
    if (!["SUPER_ADMIN", "ADMIN"].includes(validation.user.role)) {
      settingsUrl.searchParams.set("storageError", "forbidden");
      return NextResponse.redirect(settingsUrl);
    }
  } else if (validation.user.role !== "SUPER_ADMIN") {
    // Company connection: the owner of the workspace, or an admin of it. That
    // covers an ERP customer connecting their own drive with one click.
    const company = await db.company.findFirst({
      where: {
        id: scope,
        OR: [
          { ownerId: validation.user.id },
          { members: { some: { userId: validation.user.id, role: "ADMIN" } } },
        ],
      },
      select: { id: true },
    });

    if (!company) {
      settingsUrl.searchParams.set("storageError", "forbidden");
      return NextResponse.redirect(settingsUrl);
    }
  }

  // Client credentials come from the platform configuration in both cases; a
  // company row only ever stores its own refresh token.
  const credentialProvider = await db.storageProvider.findFirst({
    where: isGlobal
      ? { provider: "GOOGLE_DRIVE", isActive: true }
      : { provider: "GOOGLE_DRIVE", scope: "GLOBAL", isActive: true },
    orderBy: { updatedAt: "desc" },
  });

  if (!credentialProvider) {
    settingsUrl.searchParams.set("storageError", "save_credentials_first");
    return NextResponse.redirect(settingsUrl);
  }

  const config = decryptStorageSecrets(
    JSON.parse(credentialProvider.config || "{}") as Record<string, unknown>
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
  // Which provider row the returned token belongs to.
  cookieStore.set("gd_oauth_scope", scope, {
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
