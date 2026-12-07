/**
 * Fail-closed secret resolution.
 *
 * Several modules in this app previously fell back to a built-in literal when
 * their key env var was missing — e.g. `process.env.ENCRYPTION_KEY ||
 * "default-key-change-me-in-production-32-chars"`. A fallback key that ships in
 * the source tree is public, so data "encrypted" with it is effectively stored
 * in plaintext, and nothing anywhere reports the misconfiguration.
 *
 * These helpers keep local development frictionless while making production
 * refuse to run with a known key.
 *
 * Resolution is deliberately lazy (called from inside the function that needs
 * the key, never at module scope) so `next build` does not require the secret
 * to be present in the build environment.
 */

const warned = new Set<string>();

function message(name: string): string {
  return (
    `Missing required environment variable ${name}. ` +
    `Refusing to use a built-in fallback key: a key committed to the source tree is public, ` +
    `so data encrypted with it is effectively plaintext. Set ${name} for this environment.`
  );
}

/** Resolve a single secret, throwing in production when it is unset. */
export function requireSecret(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value && value.length > 0) return value;

  if (process.env.NODE_ENV === "production") {
    throw new Error(message(name));
  }

  if (!warned.has(name)) {
    warned.add(name);
    console.warn(
      `[crypto] ${name} is unset; using a development-only placeholder. ` +
        `Production will refuse to start with this value.`,
    );
  }
  return devFallback;
}

/** Resolve the first set secret from an ordered list of names. */
export function requireFirstSecret(names: string[], devFallback: string): string {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.length > 0) return value;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: one of ${names.join(", ")}. ` + message(names[0]));
  }

  const key = names.join("|");
  if (!warned.has(key)) {
    warned.add(key);
    console.warn(
      `[crypto] None of ${names.join(", ")} is set; using a development-only placeholder. ` +
        `Production will refuse to start with this value.`,
    );
  }
  return devFallback;
}
