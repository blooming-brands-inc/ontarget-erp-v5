/**
 * Reads AES-256-GCM ciphertext written before the key derivation was unified.
 *
 * ## Why this exists
 *
 * `ENCRYPTION_KEY` used to be turned into a key by three separate expressions,
 * all of which took the raw text, padded it to 32 bytes and truncated it. The
 * unified `getEncryptionKey()` treats a **64-character hex string as the 32
 * bytes it encodes**, because that is the form the docs recommend and the form
 * data is already stored under.
 *
 * Those two rules agree for every key that is not 64-character hex — the padded
 * ASCII bytes are the same either way. For a hex key they diverge: the old
 * derivation used the *characters* `"a3f1…"` and the new one uses the *bytes*
 * `0xa3, 0xf1, …`. GCM authenticates, so such a row does not decrypt to
 * garbage; it throws. The row becomes unreadable the moment the code deploys,
 * which is what made the hex question a merge blocker.
 *
 * Nothing in the repository can answer "which form does production hold",
 * because that depends on how the variable was set in the deployment. This
 * module answers it with the data instead: try both derivations, and the one
 * that authenticates is the one the row was written with.
 *
 * ## Lifecycle
 *
 * Same as `lib/legacy-cbc.ts`: this is a one-way door, not a permanent read
 * path. `scripts/reencrypt-legacy-gcm.ts` rewrites every row it can read this
 * way into canonical ciphertext, then this file is deleted. It is deliberately
 * *not* wired into `decrypt()` — a read path that silently accepts a second key
 * forever is how a key boundary rots.
 */

import crypto from "crypto";
import { getEncryptionKey, getLegacyAsciiKey } from "./encryption-key";

/** `iv:authTag:ciphertext`, base64 — the GCM format from `lib/encryption.ts`. */
const GCM_PART_COUNT = 3;

export type GcmDerivation = "canonical" | "pre-refactor";

export interface GcmRead {
  plaintext: string;
  /** Which key opened it. `pre-refactor` means the row needs rewriting. */
  derivation: GcmDerivation;
}

/**
 * One decrypt attempt. Returns `null` for anything that is not a valid GCM
 * value under this key: wrong part count, bad base64, or an authentication tag
 * mismatch — which is the ordinary way a wrong key presents itself, and the
 * reason this whole question is answerable at all.
 */function attempt(ciphertext: string, key: Buffer): string | null {
  const parts = ciphertext.split(":");
  if (parts.length !== GCM_PART_COUNT) return null;

  const [ivBase64, authTagBase64, encryptedData] = parts;
  if (!ivBase64 || !authTagBase64 || !encryptedData) return null;

  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivBase64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(authTagBase64, "base64"));
    return decipher.update(encryptedData, "base64", "utf8")
      + decipher.final("utf8");
  } catch {
    return null;
  }
}

/**
 * Structural check, before any key is involved: three base64 parts, a 16-byte
 * IV and a 16-byte tag, which is what every GCM value this app wrote looks
 * like.
 *
 * Used to decide whether an undecryptable value is worth reporting. Without it,
 * any plaintext that happens to contain two colons — a URL with a port, a DSN —
 * would be counted as a credential no key can read.
 */
export function isGcmShaped(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;

  const parts = value.split(":");
  if (parts.length !== GCM_PART_COUNT) return false;

  const [ivBase64, authTagBase64, encryptedData] = parts;
  if (!ivBase64 || !authTagBase64 || !encryptedData) return false;

  return (
    Buffer.from(ivBase64, "base64").length === 16 &&
    Buffer.from(authTagBase64, "base64").length === 16
  );
}

/**
 * Read a GCM value with the current key, falling back to the pre-refactor
 * derivation, and say which one worked.
 *
 * `null` means neither key opens it: the row was written with a different
 * `ENCRYPTION_KEY` entirely, or it is not GCM at all. Callers should treat that
 * as a real finding rather than skipping it — a value no key can read is a
 * credential the customer has silently lost.
 */
export function readGcmWithEitherKey(ciphertext: string): GcmRead | null {
  if (!ciphertext) return null;

  const canonical = attempt(ciphertext, getEncryptionKey());
  if (canonical !== null) {
    return { plaintext: canonical, derivation: "canonical" };
  }

  // Only a 64-character hex key produces a second, distinct key. For every other
  // value the fallback would be a byte-identical retry, so skip it.
  const legacyKey = getLegacyAsciiKey();
  if (!legacyKey) return null;

  const legacy = attempt(ciphertext, legacyKey);
  if (legacy === null) return null;

  return { plaintext: legacy, derivation: "pre-refactor" };
}
