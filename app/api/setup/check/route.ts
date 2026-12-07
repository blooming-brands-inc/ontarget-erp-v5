import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureEnvSuperAdmin } from "@/lib/bootstrap-admin";
import { getSchemaState } from "@/lib/db-init";
import { isEnvAdminConfigured } from "@/lib/env-admin";

export async function GET() {
  // A deployment that supplies ADMIN_EMAIL/ADMIN_PASSWORD owns its super admin:
  // the account is provisioned here (idempotently, once per process) and the
  // wizard is reported as locked so it can never create a second one.
  if (isEnvAdminConfigured()) {
    const bootstrap = await ensureEnvSuperAdmin();

    if (bootstrap.status === "failed") {
      return NextResponse.json(
        {
          hasSetup: false,
          needsSetup: false,
          setupLocked: true,
          managedBy: "env",
          schema: "unavailable",
          error: `Setup is managed by ADMIN_EMAIL and ADMIN_PASSWORD, but the super admin could not be provisioned: ${bootstrap.error}`,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      hasSetup: true,
      needsSetup: false,
      setupLocked: true,
      managedBy: "env",
      schema: await getSchemaState(),
    });
  }

  try {
    const schema = await getSchemaState();

    // No tables yet is not an error: /setup creates them. Reading `user` here
    // used to throw P2021 and surface as "Failed to check setup status".
    if (schema === "uninitialized") {
      return NextResponse.json({
        hasSetup: false,
        needsSetup: true,
        schema,
      });
    }

    if (schema === "unavailable") {
      return NextResponse.json({
        hasSetup: false,
        needsSetup: true,
        schema,
        error:
          "The database is not reachable. Check DATABASE_URL (it must start with postgres:// or postgresql://) and that the server accepts connections from this host.",
      });
    }

    // Check if any SUPER_ADMIN exists
    const superAdmin = await db.user.findFirst({
      where: {
        role: "SUPER_ADMIN",
      },
    });

    return NextResponse.json({
      hasSetup: !!superAdmin,
      needsSetup: !superAdmin,
      schema,
    });
  } catch (error) {
    console.error("Error checking setup status:", error);
    return NextResponse.json(
      {
        error:
          "Failed to check setup status",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
