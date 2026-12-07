import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import {
  encryptStorageSecrets,
  decryptStorageSecrets,
} from "@/lib/storage/adapters";

/**
 * Google redirects here after consent. The refresh token is written to the row
 * named by `gd_oauth_scope`: the global provider, or the company's own provider
 * row (created on first connection) so each ERP customer keeps an isolated
 * drive. Credentials themselves stay on the platform row.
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
  const scope = cookieStore.get("gd_oauth_scope")?.value || "GLOBAL";
  const isGlobal = scope === "GLOBAL";

  if (!code || !state || !expectedState || state !== expectedState) {
    settingsUrl.searchParams.set("storageError", "invalid_state");
    return NextResponse.redirect(settingsUrl);
  }
  cookieStore.delete("gd_oauth_state");
  cookieStore.delete("gd_oauth_scope");

  // Re-check access on the way back: the scope cookie is attacker-controllable
  // in principle, so a company token is only stored for a company the caller
  // can administer.
  if (!isGlobal && validation.user.role !== "SUPER_ADMIN") {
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

  const credentialRow = await db.storageProvider.findFirst({
    where: isGlobal
      ? { provider: "GOOGLE_DRIVE", isActive: true }
      : { provider: "GOOGLE_DRIVE", scope: "GLOBAL", isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  if (!credentialRow) {
    settingsUrl.searchParams.set("storageError", "save_credentials_first");
    return NextResponse.redirect(settingsUrl);
  }

  const credentialConfig = decryptStorageSecrets(
    JSON.parse(credentialRow.config || "{}") as Record<string, unknown>
  );
  const clientId =
    typeof credentialConfig.clientId === "string" ? credentialConfig.clientId : "";
  const clientSecret =
    typeof credentialConfig.clientSecret === "string"
      ? credentialConfig.clientSecret
      : "";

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

  if (isGlobal) {
    await db.storageProvider.update({
      where: { id: credentialRow.id },
      data: {
        config: JSON.stringify(
          encryptStorageSecrets({
            ...credentialConfig,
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

  // Company connection: keep the token on a per-company row and leave the
  // client id/secret where they are. `getCompanyStorage` merges them in.
  const existing = await db.storageProvider.findFirst({
    where: { provider: "GOOGLE_DRIVE", companyId: scope },
  });
  const existingConfig = existing
    ? decryptStorageSecrets(
        JSON.parse(existing.config || "{}") as Record<string, unknown>
      )
    : {};

  const nextConfig = JSON.stringify(
    encryptStorageSecrets({
      ...existingConfig,
      // A company row never stores platform credentials.
      clientId: "",
      clientSecret: "",
      refreshToken: tokenData.refresh_token,
    })
  );

  if (existing) {
    await db.storageProvider.update({
      where: { id: existing.id },
      data: {
        config: nextConfig,
        scope,
        isActive: true,
        isConnected: true,
        lastTestedAt: new Date(),
      },
    });
  } else {
    await db.storageProvider.create({
      data: {
        provider: "GOOGLE_DRIVE",
        scope,
        companyId: scope,
        config: nextConfig,
        isActive: true,
        isConnected: true,
        lastTestedAt: new Date(),
        createdById: validation.user.id,
      },
    });
  }

  settingsUrl.searchParams.set("storage", "google_drive_connected");
  return NextResponse.redirect(settingsUrl);
}
