# OnTarget ERP v5 — security posture

Status: 2026-12-05, after the dependency/security pass merged. Update this when
something below changes.

## What landed

| PR | Change | Effect |
|---|---|---|
| #202 | `cross-spawn` → 7.1.2, `ws` → 7.5.14 / 8.23.1 via `ethers` override | critical + high closed |
| #203 | `next` 16.0.10 → **16.5.0** | critical DoS closed on every route; also cleared 3 highs and the nested `sharp` copy |
| #204 | `xlsx` registry 0.18.5 → official SheetJS **0.20.3** tarball | the one advisory npm could never fix; 19 call sites untouched |
| #205 | `ignore-scripts=true`, `npm audit signatures`, `.nvmrc`/`engines`, `netlify.toml` | install-time code execution off; provenance checked in CI; deploy Node pinned |
| #206 | `dependabot.yml`: weekly, grouped, capped at 5 | alerts now arrive as reviewable batches |
| #207 | CodeQL (`security-extended`) + gitleaks (pinned, checksum-verified) | first static analysis of our own code; covers the licence-gated secret gap |
| #208 | Overrides `protobufjs` 7.6.6, `shell-quote` 1.12.0, `fast-xml-parser` 5.12.1; `sharp` 0.35.6 | 3 criticals + libvips high closed |
| #209 | this document | durable record of the above |

## Measured result on `main`

Verified from a clean `rm -rf node_modules && npm ci` on the merged tree, not
from the individual branches:

| | Before | After |
|---|---|---|
| Advisories | 101 | **70** |
| Critical | 5 | **0** |
| `npm audit --omit=dev` | — | identical to full audit, so none of the 70 is dev-only |
| `next` | 16.0.10 | 16.5.0 |
| `protobufjs`, `shell-quote`, `fast-xml-parser`, `xlsx`, `cross-spawn` | flagged | clean |

The 28 remaining highs (`axios`, `@tiptap/core`, `@grpc/grpc-js`,
`@hashgraph/sdk`, `@imgly/background-removal`, `browserslist`,
`brace-expansion`, `flatted`, …) each need a parent major, so they are now
Dependabot's ungrouped major stream rather than an emergency.

## What CI enforces now

`checks` (required on `main`): `npm ci` → `npx prisma generate` →
`npm audit signatures` → `tsc --noEmit` → `lint` → `CI=1 npm run build`.

Plus `codeql` (`security-extended`, PR + push + weekly) and `gitleaks`
(diff-range, `--redact`, weekly full-history available on dispatch).

Branch protection: 1 review, stale reviews dismissed, `checks` required,
`enforce_admins: false` (deliberate — GitHub forbids self-approval, so requiring
a review while enforcing on admins would lock the sole admin out), no force
pushes, no deletions. No rulesets exist, so there are no ruleset bypass actors.

## Open decisions

1. **Crypto stack merge window** — runbook below. Needs production MySQL and
   `ENCRYPTION_KEY`; #192, #193, #196, #198, #199, #200 are written and tested but
   **unmerged**, so production still runs the older key handling.
2. **`tests/` and `scripts/` are gitignored, and so is every `*.md`.** `npm test`
   on `main` finds **zero test files**: the crypto suites verified for #198/#199
   do not exist in the repository, so CI can only prove it compiles. Un-ignoring
   is a policy call — this file is force-added in the meantime.
3. **Post-deploy spot checks no one here can do** (no session, no database):
   - one real `.xlsx` through each of the four import dialogs (#204)
   - one SES email (#208 — `fast-xml-parser`)
   - one Hedera read if live (#208 — `protobufjs`)
   - one image upload on each of the three image routes (#203/#208 — `sharp`)
4. **Old Dependabot PRs.** The nine pre-existing ones were left open. The new
   config has already produced its first grouped PR; whether to close the old
   single-advisory ones is your call.

## Blocked, with cause

| Item | Why |
|---|---|
| Retire the `ethers` → `ws` override | `ethers@6.17.0` (latest) still pins `ws@8.21.0`, inside the advisory range. Remove the override when ethers ships a fixed pin. |
| Enumerate push-protection bypass actors | `GET /repos/{owner}/{repo}/secret-scanning/push-protection-bypasses` → 404 without GHAS scopes. |
| `secret_scanning_non_provider_patterns`, `secret_scanning_validity_checks` | Licence-gated; the API accepts the PATCH and the setting stays `disabled`. gitleaks covers the first gap. |
| `crypto:reencrypt-gcm` / `crypto:migrate-cbc` dry runs | Need production MySQL + `ENCRYPTION_KEY`. |
| `ENCRYPTION_CANARY` | Only generatable where the production key lives; `/api/health/crypto` returns `503 unconfigured` until set (#199). |
| Netlify build status for a given merge | No CLI or token here. A failed build leaves the previous deploy serving, so a 200 on the site is *not* proof the newest build succeeded. |

## The coupling that must not drift

`ignore-scripts=true` stops `postinstall`, which is what used to run
`prisma generate`. Netlify therefore uses `netlify.toml`:

```toml
[build]
  command = "npx prisma generate && npm run build"
```

Verified the hard way: after `npm ci` with scripts ignored,
`node_modules/.prisma/client/` is empty and the build fails without that step.
CI does the same explicitly. Removing either file alone reintroduces the failure.

Related trap found while merging #203: rebuilding `package-lock.json` on macOS
silently drops the non-darwin `@next/safe-image-optimization-*` optional
packages, and only `npm ci` catches it (`npm install` does not). **Validate lock
changes with `rm -rf node_modules && npm ci`, never `npm install` alone.**

## Crypto stack runbook

| Order | PR | Depends on |
|---|---|---|
| 1 | #196 mask payment gateway secrets | — |
| 2 | #200 tax-info masking | #196 (`lib/secret-masking.ts`) |
| 3 | #192 fail-closed secrets | — |
| 4 | #193 retire legacy CBC | #192 |
| 5 | #198 GCM re-encryption sweep | #192 |
| 6 | #199 crypto canary probe | — |

Before merging #193/#198, run both dry runs with production credentials in the
environment; `npm run crypto:check` runs them together and prints one verdict,
and `--fail-on-unreadable` makes "cannot decrypt" fatal instead of a count:

```
ENCRYPTION_KEY=... DATABASE_URL=... npm run crypto:check
```

If it reports readable-but-legacy rows: merge, set
`ENCRYPTION_LEGACY_CBC_READS=1` for the window, run the re-encryption, confirm the
dry run is clean, remove the flag. If it reports **unreadable** rows, stop —
that is a wrong key or mixed-key history, and re-encrypting would destroy data
that is currently recoverable.

Rollback per merge is a revert commit; already-re-encrypted GCM rows stay
readable because the reader accepts both shapes.

## Standing policy

- **Scoped overrides, not parent upgrades**, when a parent pins a vulnerable
  child. Every override needs a stated removal trigger or it becomes furniture.
- **No bulk `npm audit fix`.** A dry run wanted 399 entries changed on this tree.
- **Majors are deliberate**: Dependabot groups minor/patch, leaves majors
  ungrouped, and `next` majors are ignored for routine updates (security updates
  are unaffected by `ignore`).
- **Couplings are documented where they live**, so the next editor sees them.

## Assumptions this pass disproved

| Assumption | Reality |
|---|---|
| "`npm install` re-resolves ~400 packages, so production differs from CI" | False — `npm install --dry-run` reports *up to date*. The churn came from `npm update` / `npm audit fix`. |
| "`xlsx` should be swapped for `exceljs`/`read-excel-file`" | Would mean rewriting 19 call sites across 9 files, including write paths a read-only library cannot serve. The official 0.20.3 build fixed it with zero code changes. |
| "`protobufjs` is a Hedera problem; make Hedera optional" | `onnxruntime-web` pulls the same `7.5.4`, and optional deps are still installed and audited. The override did the work instead. |
| "The `next` critical needs a framework migration" | 16.5.0, `isSemVerMajor: false`. |
| "Tests just need adding to CI" | The tests are not in the repository. |
