/**
 * The pre-refactor GCM key derivation, and the four classifications the sweep
 * acts on.
 *
 * These do not assert which form `ENCRYPTION_KEY` holds. They prove the two forms
 * can be told apart from the data — which is what made deployment inspection
 * unnecessary — and that each value gets the classification that decides whether
 * it is rewritten, skipped, or reported.
 *
 * Deliberately `node:test`, matching `legacy-cbc.node-test.ts`. Run:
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
import { readGcm } from "../../lib/legacy-gcm";

/** 64 hex characters — the only key form where the two derivations differ. */
const HEX_KEY = crypto.createHash("sha256").update("fixture-hex-key").digest("hex");
/** Any other form; padding and truncation then produce the same bytes twice. */
const ASCII_KEY = "fixture-ascii-key-for-legacy-gcm";
/** A key from a different deployment: opens nothing here. */
const FOREIGN_KEY = crypto.createHash("sha256").update("other-deployment").digest("hex");

/** Canonical base64 of `n` zero bytes, for building structurally valid fixtures. */
function zeros(n: number): string {
  return Buffer.alloc(n).toString("base64");
}

/**
 * Write a value exactly the way `lib/encryption.ts` did before the derivation was
 * unified: raw key text, padded with "0" and truncated to 32 bytes.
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

/** Write the way it does now, optionally with a non-default IV length. */
function canonicalEncrypt(text: string, ivBytes = 16): string {
  const iv = crypto.randomBytes(ivBytes);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted =
    cipher.update(text, "utf8", "base64") + cipher.final("base64");
  return `${iv.toString("base64")}:${cipher
    .getAuthTag()
    .toString("base64")}:${encrypted}`;
}

/** Rewrite one part, to model a corrupted or non-standard row. */
function withPart(
  value: string,
  index: 0 | 1 | 2,
  mutate: (bytes: Buffer) => Buffer,
): string {
  const parts = value.split(":");
  parts[index] = mutate(Buffer.from(parts[index], "base64")).toString("base64");
  return parts.join(":");
}

describe("pre-refactor GCM key derivation", () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  function selectKey(raw: string): void {
    process.env.ENCRYPTION_KEY = raw;
    resetEncryptionKeyCacheForTests();
  }

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalKey;
    resetEncryptionKeyCacheForTests();
  });

  it("a hex key produces two distinct 32-byte derivations, ASCII first", () => {
    selectKey(HEX_KEY);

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
    selectKey(ASCII_KEY);

    expect(getLegacyAsciiKey()).to.equal(null);
    expect(getLegacyCbcKeys()).to.have.length(1);
  });

  it("the current key cannot open a pre-refactor value — the merge blocker, reproduced", () => {
    selectKey(HEX_KEY);

    const value = preRefactorEncrypt("sk_live_example", HEX_KEY);

    expect(() => decrypt(value)).to.throw();
  });

  it("a pre-refactor value is readable, and named as such", () => {
    selectKey(HEX_KEY);

    const read = readGcm(preRefactorEncrypt("sk_live_example", HEX_KEY));

    expect(read.kind).to.equal("pre-refactor");
    expect(read.kind === "pre-refactor" && read.plaintext).to.equal(
      "sk_live_example",
    );
  });

  it("a value written now is canonical, so the sweep never rewrites it", () => {
    // Covered for both key forms: rewriting a live credential that already works
    // is the one outcome worse than leaving a legacy row behind.
    for (const key of [HEX_KEY, ASCII_KEY]) {
      selectKey(key);

      const read = readGcm(encrypt("sk_live_example"));
      expect(read.kind, `key form ${key.slice(0, 4)}…`).to.equal("canonical");
      expect(read.kind === "canonical" && read.plaintext).to.equal(
        "sk_live_example",
      );
    }
  });

  it("rewriting makes the value canonical, so the deploy is safe", () => {
    selectKey(HEX_KEY);

    const read = readGcm(preRefactorEncrypt("token-123", HEX_KEY));
    if (read.kind !== "pre-refactor") throw new Error("fixture should be readable");

    const upgraded = encrypt(read.plaintext);
    expect(readGcm(upgraded).kind).to.equal("canonical");
    expect(decrypt(upgraded)).to.equal("token-123");
  });

  it("with a non-hex key old rows are already canonical — the sweep is a no-op", () => {
    selectKey(ASCII_KEY);

    // Written by the old code path, readable as-is because the derivations agree,
    // so there is nothing for the sweep to find and nothing to rewrite.
    expect(readGcm(preRefactorEncrypt("plain-old", ASCII_KEY)).kind).to.equal(
      "canonical",
    );
  });

  it("a value no known key opens is reported unreadable, not skipped", () => {
    selectKey(HEX_KEY);

    // Written by another deployment: structurally valid, authenticates under
    // nothing here. This is a credential the customer has lost, and the sweep has
    // to say so rather than pass it over.
    expect(readGcm(preRefactorEncrypt("x", FOREIGN_KEY)).kind).to.equal(
      "unreadable",
    );

    // Same row, one byte of ciphertext flipped: the auth tag is what catches it.
    const corrupted = withPart(canonicalEncrypt("x"), 2, (bytes) => {
      bytes[0] ^= 0xff;
      return bytes;
    });
    expect(readGcm(corrupted).kind).to.equal("unreadable");
  });

  it("a 12-byte auth tag is still GCM — reported, not skipped as non-ciphertext", () => {
    selectKey(HEX_KEY);

    // Older GCM tooling emitted 12-byte tags. Such a row cannot be read here, but
    // the shape check has to keep it in scope or it disappears silently.
    const shortTag = withPart(canonicalEncrypt("x"), 1, (bytes) =>
      bytes.subarray(0, 12),
    );

    expect(readGcm(shortTag).kind).to.equal("unreadable");
  });

  it("a 12-byte IV still reads — the accepted range is deliberate", () => {
    selectKey(HEX_KEY);

    const read = readGcm(canonicalEncrypt("short-iv", 12));
    expect(read.kind).to.equal("canonical");
    expect(read.kind === "canonical" && read.plaintext).to.equal("short-iv");
  });

  it("values that are not GCM are never treated as ciphertext", () => {
    selectKey(HEX_KEY);

    // Retired AES-256-CBC: two parts, hex. The CBC sweep's business.
    expect(
      readGcm("0123456789abcdef0123456789abcdef:deadbeef").kind,
    ).to.equal("other");
    // Plaintext that happens to contain colons.
    expect(readGcm("https://example.com:8080/path").kind).to.equal("other");
    expect(readGcm("user:password:extra").kind).to.equal("other");
    // Absent values.
    expect(readGcm(null).kind).to.equal("other");
    expect(readGcm("").kind).to.equal("other");
    // Four parts, one part too many.
    expect(readGcm(`${zeros(16)}:${zeros(16)}:${zeros(4)}:${zeros(4)}`).kind).to.equal(
      "other",
    );
    // Right part count, but a part that is not canonical base64. Node decodes
    // junk into plausible byte counts, so this must be rejected structurally.
    expect(readGcm(`${zeros(16)}:${zeros(16)}:not base64!!`).kind).to.equal("other");
    expect(readGcm(`${zeros(16)}:${zeros(16)}:A`).kind).to.equal("other");
    // 8-byte IV: not a shape this app ever wrote.
    expect(readGcm(`${zeros(8)}:${zeros(16)}:${zeros(4)}`).kind).to.equal("other");
  });

  it("a structurally valid row no key opens is unreadable, not 'other'", () => {
    selectKey(HEX_KEY);

    expect(readGcm(`${zeros(16)}:${zeros(16)}:${zeros(4)}`).kind).to.equal(
      "unreadable",
    );
  });
});
