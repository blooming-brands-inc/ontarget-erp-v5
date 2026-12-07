import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/db-init";
import { getEnvAdminCredentials, type EnvAdminCredentials } from "@/lib/env-admin";

/** Same cost as the wizard (`app/api/setup/initialize`), so hashes stay interchangeable. */
const BCRYPT_COST = 10;

export type EnvAdminBootstrapResult =
  | { status: "skipped" }
  | { status: "created" | "promoted" | "exists"; email: string }
  | { status: "failed"; error: string };

let inFlight: Promise<EnvAdminBootstrapResult> | null = null;

/**
 * Provision the super admin described by ADMIN_EMAIL/ADMIN_PASSWORD.
 *
 * Idempotent and once-per-process: the first caller does the work, later callers
 * await the same promise. A deployment without those variables is untouched.
 */
export function ensureEnvSuperAdmin(): Promise<EnvAdminBootstrapResult> {
  if (!inFlight) {
    inFlight = bootstrap().catch((error: unknown) => ({
      status: "failed" as const,
      error: error instanceof Error ? error.message : String(error),
    }));
  }
  return inFlight;
}

async function bootstrap(): Promise<EnvAdminBootstrapResult> {
  const credentials = getEnvAdminCredentials();
  if (!credentials) return { status: "skipped" };

  // A deployment that configures an account should not need a manual migration
  // step first. This is a no-op once the schema exists.
  const schema = await ensureDatabaseSchema();
  if (!schema.ok) {
    return {
      status: "failed",
      error:
        schema.error ??
        "The database schema could not be prepared, so the super admin was not created.",
    };
  }

  const existingSuperAdmin = await db.user.findFirst({
    where: { role: "SUPER_ADMIN" },
  });

  if (existingSuperAdmin) {
    // Never replace a live account from the environment: an operator who changes
    // the admin password in the app must not have it silently reverted at the
    // next restart. Report the mismatch so it is visible in the logs.
    const existingEmail = existingSuperAdmin.email ?? "(no email on record)";
    if (existingEmail.toLowerCase() !== credentials.email) {
      console.warn(
        `[setup] ADMIN_EMAIL (${credentials.email}) does not match the existing super admin (${existingEmail}); the environment credentials are not applied.`
      );
    }
    return { status: "exists", email: existingEmail };
  }

  const password = await bcrypt.hash(credentials.password, BCRYPT_COST);
  const existingUser = await db.user.findUnique({
    where: { email: credentials.email },
  });

  if (existingUser) {
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existingUser.id },
        data: {
          password,
          role: "SUPER_ADMIN",
          plan: "SUPER_USER",
          emailVerified: existingUser.emailVerified ?? new Date(),
        },
      });
      await ensureRootCompany(tx, existingUser.id, credentials);
    });
    console.log(`[setup] promoted ${credentials.email} to SUPER_ADMIN`);
    return { status: "promoted", email: credentials.email };
  }

  await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: credentials.name,
        email: credentials.email,
        password,
        role: "SUPER_ADMIN",
        plan: "SUPER_USER",
        emailVerified: new Date(),
      },
    });
    await ensureRootCompany(tx, user.id, credentials);
  });

  console.log(`[setup] created SUPER_ADMIN ${credentials.email} from environment`);
  return { status: "created", email: credentials.email };
}

/**
 * The root company, its membership and staff record, and geo settings — the same
 * rows `app/api/setup/initialize` creates, so an environment-provisioned install
 * is indistinguishable from a wizard-provisioned one.
 */
async function ensureRootCompany(
  tx: Prisma.TransactionClient,
  userId: string,
  credentials: EnvAdminCredentials
) {
  const existingRoot = await tx.company.findFirst({ where: { isRoot: true } });

  const company =
    existingRoot ??
    (await tx.company.create({
      data: {
        name: credentials.companyName,
        slogan: "People Driven & AI Insight",
        description: `Welcome to ${credentials.companyName}`,
        ownerId: userId,
        isRoot: true,
      },
    }));

  const member = await tx.companyMember.findFirst({
    where: { userId, companyId: company.id },
  });
  if (!member) {
    await tx.companyMember.create({
      data: { userId, companyId: company.id, role: "ADMIN" },
    });
  }

  const staff = await tx.companyStaff.findFirst({
    where: { userId, companyId: company.id },
  });
  if (!staff) {
    await tx.companyStaff.create({
      data: {
        userId,
        companyId: company.id,
        role: "ADMIN",
        jobTitle: credentials.jobTitle,
        employmentType: "FULL_TIME",
        status: "ACTIVE",
        hireDate: new Date(),
        payRate: null,
        payFrequency: "HOURLY",
      },
    });
  }

  const geo = await tx.geoTrackingSetting.findFirst();
  if (!geo) {
    await tx.geoTrackingSetting.create({
      data: { enabled: true, provider: "IP_API" },
    });
  }
}
