import crypto from "crypto";
import { getEncryptionKey } from "./encryption-key";

/**
 * The last home of the retired AES-256-CBC format.
 *
 * ## Why this is a problem
 *
 * `lib/crypto.ts` wrote `iv:data` with AES-256-CBC: no authentication tag, so a
 * tampered ciphertext decrypts to attacker-chosen plaintext whenever the padding
 * happens to be valid. `lib/encryption.ts` replaced it with AES-256-GCM, but kept
 * a read-only CBC branch "for backward compatibility" so rows written by the old
 * module would still load. Nothing ever rewrote those rows, so the weak primitive
 * stayed reachable forever, and every new ciphertext was produced by GCM while
 * the old ones were never retired.
 *
 * ## What replaced it
 *
 * - `lib/crypto.ts` is deleted. Nothing writes CBC any more, and nothing ever
 *   will: `encrypt()` in `lib/encryption.ts` is GCM only.
 * - Rows are converted to GCM as they are read. `getEmailProvider`,
 *   `getRootGateway`, `getGatewayForCompany`, `getCaptchaForScope` and
 *   `getHederaCredentials` all upgrade the row in place and persist the new
 *   ciphertext before returning it (see `migrateLegacyRowSecrets` in
 *   `lib/encryption.ts`).
 * - `scripts/migrate-legacy-cbc.ts` sweeps the remaining columns — AI providers,
 *   image/video providers, per-user email providers, tax info, Plaid tokens —
 *   that have no single read funnel.
 * - `ENCRYPTION_LEGACY_CBC_READS=0` is the kill switch: with it set, a CBC value
 *   is an error rather than a silent downgrade.
 *
 * ## Deleting this file
 *
 * Once the sweep reports zero remaining CBC values — and only then — this module
 * and the two-line branch in `decrypt()` that calls `decryptLegacyCbc` are
 * removed in a single commit, and `ENCRYPTION_LEGACY_CBC_READS` disappears with
 * them. That deletion is deliberately not folded into the migration itself: the
 * app cannot see the production database, and firing it early would turn any
 * missed row into a failed Stripe key load or a failed email send.
 */

/** A 16-byte IV, hex encoded, exactly as `lib/crypto.ts` wrote it. */
const IV_HEX = /^[0-9a-f]{32}$/i;
/** Ciphertext is hex, so its length must be even and non-zero. */
const DATA_HEX = /^(?:[0-9a-f]{2})+$/i;

/**
 * Raised when a CBC value is encountered while legacy reads are disabled.
 *
 * Distinct type so callers — and the read-path migration — can tell "this row is
 * still in the old format" apart from "this value is corrupt or the key is
 * wrong", instead of collapsing both into "Failed to decrypt data".
 */
export class LegacyCiphertextError extends Error {
  readonly code = "LEGACY_CBC";

  constructor() {
    super(
      "Found a legacy AES-256-CBC value, which is no longer accepted. " +
        "Run `npm run crypto:migrate-cbc` to convert remaining rows to AES-256-GCM, " +
        "or unset ENCRYPTION_LEGACY_CBC_READS while the migration is in progress.",
    );
    this.name = "LegacyCiphertextError";
  }
}

/**
 * Whether a stored value is in the retired `ivHex:ciphertextHex` shape.
 *
 * The shape check is strict on purpose. A plaintext secret that merely contains
 * one colon (a connection string, a `user:pass` pair) must never be treated as
 * ciphertext, or the migration would "decrypt" it into garbage and overwrite a
 * working credential.
 */
export function isLegacyCbcCiphertext(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;

  const parts = value.split(":");
  if (parts.length !== 2) return false;

  return IV_HEX.test(parts[0]) && DATA_HEX.test(parts[1]);
}

/**
 * Whether CBC values may still be read.
 *
 * Default is allowed, because merging this change must not break production rows
 * that have not been swept yet — the app cannot verify the database from CI.
 * Setting `ENCRYPTION_LEGACY_CBC_READS=0` (or `false`) makes any CBC read throw
 * `LegacyCiphertextError`, which is the state the app should be in once the
 * sweep reports zero and before this module is deleted.
 */
export function legacyCbcReadsAllowed(): boolean {
  const flag = process.env.ENCRYPTION_LEGACY_CBC_READS;
  if (flag === undefined || flag === "") return true;
  return flag !== "0" && flag.toLowerCase() !== "false";
}

/**
 * Decrypt a value written by the retired `lib/crypto.ts`.
 *
 * Deliberately the only CBC code left in the app, and deliberately synchronous:
 * it is called from `decrypt()`, which runs inside nodemailer and Stripe client
 * construction where an await is not available.
 */
export function decryptLegacyCbc(value: string): string {
  if (!legacyCbcReadsAllowed()) throw new LegacyCiphertextError();

  const [ivHex, dataHex] = value.split(":");
  const iv = Buffer.from(ivHex, "hex");

  // The key derivation is shared with GCM on purpose: `lib/crypto.ts` and
  // `lib/encryption.ts` always derived the same 32 bytes from ENCRYPTION_KEY, so
  // the old rows decrypt with the same key the new ones use.
  const decipher = crypto.createDecipheriv("aes-256-cbc", getEncryptionKey(), iv);
  return decipher.update(dataHex, "hex", "utf8") + decipher.final("utf8");
}
