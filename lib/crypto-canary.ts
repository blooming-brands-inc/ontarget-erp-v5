/**
 * A known value, encrypted with the deployment's key, used to answer one
 * question on demand: does the key in *this* deployment open data written by the
 * key that wrote *this* database?
 *
 * ## Why this exists
 *
 * Every encrypted column in this app — payment keys, mail passwords, captcha
 * secrets, tax ids — is unreadable with the wrong key, and AES-256-GCM makes
 * that failure loud: it throws rather than returning garbage. The problem is
 * *when* you find out. Without a probe, the first signal is a customer whose
 * Stripe key stopped working, or a scan of every table that takes minutes and
 * needs database access from wherever it is run.
 *
 * The key can be wrong in ways that are easy to miss: pasted with a trailing
 * space, set on one deploy target but not another, scoped to the wrong Netlify
 * context, or — the reason this whole subsystem was rebuilt — a 64-character hex
 * key that the old code treated as ASCII characters rather than as the bytes it
 * encodes. Each of those produces the same symptom months later and none of them
 * produce an error at deploy time.
 *
 * So: one value encrypted with the real key, kept in `ENCRYPTION_CANARY`, read
 * back by `GET /api/health/crypto`. If it decrypts to `CANARY_PLAINTEXT`, this
 * deployment's key is the key its data was written with. If it does not, the
 * deployment is broken right now, in a way that no log would have told you.
 *
 * ## What it deliberately is not
 *
 * Not a second key path. It uses `encrypt`/`decrypt` and nothing else, so it can
 * never disagree with the application about how a key is derived. Not a
 * migration: it changes no row and reads no table. Not a secret: the stored value
 * is ciphertext, and the route returns a state, never a plaintext or a key.
 *
 * ## Lifecycle
 *
 * Regenerate the canary whenever the key legitimately changes — a rotation, or a
 * deliberate change to how `ENCRYPTION_KEY` is interpreted. During a migration
 * that changes the derivation (see `scripts/reencrypt-legacy-gcm.ts`), a
 * mismatch here between the deploy and the sweep is information, not a bug: it
 * is the probe doing its job.
 */

import { decrypt, encrypt } from "./encryption";

/**
 * The exact plaintext the stored canary must decrypt to. Versioned so a future
 * format change can be recognised rather than silently accepted.
 */
export const CANARY_PLAINTEXT = "ontarget-erp-crypto-canary-v1";

export type CanaryState = "ok" | "mismatch" | "unconfigured";

/** Encrypt the canary with whatever key this process is configured with. */
export function buildCanary(): string {
  return encrypt(CANARY_PLAINTEXT);
}

/**
 * Does the stored canary decrypt to `CANARY_PLAINTEXT` under this key?
 *
 * `unconfigured` is separate from `mismatch` because they need different
 * actions: one is "set the variable", the other is "this deployment has the wrong
 * key". Both are unhealthy, and neither is allowed to read as success — a check
 * that passes when it was never set is the failure mode this whole module exists
 * to prevent.
 */
export function checkCanary(stored: string | undefined): CanaryState {
  const value = stored?.trim();
  if (!value) return "unconfigured";

  // Require the GCM shape before decrypting. `decrypt` on this branch treats a
  // colon-free value as legacy plaintext and returns it unchanged, so a paste of
  // the plaintext itself would otherwise compare equal in development and report
  // a healthy key that was never checked.
  if (value.split(":").length !== 3) return "mismatch";

  try {
    return decrypt(value) === CANARY_PLAINTEXT ? "ok" : "mismatch";
  } catch {
    // A wrong key, a truncated value and a value written by a different
    // deployment all land here. They are the same finding: this key cannot read
    // what was stored.
    return "mismatch";
  }
}

/**
 * Can this process encrypt and decrypt at all?
 *
 * Weaker than the canary — any key round-trips with itself — but it is the only
 * check available before a canary exists, and it catches a missing or unusable
 * key, which is the other way this breaks.
 */
export function checkRoundTrip(): "ok" | "failed" {
  try {
    return decrypt(encrypt(CANARY_PLAINTEXT)) === CANARY_PLAINTEXT
      ? "ok"
      : "failed";
  } catch {
    return "failed";
  }
}
