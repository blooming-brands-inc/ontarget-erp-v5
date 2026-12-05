# OnTarget ERP v5 — security posture

Status: 2026-12-05. Maintained alongside the PRs it describes; update it when
they merge or when a blocked item clears.

## In flight

| PR | Change | Closes | Deploy risk |
|---|---|---|---|
| #202 | `cross-spawn` 7.0.6→7.1.2, `ws` 7.5.10→7.5.14, `ws` 8.x→8.23.1 via `ethers` override | 1 critical + 1 high | Low |
| #203 | `next` 16.0.10 → **16.5.0** | 1 critical (DoS, all routes) + nested `sharp` 0.34.5 | Medium — framework-wide |
| #204 | `xlsx` registry 0.18.5 → official SheetJS **0.20.3** tarball | 1 high with no npm fix, ever | Medium — 19 call sites, unexercised files |
| #205 | `ignore-scripts=true`, `npm audit signatures` in CI, `.nvmrc`/`engines`, `netlify.toml` | supply-chain | **Highest** — changes how the deploy builds |
| #206 | `dependabot.yml`: weekly, grouped, capped | alert rot | None (repo config) |
| #207 | CodeQL (security-extended) + gitleaks with pinned, checksum-verified binary | no SAST, licence-gated secret gap | None |
| #208 | Overrides `protobufjs` 7.6.6, `shell-quote` 1.12.0, `fast-xml-parser` 5.12.1; `sharp` 0.35.6 | 3 critical + libvips high | Medium — runtime paths |

Individually verified: #208 takes criticals from 5 to 2; the remaining two are
`cross-spawn` (#202) and `next` (#203). **No PR has been verified against a
merged tree**, so the acceptance check after merging is a fresh
`npm audit --omit=dev && npm audit` on `main`, not this table.

## Decisions needed

1. **Crypto stack merge window** — see the runbook below. Needs production MySQL
   and `ENCRYPTION_KEY`; I cannot run the re-encryption sweep from here.
2. **`tests/` and `scripts/` are in `.gitignore`.** `npm test` on `main` finds
   **zero test files** — the suite exists only on local machines, so CI can never
   gate behaviour, and the crypto suites that were written and verified for
   #198/#199 do not exist in the repository. Un-ignoring them is a policy call
   (they may hold fixtures or local-only credentials), so it is not done
   unasked. Until then, "run the tests in CI" is not an available option.
3. **Nine stale Dependabot PRs are untouched.** Closing someone else's open PRs
   needs a decision; #206 makes future batches reviewable either way.
4. **Post-deploy spot checks** that only a human with a session can do:
   - upload one real `.xlsx` through each of the four import dialogs (#204)
   - send one email through the SES path (#208 — `fast-xml-parser`)
   - read one Hedera record if that feature is live (#208 — `protobufjs`)
   - upload one image to each of the three image routes (#208/#203 — `sharp`)

## Blocked, with cause

| Item | Why it cannot proceed here |
|---|---|
| Retire the `ethers` → `ws` override | `ethers@6.17.0` (latest) still pins `ws@8.21.0`, inside the advisory range. Keep the override; remove it when ethers ships a fixed pin. |
| Enumerate push-protection bypass actors | `GET /repos/{owner}/{repo}/secret-scanning/push-protection-bypasses` returns 404 without GHAS scopes. |
| `secret_scanning_non_provider_patterns`, `secret_scanning_validity_checks` | Licence-gated. The API accepts the PATCH and the setting stays `disabled`. #207's gitleaks covers the first gap; validity checking has no free substitute. |
| Real `crypto:reencrypt-gcm` / `crypto:migrate-cbc` dry runs | Require production MySQL and `ENCRYPTION_KEY`. No reachable database from this workstation. |
| `ENCRYPTION_CANARY` | Can only be generated where the production key lives. `/api/health/crypto` reports `503 unconfigured` until it is set (PR #199). |

## The non-obvious coupling in #205

`ignore-scripts=true` stops the `postinstall` hook, and Netlify's install step
was relying on that hook to run `prisma generate`. Without a replacement the
build fails. Verified: after `npm ci` with scripts ignored,
`node_modules/.prisma/client/` is empty. Hence `netlify.toml` now exists with
`command = "npx prisma generate && npm run build"`, and the two files carry
comments pointing at each other. Removing either alone reintroduces the
failure.

## Crypto stack runbook

The five crypto PRs are ordered so each stands on the last:

| Order | PR | Depends on |
|---|---|---|
| 1 | #196 mask payment gateway secrets | — |
| 2 | #200 tax-info masking | #196 (`lib/secret-masking.ts`) |
| 3 | #192 fail-closed secrets | — |
| 4 | #193 retire legacy CBC | #192 |
| 5 | #198 GCM re-encryption sweep | #192 |
| 6 | #199 crypto canary probe | — (branch `feat/crypto-canary`) |

Before merging #193/#198, run the dry runs with production credentials in the
environment and read the verdict — `npm run crypto:check` runs both and prints
one result; `--fail-on-unreadable` makes "cannot decrypt" fatal rather than a
count:

```
ENCRYPTION_KEY=... DATABASE_URL=... npm run crypto:check
```

If the dry run reports readable-but-legacy rows, the sequence is: merge, set
`ENCRYPTION_LEGACY_CBC_READS=1` for the window, run the re-encryption, confirm
the dry run is clean, then remove the flag. If it reports unreadable rows,
**stop** — that is either a wrong key or mixed-key history, and re-encrypting
would destroy data that is currently recoverable.

Rollback for any single merge is a revert commit; already-re-encrypted GCM rows
stay readable because the reader accepts both shapes.

## Standing policy recorded by these PRs

- **Scoped overrides, not parent upgrades**, when a parent pins a vulnerable
  child (`ethers`→`ws`, `protobufjs`, `shell-quote`, `fast-xml-parser`). Each
  override needs a stated removal trigger, or it becomes permanent furniture.
- **No `npm audit fix` in bulk.** A dry run on this tree wanted 399 entries
  changed (react 19.2→19.3, react-native 0.83→0.88, metro, `@azure/msal-node`
  3.8→7.2), which is an unreviewable diff on a live ERP.
- **Majors are deliberate.** Dependabot groups minor/patch and leaves majors
  ungrouped; `next` majors are ignored for routine updates (security updates are
  unaffected by `ignore`).
- **Overrides and `ignore-scripts` are documented where they live**, so the
  coupling is visible to whoever edits next.

## Assumptions this work corrected

| Assumption | Reality |
|---|---|
| "Every `npm install` re-resolves ~400 packages" | False. `npm install --dry-run` on a clean tree reports *up to date*; the churn came from `npm update` and `npm audit fix` specifically. The lockfile is respected. |
| "`xlsx` can be swapped for `exceljs`/`read-excel-file`" | Not without rewriting 19 call sites across 9 files, including write paths a read-only library cannot serve. The official 0.20.3 build fixed it with zero code changes. |
| "`protobufjs` is a Hedera problem; make Hedera optional" | `onnxruntime-web` pulls the same deduped `7.5.4`. Optional installs are still installed and still audited, so that move would have changed nothing. |
| "The `next` critical needs a framework migration" | The fix is 16.5.0, `isSemVerMajor: false`. |
| "Tests just need adding to CI" | The tests are not in the repository at all. |
