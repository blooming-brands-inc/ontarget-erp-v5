/**
 * Rewrite AES-256-GCM values that were encrypted under the pre-refactor key
 * derivation.
 *
 * ## The problem
 *
 * `ENCRYPTION_KEY` used to be turned into a key by padding the raw text to 32
 * ASCII bytes. `getEncryptionKey()` treats a 64-character hex key as the 32 bytes
 * it encodes. For a non-hex key the two agree; for a hex key they differ, and GCM
 * authenticates — so those rows throw the moment the change deploys, instead of
 * returning garbage.
 *
 * Which form production holds is not answerable from the repository, so it is not
 * asked. `readGcm` tries both derivations and the tag names the one that wrote
 * the row; this script moves every row the old one wrote onto the current one,
 * after which both forms are indistinguishable.
 *
 * ## Usage
 *
 *   npm run crypto:reencrypt-gcm -- --dry-run                        # report only
 *   npm run crypto:reencrypt-gcm -- --dry-run --fail-if-any          # merge gate
 *   npm run crypto:reencrypt-gcm -- --dry-run --fail-on-unreadable   # assert nothing is lost
 *   npm run crypto:reencrypt-gcm                                     # rewrite
 *
 * `--fail-if-any` is the gate for merging the derivation change: exit 1 while any
 * value still needs rewriting. `--fail-on-unreadable` is a different question —
 * values no key opens at all — and is opt-in, because those rows predate this
 * change: failing on them by default would let pre-existing data loss block the
 * merge forever, which is not a property they can be allowed to have.
 *
 * Safe in either order relative to `crypto:migrate-cbc`: this only looks at
 * three-part values, which the CBC sweep never produces.
 *
 * ## Notes
 *
 * - Idempotent: a value that already opens with the current key is skipped, so
 *   re-running is a no-op and this can run while the app serves traffic.
 * - Every write is verified by decrypting the new ciphertext and comparing it to
 *   the plaintext recovered from the old one. A key mistake can fail the run; it
 *   cannot replace a working credential with noise.
 * - A write that fails exits 1, always. An unreadable row exits 1 only when asked
 *   to; either way it is named on stderr with its table, column and row id.
 * - With a non-hex `ENCRYPTION_KEY` this exits immediately: both derivations
 *   produce the same bytes, so there is nothing to find.
 */

import { db } from "@/lib/db";
import { ENCRYPTED_COLUMNS } from "@/lib/encrypted-columns";
import type { EncryptedModel } from "@/lib/encrypted-columns";
import { decrypt, encrypt } from "@/lib/encryption";
import { getLegacyAsciiKey } from "@/lib/encryption-key";
import { readGcm } from "@/lib/legacy-gcm";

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

/** One model's share of the run, taken as the difference in the shared totals. */
function report(model: string, before: Totals, after: Totals): void {
  const found = after.preRefactor - before.preRefactor;
  const rewritten = after.rewritten - before.rewritten;
  const failed = after.failed - before.failed;
  const unreadable = after.unreadable - before.unreadable;

  if (found + rewritten + failed + unreadable === 0) return;

  console.log(
    `  ${model.padEnd(22)} preRefactor=${String(found).padEnd(4)} ` +
      `rewritten=${String(rewritten).padEnd(4)} failed=${failed} ` +
      `unreadable=${unreadable}`,
  );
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

  const before = { ...totals };

  for (let skip = 0; ; ) {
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
        const label = `${target.model}.${field} (id ${row.id})`;

        // Two-part CBC values are the CBC sweep's job; plaintext belongs to
        // nobody. Only a canonical GCM value or a pre-refactor one needs a move.
        const read = readGcm(row[field]);
        if (read.kind === "other" || read.kind === "canonical") continue;

        if (read.kind === "unreadable") {
          totals.unreadable += 1;
          console.error(
            `  ! ${label}: AES-256-GCM, but no known key opens it — written ` +
              `under a different ENCRYPTION_KEY, or truncated. Left untouched.`,
          );
          continue;
        }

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
          totals.rewritten += 1;
        } catch (error) {
          totals.failed += 1;
          console.error(
            `  ! ${label} could not be rewritten:`,
            error instanceof Error ? error.message : error,
          );
        }
      }
    }
  }

  report(target.model, before, totals);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const failIfAny = process.argv.includes("--fail-if-any");
  const failOnUnreadable = process.argv.includes("--fail-on-unreadable");

  if (!getLegacyAsciiKey()) {
    console.log(
      "ENCRYPTION_KEY is not 64-character hex, so the current and pre-refactor " +
        "derivations produce identical key bytes. Nothing to migrate.",
    );
    return;
  }

  console.log(
    dryRun
      ? "Scanning for GCM values written under the pre-refactor derivation " +
          "(dry run, nothing will be written)…"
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

  const moved = dryRun
    ? `${totals.preRefactor} would be rewritten`
    : `${totals.rewritten} rewritten`;

  console.log(
    `\nScanned ${totals.scanned} rows: ${totals.preRefactor} pre-refactor ` +
      `value(s), ${moved}, ${totals.failed} failed, ` +
      `${totals.unreadable} unreadable.`,
  );

  if (totals.preRefactor === 0 && totals.failed === 0) {
    console.log(
      "\nEvery readable value opens with the current key. Safe to merge the " +
        "derivation change and delete lib/legacy-gcm.ts.",
    );
  } else if (dryRun && totals.preRefactor > 0) {
    console.log("\nRun without --dry-run to rewrite them.");
  }

  if (totals.failed > 0) {
    console.error(
      `\n${totals.failed} value(s) could not be rewritten. Investigate before merging.`,
    );
    process.exitCode = 1;
  }
  if (failIfAny && totals.preRefactor > 0) {
    console.error(
      `\n${totals.preRefactor} value(s) still need rewriting; --fail-if-any was passed.`,
    );
    process.exitCode = 1;
  }
  if (failOnUnreadable && totals.unreadable > 0) {
    console.error(
      `\n${totals.unreadable} value(s) open under no known key; --fail-on-unreadable was passed.`,
    );
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Migration aborted:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
