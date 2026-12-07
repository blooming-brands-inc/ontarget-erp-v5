import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Repair the cosmetic damage a pasted connection string picks up.
 *
 * The live deployment answered every Prisma query with
 * `error: Error validating datasource `db`: the URL must start with the
 * protocol `<scheme>://`` because `DATABASE_URL` held
 * `postgres: //user:pass@host:5432/db` — one stray space after the scheme. A
 * hosting dashboard keeps characters that a `.env` parser would normalise,
 * quotes included, and Prisma refuses the value before it ever dials.
 *
 * Only wrapping quotes and whitespace directly after the scheme are removed.
 * Everything else — credentials, host, port, path, query — is left exactly as
 * given, so a genuinely wrong host or password still fails loudly instead of
 * being silently reinterpreted. Callers log when a repair happened; the value
 * itself is never logged.
 */
export function normalizeDatabaseUrl(
  raw: string | undefined
): string | undefined {
  if (!raw) return raw;

  let value = raw.trim();

  const first = value.charAt(0);
  if (
    (first === '"' || first === "'") &&
    value.length > 1 &&
    value.charAt(value.length - 1) === first
  ) {
    value = value.slice(1, -1).trim();
  }

  // `postgres: //host` -> `postgres://host`. Only the gap between the scheme and
  // the authority is touched; a space inside credentials stays and is rejected.
  value = value.replace(/^([A-Za-z][A-Za-z0-9+.-]*):\s+\/\//, "$1://");

  return value;
}

const rawDatabaseUrl =
  process.env.DATABASE_URL ?? process.env.NEXT_PUBLIC_DATABASE_URL;
const datasourceUrl = normalizeDatabaseUrl(rawDatabaseUrl);

if (rawDatabaseUrl && datasourceUrl !== rawDatabaseUrl) {
  console.warn(
    "[db] DATABASE_URL was malformed (stray whitespace or wrapping quotes) and was repaired for this process. Correct the variable where it is set — this repair is a safety net, not the fix."
  );
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl,
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
