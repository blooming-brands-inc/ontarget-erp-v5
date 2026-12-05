/**
 * Secrets are write-only from the browser's point of view.
 *
 * A route that returns a stored credential returns a mask instead, so a settings
 * form can still show "a value is saved" without the value ever reaching the
 * client. The mask is then ignored on the way back, so an unchanged field never
 * overwrites the stored secret with the mask itself.
 */
export const MASKED_SECRET = "••••••••";

/** Mask for a response body; `null` when nothing is stored. */
export function maskSecret(stored: string | null | undefined): string | null {
  return stored ? MASKED_SECRET : null;
}

/**
 * True when an incoming value means "leave the stored secret alone": absent, an
 * empty string, or a mask.
 *
 * The check is "contains a bullet" rather than "is exactly the mask" because a
 * user can type into a field that was pre-filled with the mask, turning it into
 * `••••••••sk_live_...`. Treating that as unchanged keeps the stored secret
 * instead of encrypting the mask plus the new text.
 */
export function isUnchangedSecret(value: unknown): boolean {
  if (typeof value !== "string") return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed.includes("•");
}
