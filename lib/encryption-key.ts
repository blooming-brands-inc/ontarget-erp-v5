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

/** Test-only: drop the cache so a different key can be exercised in one process. */
export function resetEncryptionKeyCacheForTests(): void {
  cached = null;
}
