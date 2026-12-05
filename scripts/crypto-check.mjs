#!/usr/bin/env node
/**
 * The pre-merge check for the crypto stack, as one command.
 *
 *   npm run crypto:check
 *
 * Two migrations have to be settled before #192 can merge: rows still in the
 * retired AES-256-CBC format, and AES-256-GCM rows written under the pre-refactor
 * key derivation. Each has its own sweep and its own `--dry-run --fail-if-any`
 * gate, and running one is not evidence about the other — so the check is only
 * meaningful when both run.
 *
 * It runs both, in order, with those flags. **The second always runs**, even when
 * the first fails: `&&` chaining is the obvious way to write this and it is
 * exactly how the check gets half-run, because a single failing sweep exits
 * before the other one is ever asked.
 *
 * The exit code is 0 only when both pass. Each sweep's own report is passed
 * through untouched, because the failure that matters is a table and a row id.
 *
 * ## Reading the result
 *
 * - Both PASS → nothing is left in either legacy format. The derivation question
 *   is settled for this database; #192 can merge.
 * - CBC FAIL → run `npm run crypto:migrate-cbc` (no `--dry-run`) first.
 * - GCM FAIL → run `npm run crypto:reencrypt-gcm` first. Its report also lists
 *   values no key opens; those do not affect this verdict and only fail the sweep
 *   itself with `--fail-on-unreadable`.
 *
 * Neither sweep writes anything here: both are invoked with `--dry-run`.
 */

import { spawnSync } from "node:child_process";

const CHECKS = [
  {
    name: "legacy CBC",
    script: "crypto:migrate-cbc",
    describes: "values still in the retired aes-256-cbc format",
  },
  {
    name: "pre-refactor GCM",
    script: "crypto:reencrypt-gcm",
    describes: "GCM values written under the old key derivation",
  },
];

const RULE = "─".repeat(72);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

const results = [];

for (const [index, check] of CHECKS.entries()) {
  console.log(`\n${RULE}`);
  console.log(`${index + 1}/${CHECKS.length}  ${check.name} — ${check.describes}`);
  console.log(RULE);

  const run = spawnSync(
    npm,
    ["run", "--silent", check.script, "--", "--dry-run", "--fail-if-any"],
    { stdio: "inherit", env: process.env },
  );

  if (run.error) {
    console.error(`  ! could not start "npm run ${check.script}": ${run.error.message}`);
  }

  const passed = run.status === 0;
  results.push({ ...check, passed, status: run.status, signal: run.signal });

  const outcome =
    run.status === null
      ? `terminated by ${run.signal ?? "a signal"}`
      : `exit ${run.status}`;
  console.log(`${passed ? "✔" : "✖"} ${check.name}: ${passed ? "PASS" : "FAIL"} (${outcome})`);
}

const failed = results.filter((result) => !result.passed);

console.log(`\n${"═".repeat(72)}`);

if (failed.length === 0) {
  console.log("Crypto migration check: PASS — both dry runs are clean.");
  console.log(
    "Nothing is left in either legacy format. The crypto stack can merge, and\n" +
      "lib/legacy-cbc.ts and lib/legacy-gcm.ts can be deleted once it deploys.",
  );
} else {
  console.log(
    `Crypto migration check: FAIL — ${failed.length} of ${results.length} checks did not pass.`,
  );
  for (const result of results) {
    console.log(`  ${result.passed ? "✔" : "✖"} ${result.name}`);
  }
  console.log(
    "\nDo not merge the crypto stack yet. Each failing sweep printed its tables and\n" +
      "row ids above; re-run that one without --dry-run to migrate, then run this\n" +
      "again.",
  );
}

console.log("═".repeat(72));

process.exitCode = failed.length === 0 ? 0 : 1;
