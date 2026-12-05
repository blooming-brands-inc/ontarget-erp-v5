/**
 * Coverage for the crypto canary — the probe behind GET /api/health/crypto.
 *
 * What matters here is not that a correct key passes; it is that every wrong
 * state *fails*. A health check that reports `ok` when it has nothing to compare
 * against is worse than no health check, because it buys silence.
 *
 * Deliberately `node:test`, matching the other crypto suites. Run:
 *
 *   npm run test:canary
 */

import { describe, it } from "node:test";
import { expect } from "chai";
import crypto from "crypto";
import { checkCanary, checkRoundTrip, buildCanary, CANARY_PLAINTEXT } from "../../lib/crypto-canary";

/**
 * A GCM value encrypted under a key this deployment is not using.
 *
 * Built with `crypto` directly rather than through the app, because the point is
 * a value the app's key cannot open — and because the app reads its key once at
 * module load, so a second key cannot be installed in-process.
 */
function encryptUnderAnotherKey(text: string): string {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted =
    cipher.update(text, "utf8", "base64") + cipher.final("base64");
  return `${iv.toString("base64")}:${cipher
    .getAuthTag()
    .toString("base64")}:${encrypted}`;
}

describe("crypto canary", () => {
  it("a canary built with this key verifies", () => {
    expect(checkCanary(buildCanary())).to.equal("ok");
  });

  it("produces a three-part GCM value, which is what the check requires", () => {
    expect(buildCanary().split(":")).to.have.length(3);
  });

  it("a canary written under a different key is a mismatch, not a pass", () => {
    // The real-world case: this deployment's key is not the key that wrote the
    // data. The only correct answer is a failure.
    expect(checkCanary(encryptUnderAnotherKey(CANARY_PLAINTEXT))).to.equal(
      "mismatch",
    );
  });

  it("an absent or blank canary is 'unconfigured', never 'ok'", () => {
    // An unconfigured check must not read as health, or the probe silently
    // becomes a green light with nothing behind it.
    expect(checkCanary(undefined)).to.equal("unconfigured");
    expect(checkCanary("")).to.equal("unconfigured");
    expect(checkCanary("   ")).to.equal("unconfigured");
  });

  it("the plaintext itself is a mismatch, not a pass", () => {
    // Pasting the plaintext instead of the ciphertext must not satisfy the check;
    // `decrypt` on this branch would otherwise return it unchanged.
    expect(checkCanary(CANARY_PLAINTEXT)).to.equal("mismatch");
  });

  it("garbage and truncated values are mismatches", () => {
    const valid = buildCanary();
    const truncated = valid.split(":").slice(0, 2).join(":");

    expect(checkCanary("not:ciphertext")).to.equal("mismatch");
    expect(checkCanary(truncated)).to.equal("mismatch");
    expect(checkCanary(valid.slice(0, valid.length - 4))).to.equal("mismatch");
  });

  it("the round trip passes with a usable key", () => {
    expect(checkRoundTrip()).to.equal("ok");
  });
});
