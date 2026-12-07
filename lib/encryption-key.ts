import { requireSecret } from "./require-secret";

/**
 * Single owner of the application's data-encryption key.
 *
 * Three modules used to resolve ENCRYPTION_KEY independently — encryption.ts,
 * crypto.ts and cold-storage-encryption.ts — each with its own derivation
 * expression and its own development fallback. Two of the fallbacks differed, so
 * in development a legacy CBC row written by crypto.ts could not be read back by
 * encryption.ts. Changing key handling meant three edits that had to stay in
 * sync, and nothing enforced that.
 *
 * Everything now goes through getEncryptionKey(). Change the rule here and all
 * three consumers move together.
 *
 * ## The rule
 *
 * A 64-character hex string is treated as 32 raw bytes, because that is the form
 * the cold-storage docs recommend and that data is already stored under. Any
 * other value is UTF-8, padded with "0" and truncated to 32 bytes, which matches
 * what encryption.ts and crypto.ts already produced for every non-hex key.
 *
 * ## Migration note
 *
 * The hex branch is the only behavioural difference between the old
 * implementations. If ENCRYPTION_KEY is 64-character hex, the key used by
 * encryption.ts and crypto.ts changes from "first 32 ASCII characters" to "the
 * 32 bytes those hex characters encode", so ciphertext written by those two
 * modules under a hex key must be re-encrypted. With any other key form — and
 * with the development fallback — the derived key is byte-identical to before.
 *
 * Legacy CBC rows are handled explicitly rather than left to that question:
 * getLegacyCbcKeys() returns both derivations for a hex key, so a row written
 * before this refactor decrypts and migrates to GCM either way. GCM rows from
 * before the refactor still need a real re-encryption pass; that is a property
 * of the data, not of the key's form, and it is not solved here.
 */

/** Development-only placeholder. Production refuses to run without a real key. */
const DEV_FALLBACK = "default-key-change-me-in-production-32-chars";

const HEX_64 = /^[0-9a-fA-F]{64}$/;

let cached: Buffer | null = null;

/**
 * The 32-byte AES-256 key for every encrypted column in this app.
 *
 * Resolved lazily and cached: lazy keeps `next build` from needing the secret,
 * and the cache stops each crypto call from re-reading the environment. If the
 * variable changes at runtime, restart — the key must not rotate under live data.
 */
export function getEncryptionKey(): Buffer {
  if (cached) return cached;

  const raw = requireSecret("ENCRYPTION_KEY", DEV_FALLBACK);

  cached = HEX_64.test(raw)
    ? Buffer.from(raw, "hex")
    : Buffer.from(raw.padEnd(32, "0").slice(0, 32), "utf-8");

  return cached;
}

/**
 * The key the application derived before this module existed: the raw
 * `ENCRYPTION_KEY` text, padded with "0" and truncated to 32 bytes.
 *
 * Identical to `getEncryptionKey()` for every key form except 64-character hex,
 * where it is deliberately different — the characters versus the bytes they
 * encode. That difference is the whole reason this function exists.
 *
 * Returns `null` when the two agree (every non-hex key, including the
 * development fallback), so callers can skip a retry that cannot change the
 * outcome and never have to reason about key forms themselves.
 */
export function getLegacyAsciiKey(): Buffer | null {
  const raw = requireSecret("ENCRYPTION_KEY", DEV_FALLBACK);

  if (!HEX_64.test(raw)) return null;

  const preRefactorAscii = Buffer.from(
    raw.padEnd(32, "0").slice(0, 32),
    "utf-8",
  );

  return preRefactorAscii.equals(getEncryptionKey())
    ? null
    : preRefactorAscii;
}

/**
 * Candidate keys for decrypting a row written by the retired AES-256-CBC
 * implementation.
 *
 * `lib/crypto.ts` derived its key as `ENCRYPTION_KEY` padded and truncated to 32
 * ASCII bytes. This module changed that for a 64-character hex key: the same
 * variable now means 32 decoded bytes. So for a hex key the old rows and the
 * current key disagree, and guessing which form production holds is exactly the
 * question that stalled the migration.
 *
 * Returning every plausible key answers it with data instead of a decision:
 * decryption either produces the plaintext or fails the check, whichever way
 * ENCRYPTION_KEY happens to be stored.
 *
 * Order matters. The retired writer used the ASCII derivation, and this function
 * exists only for the values it wrote, so ASCII is tried first. The current
 * derivation stays second as a belt-and-braces case for anything written between
 * this refactor and the writer's removal.
 *
 * A non-hex key (including the development fallback) yields a single candidate,
 * because both derivations then produce identical bytes.
 */
export function getLegacyCbcKeys(): Buffer[] {
  const primary = getEncryptionKey();
  const legacy = getLegacyAsciiKey();

  return legacy ? [legacy, primary] : [primary];
}

/** Test-only: drop the cache so a different key can be exercised in one process. */
export function resetEncryptionKeyCacheForTests(): void {
  cached = null;
}
