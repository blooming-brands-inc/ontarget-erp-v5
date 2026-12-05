/**
 * Convert legacy AES-256-CBC ciphertext to AES-256-GCM.
 *
 * `lib/crypto.ts` (now deleted) wrote `ivHex:ciphertextHex` with aes-256-cbc —
 * no authentication tag, so a tampered value decrypts to attacker-chosen
 * plaintext whenever the padding happens to be valid. `lib/encryption.ts` moved
 * to GCM, but kept a read-only CBC branch so old rows would still load, and
 * nothing ever rewrote them: the weak primitive stayed reachable indefinitely.
 *
 * Rows behind a provider getter (email, payment gateway, captcha, Hedera) are
 * upgraded automatically on read. Everything else is covered here.
 *
 * ## Usage
 *
 *   npm run crypto:migrate-cbc -- --dry-run          # report only
 *   npm run crypto:migrate-cbc                      # migrate everything
 *   npm run crypto:migrate-cbc -- --dry-run --fail-if-any   # CI gate
 *
 * Legacy reads are denied by default, so the app refuses CBC unless
 * `ENCRYPTION_LEGACY_CBC_READS=1`. This script sets that flag for its own
 * process and nothing else: converting a value requires reading it, and a
 * migration is the one place that is legitimate. You never have to set the
 * variable by hand to run it.
 * `--fail-if-any` exits 1 when any legacy value is found, so `--dry-run
 * --fail-if-any` is a safe "is the migration finished?" check that can run
 * against production forever.
 *
 * ## Notes
 *
 * - Idempotent: a value is only touched when it still matches the CBC shape, so
 *   re-running is a no-op. Safe to run while the app is serving.
 * - Each write is verified by decrypting the new ciphertext and comparing it to
 *   the plaintext recovered from the old one, so a bad key cannot replace a
 *   working credential with noise.
 * - Deliberately scoped to a fixed table/column list. A generic "try every
 *   string column" sweep would rewrite plaintext values that merely contain a
 *   colon.
 */

import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import {
  decryptLegacyCbc,
  isLegacyCbcCiphertext,
} from "@/lib/legacy-cbc";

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

/** Every column the retired `lib/crypto.ts` was used to write. */
const TARGETS: ReadonlyArray<{ model: string; fields: readonly string[] }> = [
  {
    model: "emailProvider",
    fields: [
      "smtpPassword",
      "sendgridApiKey",
      "mailgunApiKey",
      "awsAccessKey",
      "awsSecretKey",
      "resendApiKey",
      "office365ClientSecret",
      "googleClientSecret",
      "googleRefreshToken",
    ],
  },
  {
    model: "userEmailProvider",
    fields: [
      "smtpPassword",
      "office365ClientSecret",
      "office365AccessToken",
      "office365RefreshToken",
      "googleClientSecret",
      "googleAccessToken",
      "googleRefreshToken",
    ],
  },
  {
    model: "paymentGateway",
    fields: ["publicKey", "secretKey", "webhookSecret"],
  },
  { model: "captchaProvider", fields: ["secretKey"] },
  { model: "imageProvider", fields: ["apiKey", "apiSecret"] },
  { model: "videoProviderConfig", fields: ["ltxApiKey", "ltxSecret", "hfApiToken"] },
  { model: "aiProviderSetting", fields: ["apiKey"] },
  {
    model: "hederaSetting",
    fields: [
      "hederaAccount",
      "hederaHexKey",
      "hederaDerKey",
      "hederaDerPub",
      "hashSalt",
    ],
  },
  { model: "companyTaxInfo", fields: ["taxId", "vatNumber"] },
  { model: "plaidAccount", fields: ["accessToken"] },
];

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
  found: number;
  migrated: number;
  failed: number;
}

async function sweepModel(
  target: { model: string; fields: readonly string[] },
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
  let modelFound = 0;
  let modelMigrated = 0;
  let modelFailed = 0;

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
        if (!isLegacyCbcCiphertext(current)) continue;

        totals.found += 1;
        modelFound += 1;

        if (dryRun) continue;

        try {
          const plaintext = decryptLegacyCbc(current);
          const upgraded = encrypt(plaintext);

          // Never write a value that does not read back correctly.
          if (decrypt(upgraded) !== plaintext) {
            throw new Error("round-trip mismatch");
          }

          await table.update({
            where: { id: row.id },
            data: { [field]: upgraded },
          });
          modelMigrated += 1;
          totals.migrated += 1;
        } catch (error) {
          modelFailed += 1;
          totals.failed += 1;
          console.error(
            `  ! ${target.model}.${field} (id ${row.id}) could not be migrated:`,
            error instanceof Error ? error.message : error,
          );
        }
      }
    }
  }

  if (modelFound > 0 || modelFailed > 0) {
    console.log(
      `  ${target.model.padEnd(22)} legacy=${String(modelFound).padEnd(4)} ` +
        `migrated=${String(modelMigrated).padEnd(4)} failed=${modelFailed}`,
    );
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const failIfAny = process.argv.includes("--fail-if-any");

  // Legacy reads fail closed application-wide. This process is the exception,
  // because it cannot convert what it is not allowed to read. Scoped to this
  // run: exporting it here does not grant anything to the app or the shell.
  process.env.ENCRYPTION_LEGACY_CBC_READS = "1";

  console.log(
    dryRun
      ? "Scanning for legacy AES-256-CBC values (dry run, nothing will be written)…"
      : "Migrating legacy AES-256-CBC values to AES-256-GCM…",
  );

  const totals: Totals = { scanned: 0, found: 0, migrated: 0, failed: 0 };

  for (const target of TARGETS) {
    await sweepModel(target, totals, dryRun);
  }

  console.log(
    `\nScanned ${totals.scanned} rows. ` +
      `Found ${totals.found} legacy CBC values, ` +
      `${dryRun ? "would migrate" : "migrated"} ${dryRun ? totals.found - totals.failed : totals.migrated}, ` +
      `${totals.failed} failed.`,
  );

  if (totals.found === 0) {
    console.log(
      "No legacy CBC values remain. Safe to delete lib/legacy-cbc.ts and the " +
        "2-part branch in lib/encryption.ts.",
    );
  } else if (dryRun) {
    console.log("Run without --dry-run to migrate them.");
  }

  if (failIfAny && totals.found > 0) process.exit(1);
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
