/**
 * `GET /api/health/crypto` — does this deployment's key open its own data?
 *
 * Returns 200 only when the deployment can encrypt/decrypt *and* a value stored
 * under the production key reads back correctly. Anything else is 503, with a
 * short reason.
 *
 * ## Why a public endpoint is acceptable
 *
 * It returns a state, never a key, a plaintext, or a ciphertext: `ok`,
 * `unconfigured`, or `mismatch`, plus one sentence of guidance. The information
 * it discloses is "this deployment's crypto is broken", which is worth more to
 * the operator than to anyone else, and it has to be reachable without
 * credentials to be usable as a deploy check.
 *
 * ## Why not just rely on logs
 *
 * A key mismatch is silent until someone reads an encrypted column. This turns it
 * into a status code you can hit after a deploy, point monitoring at, or check
 * from a phone — which is the difference between finding out now and finding out
 * from a customer.
 */

import { NextResponse } from "next/server";
import { checkCanary, checkRoundTrip } from "@/lib/crypto-canary";

/** Never cached: the whole point is the state of the deployment right now. */
export const dynamic = "force-dynamic";

export async function GET() {
  const roundTrip = checkRoundTrip();
  const canary = checkCanary(process.env.ENCRYPTION_CANARY);
  const healthy = roundTrip === "ok" && canary === "ok";

  const detail = healthy
    ? "Encryption works and the stored canary decrypts with this deployment's key."
    : roundTrip !== "ok"
      ? "This deployment cannot encrypt and decrypt with its ENCRYPTION_KEY. Every encrypted column will fail on read."
      : canary === "unconfigured"
        ? "ENCRYPTION_CANARY is not set, so this key has never been checked against stored data. Run `npm run crypto:canary` where the production key is available and set the value it prints."
        : "The stored canary does not decrypt with this deployment's ENCRYPTION_KEY: this is not the key that encrypted the data, or the canary was generated with a different one.";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "fail",
      checks: { roundTrip, canary },
      detail,
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "cache-control": "no-store, max-age=0",
        // A CDN-cached health answer would be worse than none.
        "netlify-vary": "query",
      },
    },
  );
}
