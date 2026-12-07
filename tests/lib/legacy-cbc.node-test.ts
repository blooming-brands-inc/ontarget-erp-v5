/**
 * Coverage for the legacy CBC read path and the read-time migration.
 *
 * Deliberately not a mocha file. The repo's mocha cannot start on Node 26 — its
 * bundled `yargs` is loaded as ESM and throws `require is not defined in ES module
 * scope` — so a `*.test.ts` here would be committed but never executed. This runs
 * on `node:test` through ts-node:
 *
 *   npm run test:crypto
 */

import { afterEach, beforeEach, describe, it } from "node:test";
import { expect } from "chai";
import crypto from "crypto";
import {
  decryptLegacyCbc,
  isLegacyCbcCiphertext,
  LegacyCiphertextError,
  legacyCbcReadsAllowed,
} from "../../lib/legacy-cbc";
import { decrypt, encrypt, migrateLegacyRowSecrets } from "../../lib/encryption";
import {
  getEncryptionKey,
  getLegacyCbcKeys,
  resetEncryptionKeyCacheForTests,
} from "../../lib/encryption-key";

const TEST_KEY = "test-key-for-legacy-cbc-migration-32!"; // 36 chars, not hex

/** Write a value exactly the way the deleted lib/crypto.ts did. */
function legacyEncrypt(text: string, key: Buffer = getEncryptionKey()): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  const encrypted = cipher.update(text, "utf8", "hex") + cipher.final("hex");
  return `${iv.toString("hex")}:${encrypted}`;
}

describe("legacy CBC retirement", () => {
  const originalKey = process.env.ENCRYPTION_KEY;
  const originalGate = process.env.ENCRYPTION_LEGACY_CBC_READS;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
    delete process.env.ENCRYPTION_LEGACY_CBC_READS;
    resetEncryptionKeyCacheForTests();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalKey;

    if (originalGate === undefined) delete process.env.ENCRYPTION_LEGACY_CBC_READS;
    else process.env.ENCRYPTION_LEGACY_CBC_READS = originalGate;

    resetEncryptionKeyCacheForTests();
  });

  describe("isLegacyCbcCiphertext", () => {
    it("recognises the retired ivHex:ciphertextHex shape", () => {
      expect(isLegacyCbcCiphertext(legacyEncrypt("sk_live_secret"))).to.equal(true);
    });

    it("rejects GCM values, plaintext, and malformed values", () => {
      expect(isLegacyCbcCiphertext(encrypt("sk_live_secret"))).to.equal(false);
      expect(isLegacyCbcCiphertext("postgres://user:pass@host/db")).to.equal(false);
      expect(isLegacyCbcCiphertext("abc:def")).to.equal(false);
      expect(isLegacyCbcCiphertext("")).to.equal(false);
      expect(isLegacyCbcCiphertext(null)).to.equal(false);
      expect(isLegacyCbcCiphertext(undefined)).to.equal(false);
    });

    it("does not mistake a 64-character hex secret for ciphertext", () => {
      expect(isLegacyCbcCiphertext("a".repeat(64))).to.equal(false);
    });
  });

  describe("the read gate", () => {
    it("fails closed when the flag is unset", () => {
      const value = legacyEncrypt("smtp-password");

      expect(legacyCbcReadsAllowed()).to.equal(false);
      expect(() => decryptLegacyCbc(value)).to.throw(LegacyCiphertextError);
      expect(() => decrypt(value)).to.throw(LegacyCiphertextError);
    });

    it("only grants reads for explicit truthy values", () => {
      const value = legacyEncrypt("smtp-password");

      for (const flag of ["1", "true", "TRUE"]) {
        process.env.ENCRYPTION_LEGACY_CBC_READS = flag;
        expect(legacyCbcReadsAllowed(), flag).to.equal(true);
        expect(decrypt(value), flag).to.equal("smtp-password");
      }

      for (const flag of ["0", "false", "no", "", "yes"]) {
        process.env.ENCRYPTION_LEGACY_CBC_READS = flag;
        expect(legacyCbcReadsAllowed(), flag).to.equal(false);
      }
    });

    it("never gates GCM", () => {
      expect(decrypt(encrypt("sk_live_secret"))).to.equal("sk_live_secret");
    });
  });

  describe("migrateLegacyRowSecrets", () => {
    beforeEach(() => {
      process.env.ENCRYPTION_LEGACY_CBC_READS = "1";
    });

    it("rewrites legacy fields as GCM, saving them against the row id", async () => {
      const legacy = legacyEncrypt("stripe-secret");
      const row = { id: "gw_1", secretKey: legacy, publicKey: null };
      const saved: Array<[string, Record<string, string>]> = [];

      await migrateLegacyRowSecrets(row, ["secretKey", "publicKey"], async (id, updates) => {
        saved.push([id, updates]);
      });

      expect(saved).to.have.length(1);
      expect(saved[0][0]).to.equal("gw_1");
      expect(saved[0][1]).to.have.all.keys("secretKey");
      expect(isLegacyCbcCiphertext(row.secretKey)).to.equal(false);
      expect(decrypt(row.secretKey)).to.equal("stripe-secret");
      expect(saved[0][1].secretKey).to.equal(row.secretKey);
    });

    it("does nothing on a second read", async () => {
      const row = { id: "gw_2", secretKey: legacyEncrypt("stripe-secret") };
      let calls = 0;

      await migrateLegacyRowSecrets(row, ["secretKey"], async () => {
        calls += 1;
      });
      await migrateLegacyRowSecrets(row, ["secretKey"], async () => {
        calls += 1;
      });

      expect(calls).to.equal(1);
    });

    it("leaves plaintext and GCM values untouched", async () => {
      const row = { id: "r1", smtpPassword: "plain", apiKey: encrypt("real-key") };
      let calls = 0;

      await migrateLegacyRowSecrets(row, ["smtpPassword", "apiKey"], async () => {
        calls += 1;
      });

      expect(calls).to.equal(0);
      expect(row.smtpPassword).to.equal("plain");
      expect(decrypt(row.apiKey)).to.equal("real-key");
    });

    it("keeps the upgraded value usable when the write fails", async () => {
      const row = { id: "r2", apiKey: legacyEncrypt("openai-key") };

      await migrateLegacyRowSecrets(row, ["apiKey"], async () => {
        throw new Error("database is down");
      });

      expect(decrypt(row.apiKey)).to.equal("openai-key");
    });

    it("is a no-op while the gate is closed", async () => {
      delete process.env.ENCRYPTION_LEGACY_CBC_READS;
      const legacy = legacyEncrypt("stripe-secret");
      const row = { id: "r3", secretKey: legacy };
      let calls = 0;

      await migrateLegacyRowSecrets(row, ["secretKey"], async () => {
        calls += 1;
      });

      expect(calls).to.equal(0);
      expect(row.secretKey).to.equal(legacy);
      expect(() => decrypt(row.secretKey)).to.throw(LegacyCiphertextError);
    });

    it("leaves a value it cannot read alone instead of writing garbage", async () => {
      const unreadable = legacyEncrypt(
        "x",
        crypto.createHash("sha256").update("some other key").digest(),
      );
      const row = { id: "r4", apiKey: unreadable };
      let calls = 0;

      await migrateLegacyRowSecrets(row, ["apiKey"], async () => {
        calls += 1;
      });

      expect(calls).to.equal(0);
      expect(row.apiKey).to.equal(unreadable);
    });
  });

  describe("key derivation fallback", () => {
    // A key that is valid as both 64 hex characters and 32 ASCII bytes, which is
    // the shape that made the two derivations diverge.
    const HEX_KEY = "0123456789abcdef".repeat(4);
    const ASCII_DERIVATION = Buffer.from(
      HEX_KEY.padEnd(32, "0").slice(0, 32),
      "utf-8",
    );
    const HEX_DERIVATION = Buffer.from(HEX_KEY, "hex");

    // These cases are about which key is tried, not about the gate, which has
    // its own coverage above.
    beforeEach(() => {
      process.env.ENCRYPTION_LEGACY_CBC_READS = "1";
    });

    const useHexKey = () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      resetEncryptionKeyCacheForTests();
    };

    it("offers both derivations for a 64-char hex key, legacy first", () => {
      useHexKey();

      const keys = getLegacyCbcKeys();
      expect(keys).to.have.length(2);
      expect(keys[0].equals(ASCII_DERIVATION)).to.equal(true);
      expect(keys[1].equals(HEX_DERIVATION)).to.equal(true);
    });

    it("offers a single derivation for a non-hex key", () => {
      expect(getLegacyCbcKeys()).to.have.length(1);
    });

    it("decrypts a row written with the pre-refactor ASCII derivation", () => {
      useHexKey();
      expect(decrypt(legacyEncrypt("sk_live_pre_refactor", ASCII_DERIVATION))).to.equal(
        "sk_live_pre_refactor",
      );
    });

    it("still decrypts a row written with the current derivation", () => {
      useHexKey();
      expect(decrypt(legacyEncrypt("sk_live_post_refactor", HEX_DERIVATION))).to.equal(
        "sk_live_post_refactor",
      );
    });

    it("migrates a pre-refactor row to GCM under the current key", async () => {
      useHexKey();
      process.env.ENCRYPTION_LEGACY_CBC_READS = "1";

      const row = {
        id: "gw_hex",
        secretKey: legacyEncrypt("stripe-legacy", ASCII_DERIVATION),
      };
      let calls = 0;

      await migrateLegacyRowSecrets(row, ["secretKey"], async () => {
        calls += 1;
      });

      expect(calls).to.equal(1);
      expect(isLegacyCbcCiphertext(row.secretKey)).to.equal(false);

      // The replacement is GCM under the current key, so it reads back with the
      // legacy fallback out of the picture entirely.
      delete process.env.ENCRYPTION_LEGACY_CBC_READS;
      expect(decrypt(row.secretKey)).to.equal("stripe-legacy");
    });

    it("refuses a value no candidate key can read", () => {
      useHexKey();
      const value = legacyEncrypt(
        "sk_live_elsewhere",
        crypto.createHash("sha256").update("some other key").digest(),
      );
      expect(() => decrypt(value)).to.throw();
    });
  });
});
