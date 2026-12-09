/**
 * Guards the parts of the Hedera integration that the SDK migration touches
 * without needing a network: key-curve parsing, error mapping, and consensus
 * timestamp conversion.
 *
 * Deliberately not a mocha file. The repo's mocha cannot start on Node 26 (its
 * bundled yargs loads as ESM and throws), so a `*.test.ts` here would be
 * committed and never executed. Run with:
 *
 *   npm run test:hedera-helpers
 */

import { describe, it } from "node:test";
import { expect } from "chai";
import {
  describeHederaError,
  hederaTimestampToDate,
  parseOperatorPrivateKey,
} from "../../lib/hedera/service";

describe("parseOperatorPrivateKey", () => {
  it("parses a 0x-prefixed raw ECDSA key as ECDSA", async () => {
    const { PrivateKey } = await import("@hiero-ledger/sdk");
    const source = PrivateKey.generateECDSA();
    // toStringRaw() is unprefixed; the 0x form is what the settings UI and the
    // Hedera portal produce, and it must select the ECDSA curve.
    const raw = `0x${source.toStringRaw()}`;

    const parsed = await parseOperatorPrivateKey(raw, null);
    expect(parsed.publicKey.toString()).to.equal(source.publicKey.toString());
  });

  it("honours an explicit ECDSA key type for DER input", async () => {
    const { PrivateKey } = await import("@hiero-ledger/sdk");
    const source = PrivateKey.generateECDSA();

    const parsed = await parseOperatorPrivateKey(
      source.toStringDer(),
      "ECDSA"
    );
    expect(parsed.publicKey.toString()).to.equal(source.publicKey.toString());
    // toStringRaw() returns 64 hex characters without a 0x prefix; the admin
    // route adds one before handing the value to ethers.Wallet, so this shape
    // is load-bearing and should not drift.
    expect(parsed.toStringRaw()).to.match(/^[0-9a-f]{64}$/i);
  });

  it("honours an explicit ED25519 key type for DER input", async () => {
    const { PrivateKey } = await import("@hiero-ledger/sdk");
    const source = PrivateKey.generateED25519();

    const parsed = await parseOperatorPrivateKey(
      source.toStringDer(),
      "ED25519"
    );
    expect(parsed.publicKey.toString()).to.equal(source.publicKey.toString());
  });

  it("accepts an unprefixed raw ECDSA key when the type says ECDSA", async () => {
    const { PrivateKey } = await import("@hiero-ledger/sdk");
    const source = PrivateKey.generateECDSA();
    const unprefixed = source.toStringRaw().replace(/^0x/i, "");

    const parsed = await parseOperatorPrivateKey(unprefixed, "ECDSA");
    expect(parsed.publicKey.toString()).to.equal(source.publicKey.toString());
  });
});

describe("describeHederaError", () => {
  const cases: Array<[string, RegExp]> = [
    ["BUSY", /throttl/i],
    ["INSUFFICIENT_PAYER_BALANCE", /top up/i],
    ["INSUFFICIENT_TX_FEE", /top up/i],
    ["INVALID_SIGNATURE", /signature/i],
    ["INVALID_ACCOUNT_ID", /does not recognise/i],
    ["ACCOUNT_ID_DOES_NOT_EXIST", /does not recognise/i],
    ["Hedera credentials not configured", /No Hedera credentials/i],
    ["connect ECONNREFUSED 1.2.3.4:50211", /could not reach|Could not reach/i],
    ["something else entirely", /rejected the request/i],
  ];

  for (const [message, expected] of cases) {
    it(`maps ${message}`, () => {
      expect(describeHederaError(new Error(message))).to.match(expected);
    });
  }

  it("reads non-Error throwables", () => {
    expect(describeHederaError("BUSY")).to.match(/throttl/i);
  });
});

describe("hederaTimestampToDate", () => {
  it("converts a consensus timestamp with nanoseconds", () => {
    // The shape Hedera returns: seconds.nanoseconds, which Date.parse rejects.
    const date = hederaTimestampToDate("1796617837.429096593");
    expect(date).to.be.instanceOf(Date);
    expect(date?.getTime()).to.equal(1796617837429);
  });

  it("handles a missing fraction", () => {
    expect(hederaTimestampToDate("1796617837")?.getTime()).to.equal(
      1796617837000
    );
  });

  it("returns null for absent, zero, or unusable values", () => {
    for (const value of [null, undefined, "", "0", "0.0", "not-a-timestamp"]) {
      expect(hederaTimestampToDate(value), String(value)).to.equal(null);
    }
  });
});
