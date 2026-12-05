/**
 * Classifies a stored value as AES-256-GCM under the current key derivation, GCM
 * under the pre-refactor derivation, GCM no key opens, or not GCM at all.
 *
 * ## Why this exists
 *
 * `ENCRYPTION_KEY` used to be turned into a key by three expressions that padded
 * the raw text to 32 ASCII bytes. `getEncryptionKey()` treats a 64-character hex
 * key as the 32 bytes it encodes. Those rules agree for every other key form; for
 * a hex key they differ. GCM authenticates, so such a row does not decrypt to
 * garbage — it throws, and a customer's settings page breaks on the morning of a
 * deploy.
 *
 * Which form production holds cannot be answered from the repository. This module
 * answers it from the data instead: try both derivations, and the tag says which
 * one wrote the row. `scripts/reencrypt-legacy-gcm.ts` then moves those rows onto
 * the current derivation so the answer stops mattering.
 *
 * ## Lifecycle
 *
 * A one-way door, like `lib/legacy-cbc.ts`: delete this file once the sweep
 * reports no pre-refactor values. It is deliberately *not* wired into `decrypt()`
 * — a read path that silently accepts a second key forever is how a key boundary
 * rots.
 */

import crypto from "crypto";
import { getEncryptionKey, getLegacyAsciiKey } from "./encryption-key";

/** `iv:authTag:ciphertext`, base64 — the only GCM format this app has written. */
const PART_COUNT = 3;

/**
 * Canonical base64, padding included.
 *
 * Checked rather than left to `Buffer.from(value, "base64")`, which silently
 * drops characters it does not recognise: without this, a value with a truncated
 * or mangled part can decode to exactly the right byte count and be reported as
 * an unreadable credential instead of the plaintext it actually is.
 */
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * GCM permits 12–16-byte IVs and tags; this app writes 16 of each.
 *
 * The range is accepted on purpose. A row written by something else belongs in
 * the "no key opens it" report, where an operator sees it — not in the bucket of
 * values quietly skipped as "not ciphertext".
 */
const MIN_BYTES = 12;
const MAX_BYTES = 16;

export type GcmRead =
  | { kind: "canonical"; plaintext: string }
  | { kind: "pre-refactor"; plaintext: string }
  /** GCM-shaped, but neither derivation authenticates it. */
  | { kind: "unreadable" }
  /** Not GCM: a legacy CBC value, plaintext, or garbage. Not this module's business. */
  | { kind: "other" };

interface GcmParts {
  iv: Buffer;
  authTag: Buffer;
  encryptedData: Buffer;
}

/** Decode strictly: only a string that re-encodes to itself is accepted. */
function decodeBase64(value: string): Buffer | null {
  if (!BASE64.test(value) || value.length % 4 !== 0) return null;

  const bytes = Buffer.from(value, "base64");
  return bytes.toString("base64") === value ? bytes : null;
}

/**
 * The structural half: three canonical base64 parts, GCM-sized IV and tag.
 *
 * Every part is decoded here, including the ciphertext, so a value that is not
 * really base64 is rejected as "not ciphertext" instead of surfacing later as an
 * unreadable credential. The IV and tag lengths matter because they are what
 * makes a three-part string a GCM row rather than a connection string or a DSN.
 */
function parse(ciphertext: string): GcmParts | null {
  const parts = ciphertext.split(":");
  if (parts.length !== PART_COUNT) return null;

  const [ivText, authTagText, dataText] = parts;
  if (!ivText || !authTagText || !dataText) return null;

  const iv = decodeBase64(ivText);
  const authTag = decodeBase64(authTagText);
  const encryptedData = decodeBase64(dataText);
  if (!iv || !authTag || !encryptedData) return null;

  const ivUsable = iv.length >= MIN_BYTES && iv.length <= MAX_BYTES;
  const tagUsable = authTag.length >= MIN_BYTES && authTag.length <= MAX_BYTES;
  if (!ivUsable || !tagUsable) return null;

  return { iv, authTag, encryptedData };
}

/**
 * One decrypt attempt. `null` for anything this key does not open — a wrong key
 * presents as a tag mismatch, which is the reason the whole question is
 * answerable at all.
 */
function open(parts: GcmParts, key: Buffer): string | null {
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, parts.iv);
    decipher.setAuthTag(parts.authTag);
    return (
      decipher.update(parts.encryptedData).toString("utf8") +
      decipher.final("utf8")
    );
  } catch {
    return null;
  }
}

/**
 * Which derivation wrote this value, and what it holds.
 *
 * A caller's only correct move on `pre-refactor` is to re-encrypt the plaintext;
 * on `unreadable` it is to report the row, because a value no key opens is a
 * credential the customer has already lost and skipping it hides that.
 */
export function readGcm(value: unknown): GcmRead {
  if (typeof value !== "string" || value.length === 0) return { kind: "other" };

  const parts = parse(value);
  if (!parts) return { kind: "other" };

  const plaintext = open(parts, getEncryptionKey());
  if (plaintext !== null) return { kind: "canonical", plaintext };

  // Only a 64-character hex key produces a second, distinct key. For every other
  // value the fallback retries the same bytes and cannot change the outcome.
  const legacyKey = getLegacyAsciiKey();
  if (!legacyKey) return { kind: "unreadable" };

  const preRefactor = open(parts, legacyKey);
  return preRefactor === null
    ? { kind: "unreadable" }
    : { kind: "pre-refactor", plaintext: preRefactor };
}
