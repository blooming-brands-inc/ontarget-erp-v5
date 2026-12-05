/**
 * Encryption utilities for sensitive data (payment credentials, API keys, etc.)
 * Uses AES-256-GCM for encryption
 */

import crypto from "crypto";
import { getEncryptionKey } from "./encryption-key";
import {
  decryptLegacyCbc,
  isLegacyCbcCiphertext,
  LegacyCiphertextError,
} from "./legacy-cbc";

/**
 * Encrypt sensitive text data
 * @param text - Plain text to encrypt
 * @returns Encrypted string in format: iv:authTag:encryptedData (base64 encoded)
 */
export function encrypt(text: string): string {
  if (!text) return "";

  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(16); // Initialization vector
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

    let encrypted = cipher.update(text, "utf8", "base64");
    encrypted += cipher.final("base64");

    const authTag = cipher.getAuthTag();

    // Return format: iv:authTag:encryptedData
    return `${iv.toString("base64")}:${authTag.toString(
      "base64"
    )}:${encrypted}`;
  } catch (error) {
    console.error("Encryption error:", error);
    throw new Error("Failed to encrypt data");
  }
}

/**
 * Decrypt encrypted text data
 * @param encryptedText - Encrypted string in format: iv:authTag:encryptedData
 * @returns Decrypted plain text
 */
export function decrypt(encryptedText: string): string {
  if (!encryptedText) return "";

  const parts = encryptedText.split(":");

  // Legacy unencrypted row. Reading it back as plaintext is a silent downgrade:
  // a value an attacker can write becomes a value the application trusts. Refuse
  // it in production and keep the escape hatch only for local rows that predate
  // encryption. The previous version returned it unconditionally AND logged the
  // first 20 characters, putting payment credentials and API keys in the logs.
  if (parts.length === 1) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Refusing to treat an unencrypted value as plaintext in production. " +
          "Re-encrypt this row before deploying.",
      );
    }
    console.warn(
      "[Decrypt] Unencrypted value encountered; returning as-is (development only).",
    );
    return encryptedText;
  }

  try {
    const key = getEncryptionKey();

    // Retired aes-256-cbc format (2 parts), written before the GCM migration by
    // the now-deleted lib/crypto.ts. Reads fail closed unless
    // ENCRYPTION_LEGACY_CBC_READS=1 is set explicitly, so an environment nobody
    // configured refuses the unauthenticated format instead of quietly using it.
    // Delete this branch (and lib/legacy-cbc.ts) once the sweep reports zero.
    if (parts.length === 2) {
      return decryptLegacyCbc(encryptedText);
    }

    // New aes-256-gcm format
    if (parts.length === 3) {
      const [ivBase64, authTagBase64, encryptedData] = parts;

      if (!ivBase64 || !authTagBase64 || !encryptedData) {
        throw new Error("Invalid GCM encrypted data format - missing parts");
      }

      const iv = Buffer.from(ivBase64, "base64");
      const authTag = Buffer.from(authTagBase64, "base64");
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);

      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encryptedData, "base64", "utf8");
      decrypted += decipher.final("utf8");

      return decrypted;
    }

    // Unknown format - corrupted data
    console.error(
      `[Decrypt] Invalid format - got ${parts.length} parts, expected 1, 2, or 3. ` +
        `First 50 chars: ${encryptedText.substring(0, 50)}...`
    );
    throw new Error(
      `Invalid encrypted data format - expected 1, 2, or 3 colon-separated parts, got ${parts.length}`
    );
  } catch (error) {
    // Keep the actionable "this row still needs migrating" message intact instead
    // of collapsing it into the generic failure below.
    if (error instanceof LegacyCiphertextError) throw error;

    console.error("Decryption error:", error);
    throw new Error("Failed to decrypt data");
  }
}

/**
 * Decrypt a value that may or may not be encrypted.
 *
 * Settings forms send what the operator just typed (plaintext), while a value
 * loaded from the database arrives encrypted. A test endpoint can receive
 * either, so it needs one helper instead of a bare try/catch. A value that does
 * look encrypted still throws if it cannot be decrypted — that means the key is
 * wrong, and silently treating ciphertext as the secret would produce a
 * confusing "invalid credentials" from the provider instead.
 */
export function tryDecrypt(value: string | null | undefined): string {
  if (!value) return "";
  if (!value.includes(":")) return value;
  return decrypt(value);
 * Convert any legacy CBC values on an already-loaded row to AES-256-GCM.
 *
 * Called from the provider getters — the choke points every email, payment,
 * captcha and Hedera consumer passes through — so old rows are migrated as they
 * are read instead of waiting for a batch job that may never run.
 *
 * The row is mutated so the caller's very next `decrypt()` sees a GCM value, and
 * the new ciphertext is persisted before the row is returned. Behaviour notes:
 *
 * - Requires legacy reads to be enabled. With the gate closed this is a no-op
 *   and the caller's own `decrypt()` raises `LegacyCiphertextError`, which is
 *   the failure the operator needs to see rather than a migrated row.
 * - Best effort. A failed migration write is logged and swallowed: refusing to
 *   send an email or load a Stripe key because a write-back failed would turn a
 *   hygiene problem into an outage. The next read retries.
 * - Idempotent. Once a row is GCM the shape check no longer matches and no write
 *   happens. Two concurrent readers may each write a fresh GCM ciphertext with a
 *   different IV; both decrypt correctly, so the race is harmless.
 * - Only fields passed by the caller are touched, so a non-secret column that
 *   happens to contain a colon is never rewritten.
 */
export async function migrateLegacyRowSecrets<T extends object>(
  row: T | null | undefined,
  fields: readonly (keyof T & string)[],
  persist: (updates: Record<string, string>) => Promise<unknown>,
): Promise<T | null | undefined> {
  if (!row) return row;

  const updates: Record<string, string> = {};
  const record = row as Record<string, unknown>;

  for (const field of fields) {
    const current = record[field];
    if (!isLegacyCbcCiphertext(current)) continue;

    try {
      const upgraded = encrypt(decryptLegacyCbc(current));
      // Verify before writing: a bad key or a truncated value must not overwrite
      // a credential that still works through the CBC path.
      if (decrypt(upgraded) !== decryptLegacyCbc(current)) {
        throw new Error("round-trip mismatch");
      }
      record[field] = upgraded;
      updates[field] = upgraded;
    } catch (error) {
      console.error(
        `[encryption] Could not upgrade legacy CBC value in "${field}"; leaving it as-is.`,
        error,
      );
    }
  }

  if (Object.keys(updates).length === 0) return row;

  try {
    await persist(updates);
    console.warn(
      `[encryption] Upgraded legacy CBC values to AES-256-GCM: ${Object.keys(updates).join(", ")}`,
    );
  } catch (error) {
    console.error(
      "[encryption] Could not persist the AES-256-GCM upgrade; the next read will retry.",
      error,
    );
  }

  return row;
}

/**
 * Hash sensitive data (one-way, cannot be decrypted)
 * Useful for comparing secrets without storing plain text
 */
export function hash(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * Generate a secure random token
 * @param length - Length of the token in bytes (default: 32)
 */
export function generateToken(length: number = 32): string {
  return crypto.randomBytes(length).toString("hex");
}

/**
 * Mask sensitive data for display (e.g., API keys, account numbers)
 * @param text - Text to mask
 * @param visibleChars - Number of characters to show at the end
 * @param maskChar - Character to use for masking
 */
export function maskSensitiveData(
  text: string,
  visibleChars: number = 4,
  maskChar: string = "*"
): string {
  if (!text || text.length <= visibleChars) return text;

  const maskedLength = text.length - visibleChars;
  const masked = maskChar.repeat(maskedLength);
  const visible = text.slice(-visibleChars);

  return masked + visible;
}

/**
 * Verify webhook signature (HMAC SHA256)
 * @param payload - Webhook payload
 * @param signature - Signature to verify
 * @param secret - Webhook secret
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  try {
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    // Use constant-time comparison to prevent timing attacks
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return false;
  }
}

/**
 * Generate webhook signature (HMAC SHA256)
 * @param payload - Webhook payload
 * @param secret - Webhook secret
 */
export function generateWebhookSignature(
  payload: string,
  secret: string
): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}
