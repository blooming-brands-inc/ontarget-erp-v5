import crypto from "crypto";
import { getLegacyCbcKeys } from "./encryption-key";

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
 * - Legacy reads are off unless `ENCRYPTION_LEGACY_CBC_READS=1` says otherwise.
 *   An unset variable — the normal state of an untouched environment — raises
 *   `LegacyCiphertextError` instead of quietly decrypting through the weaker
 *   primitive. The migration script sets the variable for its own process, so
 *   the only thing that can still read CBC is the code that removes it.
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
        "Run `npm run crypto:migrate-cbc` to convert remaining rows to AES-256-GCM. " +
        "Set ENCRYPTION_LEGACY_CBC_READS=1 only if the app must keep reading the old " +
        "format while that sweep runs.",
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
 * Whether CBC values may still be read. Denied unless explicitly granted.
 *
 * Opt-in, not opt-out. The original point of this module was that nothing forced
 * the migration — a compatibility branch that defaults to on is exactly that
 * problem wearing a different hat, and an unset variable must not be read as
 * permission to keep servicing a primitive with no authentication tag.
 *
 * So the default is denial:
 *
 * - unset, `0`, `false`, or anything else → `LegacyCiphertextError`.
 * - `1` or `true` → legacy values still decrypt, for the window in which rows
 *   are being converted.
 *
 * `scripts/migrate-legacy-cbc.ts` grants this to its own process, because a
 * migration must be able to read what it is converting. Nothing else does, so a
 * deployment left untouched fails closed and loud instead of degrading silently.
 */
export function legacyCbcReadsAllowed(): boolean {
  const flag = process.env.ENCRYPTION_LEGACY_CBC_READS;
  if (!flag) return false;

  const normalized = flag.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/**
 * Bytes that mean "this is not a secret", used to catch a wrong-key decrypt.
 *
 * Control characters other than tab, newline and carriage return are excluded,
 * as is U+FFFD, which is what invalid UTF-8 becomes. A PEM key, a token and a
 * password all survive this test; random bytes almost never do.
 */
const IMPLAUSIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFD]/;

function cbcDecrypt(key: Buffer, iv: Buffer, dataHex: string): string {
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  return decipher.update(dataHex, "hex", "utf8") + decipher.final("utf8");
}

/**
 * Decrypt a value written by the retired `lib/crypto.ts`.
 *
 * Deliberately the only CBC code left in the app, and deliberately synchronous:
 * it is called from `decrypt()`, which runs inside nodemailer and Stripe client
 * construction where an await is not available.
 *
 * Tries every plausible key derivation (see `getLegacyCbcKeys`). The old writer
 * padded `ENCRYPTION_KEY` to 32 ASCII bytes; this module decodes a 64-character
 * hex key instead, so a hex key means two candidate keys and the old rows were
 * written under the ASCII one. Trying both makes the migration independent of how
 * the variable happens to be stored, instead of blocking on an answer nobody has
 * had to give until now.
 */
export function decryptLegacyCbc(value: string): string {
  if (!legacyCbcReadsAllowed()) throw new LegacyCiphertextError();

  const [ivHex, dataHex] = value.split(":");
  const iv = Buffer.from(ivHex, "hex");

  const keys = getLegacyCbcKeys();

  // Single candidate: behave exactly as before. Trying a second key is what
  // needs the plausibility check, not the ordinary case.
  if (keys.length === 1) return cbcDecrypt(keys[0], iv, dataHex);

  let failure: unknown;
  for (const key of keys) {
    try {
      const text = cbcDecrypt(key, iv, dataHex);

      // AES-CBC carries no authentication tag, so the wrong key is not reliably
      // detected — bad padding catches most attempts, but roughly one in 256
      // still produces well-formed padding and garbage plaintext. Migrating that
      // garbage would overwrite a working credential, so a result that does not
      // look like text keeps us looking.
      if (!IMPLAUSIBLE.test(text)) return text;
    } catch (error) {
      failure = error;
    }
  }

  throw failure instanceof Error
    ? failure
    : new Error("Failed to decrypt legacy CBC value with any known key derivation");
}
