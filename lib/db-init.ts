import { randomUUID } from "node:crypto";

import { db } from "@/lib/db";
import {
  SETUP_MIGRATIONS,
  SETUP_SCHEMA_SQL,
} from "@/lib/setup-schema.generated";

/**
 * Why this exists
 * ---------------
 * `/setup` used to assume the database already had the schema, so a fresh
 * database produced "Failed to initialize system" and the only way forward was
 * `prisma migrate deploy` by hand — which defeats the point of a setup wizard
 * that also creates the first super admin.
 *
 * The setup route now provisions the schema itself. The DDL and the migration
 * checksums are generated from `prisma/schema.prisma` at build time
 * (`npm run db:setup-schema`) and committed, so the running application never
 * needs the Prisma CLI or a writable filesystem.
 */

export type SchemaState = "ready" | "uninitialized" | "unavailable";

export type EnsureSchemaResult = {
  ok: boolean;
  state: SchemaState;
  /** Statements executed, for the log line in the setup route. */
  applied: number;
  error?: string;
};

/** A single table that exists in every supported version of this schema. */
const PROBE_TABLE = "User";

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS \`_prisma_migrations\` (
  \`id\` VARCHAR(36) NOT NULL,
  \`checksum\` VARCHAR(64) NOT NULL,
  \`finished_at\` DATETIME(3) NULL,
  \`migration_name\` VARCHAR(255) NOT NULL,
  \`logs\` TEXT NULL,
  \`rolled_back_at\` DATETIME(3) NULL,
  \`started_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`applied_steps_count\` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`;

/**
 * Split a Prisma-generated MySQL script into single statements.
 *
 * A naive `split(";")` breaks on semicolons inside string defaults, so quotes
 * are tracked and escaped characters are skipped. `-- comment` lines are
 * dropped, since the raw comment text would otherwise become part of the next
 * statement.
 */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let quote: string | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];

    if (quote) {
      current += char;
      if (char === "\\") {
        index += 1;
        current += sql[index] ?? "";
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }

    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      current += char;
      continue;
    }

    if (char === "-" && sql[index + 1] === "-") {
      const newline = sql.indexOf("\n", index);
      index = newline === -1 ? sql.length : newline;
      current += "\n";
      continue;
    }

    if (char === ";") {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      continue;
    }

    current += char;
  }

  const trailing = current.trim();
  if (trailing) statements.push(trailing);

  return statements.filter(
    (statement) => !/^(-{2}|\/\*|\*\/)/.test(statement) && statement.length > 0
  );
}

export async function getSchemaState(): Promise<SchemaState> {
  try {
    const rows = await db.$queryRawUnsafe<Array<{ present: bigint | number }>>(
      "SELECT COUNT(*) AS present FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
      PROBE_TABLE
    );
    return Number(rows?.[0]?.present ?? 0) > 0 ? "ready" : "uninitialized";
  } catch (error) {
    console.error("[setup] database is not reachable:", error);
    return "unavailable";
  }
}

/**
 * Create the schema on an empty database and record the migrations as applied.
 *
 * Idempotent: tables are created with IF NOT EXISTS and migration rows are only
 * inserted when that name is missing, so a half-finished bootstrap can be
 * retried from the setup page without damage.
 */
export async function ensureDatabaseSchema(): Promise<EnsureSchemaResult> {
  const state = await getSchemaState();

  if (state === "ready") return { ok: true, state, applied: 0 };
  if (state === "unavailable") {
    return {
      ok: false,
      state,
      applied: 0,
      error:
        "The database is not reachable. Check DATABASE_URL (it must start with mysql://) and that the server accepts connections from this host.",
    };
  }

  const statements = splitSqlStatements(SETUP_SCHEMA_SQL);
  const creates = statements
    .filter((statement) => /^CREATE\s+TABLE/i.test(statement))
    .map((statement) =>
      statement.replace(/^CREATE\s+TABLE\s+/i, "CREATE TABLE IF NOT EXISTS ")
    );
  const alters = statements.filter(
    (statement) => !/^CREATE\s+TABLE/i.test(statement)
  );

  let applied = 0;

  try {
    for (const statement of creates) {
      await db.$executeRawUnsafe(statement);
      applied += 1;
    }

    // Foreign keys and indexes last, once every table exists. A statement that
    // already ran on a previous attempt is not an error here.
    for (const statement of alters) {
      try {
        await db.$executeRawUnsafe(statement);
        applied += 1;
      } catch (error) {
        console.warn(
          "[setup] skipping a constraint that already exists:",
          (error as Error)?.message?.split("\n")[0]
        );
      }
    }

    await db.$executeRawUnsafe(MIGRATIONS_TABLE);

    for (const migration of SETUP_MIGRATIONS) {
      await db.$executeRawUnsafe(
        "INSERT INTO `_prisma_migrations` (`id`, `checksum`, `finished_at`, `migration_name`, `logs`, `rolled_back_at`, `started_at`, `applied_steps_count`) " +
          "SELECT ?, ?, NOW(3), ?, NULL, NULL, NOW(3), 1 FROM DUAL " +
          "WHERE NOT EXISTS (SELECT 1 FROM `_prisma_migrations` WHERE `migration_name` = ?)",
        randomUUID(),
        migration.checksum,
        migration.name,
        migration.name
      );
    }
  } catch (error) {
    console.error("[setup] schema provisioning failed:", error);
    return {
      ok: false,
      state: "uninitialized",
      applied,
      error: (error as Error)?.message ?? "Schema provisioning failed",
    };
  }

  const after = await getSchemaState();
  return { ok: after === "ready", state: after, applied };
}
