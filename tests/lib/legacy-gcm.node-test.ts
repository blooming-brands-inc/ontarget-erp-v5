/**
 * Coverage for the pre-refactor GCM key derivation.
 *
 * This is the test the hex-versus-ASCII question needed: it does not assert
 * which form `ENCRYPTION_KEY` holds, it proves that both forms can be told apart
 * from the data, so a deployment does not have to be inspected to answer it.
 *
 * Deliberately `node:test`, not mocha, matching `legacy-cbc.node-test.ts`. Run:
 *
 *   npm run test:crypto
 */

import { afterEach, describe, it } from "node:test";
import { expect } from "chai";
import crypto from "crypto";
import { decrypt, encrypt } from "../../lib/encryption";
import {
  getEncryptionKey,
  getLegacyAsciiKey,
  getLegacyCbcKeys,
  resetEncryptionKeyCacheForTests,
} from "../../lib/encryption-key";
import { isGcmShaped, readGcmWithEitherKey } from "../../lib/legacy-gcm";

/** 64 hex characters — the only key form where the derivations differ. */
const HEX_KEY = crypto
  .createHash("sha256")
  .update("fixture-hex-key")
  .digest("hex");
/** Any other form; padding and truncation then produce the same bytes twice. */
const ASCII_KEY = "fixture-ascii-key-for-legacy-gcm";

/**
 * Write a value exactly the way `lib/encryption.ts` did before the derivation
 * was unified: raw key text, padded with "0", truncated to 32 bytes.
 */
function preRefactorEncrypt(text: string, raw: string): string {
  const key = Buffer.from(raw.padEnd(32, "0").slice(0, 32), "utf-8");
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted =
    cipher.update(text, "utf8", "base64") + cipher.final("base64");
  return `${iv.toString("base64")}:${cipher
    .getAuthTag()
    .toString("base64")}:${encrypted}`;
}

describe("pre-refactor GCM key derivation", () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  function useKey(raw: string): void {
    process.env.ENCRYPTION_KEY = raw;
    resetEncryptionKeyCacheForTests();
  }

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalKey;
    resetEncryptionKeyCacheForTests();
  });

  it("a hex key produces two distinct 32-byte derivations, ASCII first", () => {
    useKey(HEX_KEY);

    const legacy = getLegacyAsciiKey();
    expect(legacy, "a hex key must yield a separate legacy derivation").to.not.equal(
      null,
    );
    if (!legacy) return;

    expect(legacy.length).to.equal(32);
    expect(legacy.equals(getEncryptionKey())).to.equal(false);

    const keys = getLegacyCbcKeys();
    expect(keys).to.have.length(2);
    expect(keys[0].equals(legacy)).to.equal(true);
    expect(keys[1].equals(getEncryptionKey())).to.equal(true);
  });

  it("a non-hex key produces no separate derivation", () => {
    useKey(ASCII_KEY);

    expect(getLegacyAsciiKey()).to.equal(null);
    expect(getLegacyCbcKeys()).to.have.length(1);
  });

  it("the current key cannot open a pre-refactor value — the merge blocker, reproduced", () => {
    useKey(HEX_KEY);

    const value = preRefactorEncrypt("sk_live_example", HEX_KEY);

    expect(() => decrypt(value)).to.throw();
  });

  it("the value is still readable, and the reader names the derivation", () => {
    useKey(HEX_KEY);

    const read = readGcmWithEitherKey(
      preRefactorEncrypt("sk_live_example", HEX_KEY),
    );

    expect(read).to.not.equal(null);
    expect(read?.derivation).to.equal("pre-refactor");
    expect(read?.plaintext).to.equal("sk_live_example");
  });

  it("rewriting makes the value canonical, so the deploy is safe", () => {
    useKey(HEX_KEY);

    const read = readGcmWithEitherKey(preRefactorEncrypt("token-123", HEX_KEY));
    if (!read) throw new Error("fixture should be readable");
    expect(read.derivation).to.equal("pre-refactor");

    const upgraded = encrypt(read.plaintext);
    expect(readGcmWithEitherKey(upgraded)?.derivation).to.equal("canonical");
    expect(decrypt(upgraded)).to.equal("token-123");
  });

  it("with a non-hex key everything is already canonical — the sweep is a no-op", () => {
    useKey(ASCII_KEY);

    expect(readGcmWithEitherKey(encrypt("plain-old"))?.derivation).to.equal(
      "canonical",
    );

    // Written by the old code path, readable because both derivations agree.
    expect(
      readGcmWithEitherKey(preRefactorEncrypt("plain-old", ASCII_KEY))
        ?.derivation,
    ).to.equal("canonical");
  });

  it("returns null when no key opens the value", () => {
    useKey(HEX_KEY);

    const unrelated = crypto
      .createHash("sha256")
      .update("some-other-deployment")
      .digest("hex");

    expect(readGcmWithEitherKey(preRefactorEncrypt("x", unrelated))).to.equal(
      null,
    );
  });

  it("the shape check separates GCM from CBC and from plaintext with colons", () => {
    useKey(HEX_KEY);

    expect(isGcmShaped(encrypt("abc"))).to.equal(true);
    expect(isGcmShaped("0123456789abcdef0123456789abcdef:deadbeef")).to.equal(
      false,
    );
    expect(isGcmShaped("https://example.com:8080/path")).to.equal(false);
    expect(isGcmShaped(null)).to.equal(false);
    expect(isGcmShaped("")).to.equal(false);
  });
});
