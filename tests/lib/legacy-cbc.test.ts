import { expect } from "chai";
import crypto from "crypto";
import {
  decryptLegacyCbc,
  isLegacyCbcCiphertext,
  LegacyCiphertextError,
  legacyCbcReadsAllowed,
} from "../../lib/legacy-cbc";
import {
  decrypt,
  encrypt,
  migrateLegacyRowSecrets,
} from "../../lib/encryption";
import {
  getEncryptionKey,
  getLegacyCbcKeys,
  resetEncryptionKeyCacheForTests,
} from "../../lib/encryption-key";

/** Write a value exactly the way the deleted lib/crypto.ts did. */
function legacyEncrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", getEncryptionKey(), iv);
  const encrypted = cipher.update(text, "utf8", "hex") + cipher.final("hex");
  return `${iv.toString("hex")}:${encrypted}`;
}

describe("legacy CBC retirement", () => {
  const originalKey = process.env.ENCRYPTION_KEY;
  const originalGate = process.env.ENCRYPTION_LEGACY_CBC_READS;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = "test-key-for-legacy-cbc-migration-32!"; // 36 chars
    resetEncryptionKeyCacheForTests();
    delete process.env.ENCRYPTION_LEGACY_CBC_READS;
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

    it("rejects GCM values, plaintext, and values with the wrong IV length", () => {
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

  describe("reading", () => {
    it("fails closed when the flag is unset", () => {
      const value = legacyEncrypt("smtp-password");
      delete process.env.ENCRYPTION_LEGACY_CBC_READS;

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

    it("keeps reading GCM values with legacy reads disabled", () => {
      expect(decrypt(encrypt("sk_live_secret"))).to.equal("sk_live_secret");
    });
  });

  describe("migrateLegacyRowSecrets", () => {
    // The app fails closed, so a read-path migration only works in the window
    // where an operator has granted legacy reads.
    beforeEach(() => {
      process.env.ENCRYPTION_LEGACY_CBC_READS = "1";
    });

    it("rewrites legacy fields as GCM and persists them once", async () => {
      const legacy = legacyEncrypt("stripe-secret");
      const row = { id: "gw_1", secretKey: legacy, provider: "stripe", publicKey: null };
      const writes: Array<Record<string, string>> = [];

      const upgraded = await migrateLegacyRowSecrets(
        row,
        ["secretKey", "publicKey"],
        async (updates) => {
          writes.push(updates);
        },
      );

      expect(writes).to.have.length(1);
      expect(writes[0]).to.not.have.property("publicKey");
      expect(isLegacyCbcCiphertext(upgraded?.secretKey)).to.equal(false);
      expect(decrypt(upgraded!.secretKey)).to.equal("stripe-secret");
      expect(writes[0].secretKey).to.equal(upgraded!.secretKey);

      // Second read: already GCM, so nothing is written again.
      await migrateLegacyRowSecrets(upgraded!, ["secretKey"], async () => {
        writes.push({ unexpected: "write" });
      });
      expect(writes).to.have.length(1);
    });

    it("leaves plaintext and GCM values untouched", async () => {
      const row = { id: "r1", smtpPassword: "plain", apiKey: encrypt("real-key") };
      const writes: Array<Record<string, string>> = [];

      await migrateLegacyRowSecrets(row, ["smtpPassword", "apiKey"], async (u) => {
        writes.push(u);
      });

      expect(writes).to.have.length(0);
      expect(row.smtpPassword).to.equal("plain");
      expect(decrypt(row.apiKey)).to.equal("real-key");
    });

    it("keeps the upgraded value usable even when the write fails", async () => {
      const row = { id: "r2", apiKey: legacyEncrypt("openai-key") };

      const upgraded = await migrateLegacyRowSecrets(row, ["apiKey"], async () => {
        throw new Error("database is down");
      });

      expect(decrypt(upgraded!.apiKey)).to.equal("openai-key");
    });

    it("does nothing while legacy reads are closed", async () => {
      delete process.env.ENCRYPTION_LEGACY_CBC_READS;
      const legacy = legacyEncrypt("stripe-secret");
      const row = { id: "gw_2", secretKey: legacy };
      const writes: Array<Record<string, string>> = [];

      await migrateLegacyRowSecrets(row, ["secretKey"], async (u) => {
        writes.push(u);
      });

      expect(writes).to.have.length(0);
      expect(row.secretKey).to.equal(legacy);
      expect(() => decrypt(row.secretKey)).to.throw(LegacyCiphertextError);
    });

    it("returns null rows unchanged", async () => {
      const result = await migrateLegacyRowSecrets<{ apiKey: string }>(
        null,
        ["apiKey"],
        async () => {},
      );
      expect(result).to.equal(null);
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

    /** Write a CBC value with an explicit key, as the retired writer did. */
    function legacyEncryptWith(text: string, key: Buffer): string {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
      return `${iv.toString("hex")}:${cipher.update(text, "utf8", "hex") + cipher.final("hex")}`;
    }

    it("offers both derivations for a 64-char hex key, legacy first", () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      resetEncryptionKeyCacheForTests();

      const keys = getLegacyCbcKeys();
      expect(keys).to.have.length(2);
      expect(keys[0].equals(ASCII_DERIVATION)).to.equal(true);
      expect(keys[1].equals(HEX_DERIVATION)).to.equal(true);
    });

    it("offers a single derivation for a non-hex key", () => {
      expect(getLegacyCbcKeys()).to.have.length(1);
    });

    it("decrypts a row written with the pre-refactor ASCII derivation", () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      resetEncryptionKeyCacheForTests();

      const value = legacyEncryptWith("sk_live_pre_refactor", ASCII_DERIVATION);
      expect(decrypt(value)).to.equal("sk_live_pre_refactor");
    });

    it("still decrypts a row written with the current derivation", () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      resetEncryptionKeyCacheForTests();

      const value = legacyEncryptWith("sk_live_post_refactor", HEX_DERIVATION);
      expect(decrypt(value)).to.equal("sk_live_post_refactor");
    });

    it("migrates a pre-refactor row to GCM under the current key", async () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      process.env.ENCRYPTION_LEGACY_CBC_READS = "1";
      resetEncryptionKeyCacheForTests();

      const row = {
        id: "gw_hex",
        secretKey: legacyEncryptWith("stripe-legacy", ASCII_DERIVATION),
      };
      const writes: Array<Record<string, string>> = [];

      await migrateLegacyRowSecrets(row, ["secretKey"], async (updates) => {
        writes.push(updates);
      });

      expect(writes).to.have.length(1);
      expect(isLegacyCbcCiphertext(row.secretKey)).to.equal(false);

      // The replacement is GCM under the current (hex-decoded) key, so it reads
      // back without any legacy fallback in play.
      delete process.env.ENCRYPTION_LEGACY_CBC_READS;
      expect(decrypt(row.secretKey)).to.equal("stripe-legacy");
    });

    it("refuses a value no candidate key can read", () => {
      process.env.ENCRYPTION_KEY = HEX_KEY;
      resetEncryptionKeyCacheForTests();

      const value = legacyEncryptWith(
        "sk_live_elsewhere",
        crypto.createHash("sha256").update("some other key").digest(),
      );
      expect(() => decrypt(value)).to.throw();
    });
  });
});
