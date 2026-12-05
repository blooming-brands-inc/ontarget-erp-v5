/**
 * Rewrite AES-256-GCM values that were encrypted under the pre-refactor key
 * derivation.
 *
 * ## The problem this closes
 *
 * `ENCRYPTION_KEY` used to be derived in three places, each taking the raw text,
 * padding it to 32 bytes and truncating. `getEncryptionKey()` changed that for a
 * 64-character hex key: it is now the 32 bytes those characters encode, not the
 * characters themselves. GCM authenticates, so every row written the old way
 * stops decrypting the moment the change deploys — not "returns garbage", throws.
 * That is a settings page that breaks for a customer on the morning of a deploy.
 *
 * Which form production holds could not be answered from the repository, and the
 * answer decides whether this migration is a no-op or an outage. So it is
 * answered with data instead: each value is tried under both derivations, and
 * the one that authenticates is the one it was written with.
 *
 * ## Usage
 *
 *   npm run crypto:reencrypt-gcm -- --dry-run               # report only
 *   npm run crypto:reencrypt-gcm -- --dry-run --fail-if-any # CI gate
 *   npm run crypto:reencrypt-gcm                            # rewrite
 *
 * Safe to run in any order relative to `crypto:migrate-cbc`. It only looks at
 * three-part values, which the CBC sweep never produces.
 *
 * ## Notes
 *
 * - Idempotent. A value that already opens with the current key is skipped, so
 *   re-running is a no-op and this can run while the app serves traffic.
 * - Every write is verified by decrypting the new ciphertext and comparing it to
 *   the plaintext recovered from the old one. A key mistake can fail the run; it
 *   cannot replace a working credential with noise.
 * - A value that is GCM-shaped but opens under neither key is reported and fails
 *   the run. That means the row was written under a third key entirely, and
 *   silently skipping it would hide a credential the customer has lost.
 * - With a non-hex `ENCRYPTION_KEY` this exits immediately with nothing to do:
 *   both derivations produce the same bytes, so there is nothing to find.
 */

import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import { getLegacyAsciiKey } from "@/lib/encryption-key";
import { isGcmShaped, readGcmWithEitherKey } from "@/lib/legacy-gcm";
import type { EncryptedModel } from "@/lib/encrypted-columns";
import { ENCRYPTED_COLUMNS } from "@/lib/encrypted-columns";

type Values = Record<string, unknown>;
type Row = Values & { id: string };

interface Delegate {
  findMany(args: {
    where: Values;
    orderBy: { id: "asc" };
    take: number;
    skip: number;
    select: Record<string, boolean>;
  }): Promise<Row[]>;
  update(args: {
    where: { id: string };
    data: Record<string, string>;
  }): Promise<unknown>;
}

const PAGE_SIZE = 200;

function delegate(model: string): Delegate {
  const models = db as unknown as Record<string, Delegate | undefined>;
  const found = models[model];
  if (!found) {
    throw new Error(
      `Prisma model "${model}" is not available on the client. Run \`npx prisma generate\`.`,
    );
  }
  return found;
}

interface Totals {
  scanned: number;
  preRefactor: number;
  rewritten: number;
  failed: number;
  unreadable: number;
}

async function sweepModel(
  target: EncryptedModel,
  totals: Totals,
  dryRun: boolean,
): Promise<void> {
  const table = delegate(target.model);
  const where: Values = {
    OR: target.fields.map((field) => ({ [field]: { not: null } })),
  };
  const select: Record<string, boolean> = { id: true };
  for (const field of target.fields) select[field] = true;

  let skip = 0;
  let found = 0;
  let rewritten = 0;
  let failed = 0;
  let unreadable = 0;

  for (;;) {
    const rows = await table.findMany({
      where,
      orderBy: { id: "asc" },
      take: PAGE_SIZE,
      skip,
      select,
    });
    if (rows.length === 0) break;
    skip += rows.length;
    totals.scanned += rows.length;

    for (const row of rows) {
      for (const field of target.fields) {
        const current = row[field];

        // Two-part values are the CBC sweep's job; plaintext is nobody's.
        if (!isGcmShaped(current)) continue;

        const read = readGcmWithEitherKey(current as string);

        if (!read) {
          unreadable += 1;
          totals.unreadable += 1;
          console.error(
            `  ! ${target.model}.${field} (id ${row.id}) is GCM-shaped but opens ` +
              `under neither the current nor the pre-refactor key.`,
          );
          continue;
        }

        if (read.derivation === "canonical") continue;

        found += 1;
        totals.preRefactor += 1;

        if (dryRun) continue;

        try {
          const upgraded = encrypt(read.plaintext);

          // Never write a value that does not read back correctly.
          if (decrypt(upgraded) !== read.plaintext) {
            throw new Error("round-trip mismatch");
          }

          await table.update({
            where: { id: row.id },
            data: { [field]: upgraded },
          });
          rewritten += 1;
          totals.rewritten += 1;
        } catch (error) {
          failed += 1;
          totals.failed += 1;
          console.error(
            `  ! ${target.model}.${field} (id ${row.id}) could not be rewritten:`,
            error instanceof Error ? error.message : error,
          );
        }
      }
    }
  }

  if (found > 0 || failed > 0 || unreadable > 0) {
    console.log(
      `  ${target.model.padEnd(22)} preRefactor=${String(found).padEnd(4)} ` +
        `rewritten=${String(rewritten).padEnd(4)} failed=${failed} ` +
        `unreadable=${unreadable}`,
    );
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const failIfAny = process.argv.includes("--fail-if-any");

  if (!getLegacyAsciiKey()) {
    console.log(
      "ENCRYPTION_KEY is not 64-character hex, so the current and pre-refactor " +
        "derivations produce identical key bytes. Nothing to migrate.",
    );
    return;
  }

  console.log(
    dryRun
      ? "Scanning for GCM values written under the pre-refactor derivation (dry run)…"
      : "Rewriting GCM values onto the current key derivation…",
  );

  const totals: Totals = {
    scanned: 0,
    preRefactor: 0,
    rewritten: 0,
    failed: 0,
    unreadable: 0,
  };

  for (const target of ENCRYPTED_COLUMNS) {
    await sweepModel(target, totals, dryRun);
  }

  console.log(
    `\nScanned ${totals.scanned} rows. ` +
      `Found ${totals.preRefactor} values under the pre-refactor derivation, ` +
      `${dryRun ? "would rewrite" : "rewrote"} ${dryRun ? totals.preRefactor - totals.failed : totals.rewritten}, ` +
      `${totals.failed} failed, ${totals.unreadable} unreadable.`,
  );

  if (totals.preRefactor === 0 && totals.unreadable === 0) {
    console.log(
      "Every encrypted value opens with the current key. Safe to merge the " +
        "derivation change and delete lib/legacy-gcm.ts.",
    );
  } else if (dryRun && totals.preRefactor > 0) {
    console.log("Run without --dry-run to rewrite them.");
  }

  if (failIfAny && totals.preRefactor > 0) process.exit(1);
  if (totals.unreadable > 0) process.exit(1);
  if (totals.failed > 0) process.exit(1);
}

main()
  .catch((error) => {
    console.error("Migration aborted:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
