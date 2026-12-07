import { randomUUID } from "node:crypto";

import { db } from "@/lib/db";
import {
  SETUP_MIGRATIONS,
  SETUP_SCHEMA_SQL,
} from "@/lib/setup-schema.generated";

/**
 * Why this exists
 * ---------------
 * `/hashora-corp` used to assume the database already had the schema, so a fresh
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

/**
 * Prisma's bookkeeping table, in PostgreSQL's shape. Prisma creates this
 * itself during `migrate deploy`; the bootstrap has to create it so a later
 * CLI run sees an up-to-date database instead of replaying migrations against
 * tables that exist.
 */
const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
  "id" VARCHAR(36) NOT NULL,
  "checksum" VARCHAR(64) NOT NULL,
  "finished_at" TIMESTAMPTZ,
  "migration_name" VARCHAR(255) NOT NULL,
  "logs" TEXT,
  "rolled_back_at" TIMESTAMPTZ,
  "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "applied_steps_count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("id")
)`;

/**
 * Split a Prisma-generated PostgreSQL script into single statements.
 *
 * A naive `split(";")` breaks on semicolons inside string literals and inside
 * dollar-quoted bodies (`$$ … $$`, `$tag$ … $tag$`), which Prisma emits for
 * enum guards and functions. Single, double and backtick quotes are tracked
 * too, and `-- comment` lines are dropped so the comment text cannot leak into
 * the next statement.
 */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let quote: string | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];

    if (quote) {
      current += char;
      if (char === "\\" && quote === "'") {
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

    // Dollar-quoted body: $tag$ … $tag$
    if (char === "$") {
      const rest = sql.slice(index);
      const opening = rest.match(/^\$[A-Za-z0-9_]*\$/);
      if (opening) {
        const tag = opening[0];
        const closeAt = sql.indexOf(tag, index + tag.length);
        if (closeAt !== -1) {
          current += sql.slice(index, closeAt + tag.length);
          index = closeAt + tag.length - 1;
          continue;
        }
      }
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

/**
 * PostgreSQL has no `CREATE TYPE IF NOT EXISTS` and no `ADD CONSTRAINT IF NOT
 * EXISTS`, so a retry of a partially applied bootstrap reports duplicates.
 * Those specific SQLSTATEs mean "already there", everything else is real.
 */
function isBenignDuplicate(error: unknown): boolean {
  const candidate = error as {
    code?: string;
    meta?: { code?: string };
    message?: string;
  };
  const code = candidate?.meta?.code ?? candidate?.code;
  if (code === "42710" || code === "42P07" || code === "42P06") return true;
  return /already exists/i.test(candidate?.message ?? "");
}

function addIfNotExists(statement: string): string {
  if (/^CREATE TABLE\s+/i.test(statement)) {
    return statement.replace(/^CREATE TABLE\s+/i, "CREATE TABLE IF NOT EXISTS ");
  }
  if (/^CREATE (UNIQUE )?INDEX\s+/i.test(statement)) {
    return statement.replace(
      /^CREATE (UNIQUE )?INDEX\s+/i,
      (_match, unique: string | undefined) =>
        `CREATE ${unique ?? ""}INDEX IF NOT EXISTS `
    );
  }
  return statement;
}

export async function getSchemaState(): Promise<SchemaState> {
  try {
    const rows = await db.$queryRawUnsafe<Array<{ present: bigint | number }>>(
      "SELECT COUNT(*) AS present FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = $1",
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
 * Idempotent: types, tables and indexes are created only when missing,
 * duplicate-constraint errors are tolerated, and migration rows are inserted
 * only when that name is absent — so a half-finished bootstrap can be retried
 * from the setup page.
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
        "The database is not reachable. Check DATABASE_URL (it must start with postgres:// or postgresql://) and that the server accepts connections from this host.",
    };
  }

  const statements = splitSqlStatements(SETUP_SCHEMA_SQL);

  // Enums first (tables reference them), then tables, then indexes, then the
  // foreign keys and other alterations that need every table to exist.
  const types: string[] = [];
  const tables: string[] = [];
  const indexes: string[] = [];
  const rest: string[] = [];

  for (const statement of statements) {
    if (/^CREATE TYPE\s+/i.test(statement)) types.push(statement);
    else if (/^CREATE TABLE\s+/i.test(statement)) tables.push(addIfNotExists(statement));
    else if (/^CREATE (UNIQUE )?INDEX\s+/i.test(statement))
      indexes.push(addIfNotExists(statement));
    else rest.push(statement);
  }

  let pending = [...types, ...tables, ...indexes, ...rest];
  const total = pending.length;
  let applied = 0;

  try {
    // Two passes: the second picks up anything that failed only because a
    // dependency had not been created yet in the first.
    for (let pass = 0; pass < 2 && pending.length > 0; pass += 1) {
      const failed: string[] = [];
      for (const statement of pending) {
        try {
          await db.$executeRawUnsafe(statement);
          applied += 1;
        } catch (error) {
          if (isBenignDuplicate(error)) continue;
          failed.push(statement);
        }
      }
      pending = failed;
    }

    if (pending.length > 0) {
      const first = pending[0].replace(/\s+/g, " ").slice(0, 160);
      throw new Error(
        `${pending.length} of ${total} schema statements failed; first: ${first}`
      );
    }

    await db.$executeRawUnsafe(MIGRATIONS_TABLE);

    for (const migration of SETUP_MIGRATIONS) {
      await db.$executeRawUnsafe(
        'INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count") ' +
          "SELECT $1, $2, now(), $3, NULL, NULL, now(), 1 " +
          'WHERE NOT EXISTS (SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $4)',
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
