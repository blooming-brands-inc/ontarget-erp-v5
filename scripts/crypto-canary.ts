/**
 * Generate the crypto canary: a known value encrypted with this environment's
 * `ENCRYPTION_KEY`.
 *
 *   npm run crypto:canary
 *
 * Run it **where the production key is available** — the value must be encrypted
 * with the key production actually uses, or `GET /api/health/crypto` will report
 * a mismatch that means nothing.
 *
 * Then set the printed value as `ENCRYPTION_CANARY` in the deployment's
 * environment (Netlify → Site configuration → Environment variables, production
 * scope only) and redeploy. The endpoint answers the question from then on.
 *
 * The printed value is ciphertext; it is safe to store as an environment
 * variable. It is *not* safe to regenerate casually: if the key has legitimately
 * changed, regenerating hides the very breakage the canary exists to detect, so
 * only regenerate after confirming the deployment reads its data correctly.
 */

import {
  CANARY_PLAINTEXT,
  buildCanary,
  checkCanary,
  checkRoundTrip,
} from "@/lib/crypto-canary";

function main(): void {
  if (checkRoundTrip() !== "ok") {
    console.error(
      "This process cannot encrypt and decrypt with its ENCRYPTION_KEY, so it " +
        "cannot build a canary. Fix the key first.",
    );
    process.exitCode = 1;
    return;
  }

  if (!process.env.ENCRYPTION_KEY) {
    console.warn(
      "\n  ! ENCRYPTION_KEY is not set in this shell, so the canary below was\n" +
        "    encrypted with the development placeholder. It will not match\n" +
        "    production. Re-run with the production key exported.\n",
    );
  }

  const canary = buildCanary();

  // Fail loudly rather than printing something the endpoint would reject.
  if (checkCanary(canary) !== "ok") {
    console.error(
      "Built a canary that does not verify against this key. Refusing to print it.",
    );
    process.exitCode = 1;
    return;
  }

  console.log("\nEncrypted with the key in this shell:\n");
  console.log(`ENCRYPTION_CANARY=${canary}\n`);
  console.log(`It decrypts to: ${CANARY_PLAINTEXT}`);
  console.log(
    "\nNext: set ENCRYPTION_CANARY in the deployment's production environment,\n" +
      "redeploy, then GET /api/health/crypto — 200 means this key opens this data.\n",
  );
}

main();
