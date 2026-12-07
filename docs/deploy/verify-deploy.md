# Runbook — verify a Coolify deploy of OnTarget ERP v5

Run these after a **Deploy** in Coolify finishes, or after the push webhook fires.
Every command is copy-paste; every "expected" line is what a good deploy prints.

Target: `ontargetbrands.com` on DigitalOcean (`138.197.14.113`), Coolify **4.7.10**,
resource `xciey7yrswfa9g2jdxjcypqp`.

> **This resource is a `dockerfile` build pack, not a compose resource.** Coolify
> generates its own compose project from the Dockerfile (`com.docker.compose.project`
> = the uuid), so **`docker-compose.yml` in this repo is not what gets deployed**, and
> any `healthcheck:` written there is dead config for this resource. The probe has to be
> set in the Coolify UI — see section 4.
>
> It also runs a **single** container: `node server.js`. There is no worker container in
> production, so `docker-compose.yml`'s `worker` service is not running anywhere.

---

## 0. Variables

```bash
export APP_UUID=xciey7yrswfa9g2jdxjcypqp
export SITE=https://ontargetbrands.com
export HEAD_SHA=$(git rev-parse HEAD)          # run in the repo, on main
export SHORT_SHA=$(git rev-parse --short HEAD)
echo "expecting ${SHORT_SHA}"
```

SSH with the key that already exists:

```bash
ssh -i ~/.ssh/do-hashora root@138.197.14.113
```

---

## 1. Wait for the new container (a build takes ~5–8 minutes)

```bash
docker ps --filter "name=${APP_UUID}" --format '{{.Names}}\t{{.Status}}'
```

Expected — one line, the suffix is the deploy timestamp and changes every deploy:

```
xciey7yrswfa9g2jdxjcypqp-20261207T231500	Up 2 minutes (healthy)
```

Poll until the suffix changes:

```bash
for i in $(seq 1 40); do
  docker ps --filter "name=${APP_UUID}" --format '{{.Names}} {{.Status}}'
  sleep 15
done
```

**Fail:** two containers, or the suffix never changes → Coolify has not deployed; check
the resource's Deployments tab.

---

## 2. The running image matches the merge commit

```bash
WEB=$(docker ps --filter "name=${APP_UUID}" --format '{{.Names}}' | head -1)
echo "$WEB"
docker inspect "$WEB" --format '{{.Config.Image}}'
```

Expected — the tag is **the full commit SHA**, so no guessing:

```
xciey7yrswfa9g2jdxjcypqp:0e3d70e1b9a...  (full 40-char sha)
```

Compare directly:

```bash
RUNNING_SHA=$(docker inspect "$WEB" --format '{{.Config.Image}}' | cut -d: -f2)
[ "$RUNNING_SHA" = "$HEAD_SHA" ] && echo "match $SHORT_SHA" || echo "STALE: running ${RUNNING_SHA:0:7}, expected $SHORT_SHA"
```

Cross-check what the app reports about itself (needs the image from #307 onward):

```bash
curl -sS "${SITE}/api/health" | jq -r '.commit'
```

**Fail:** `STALE` → the deploy did not pick up the merge; redeploy from the Coolify UI.

---

## 3. Health endpoint: 200 and database reachable

From the server (no Cloudflare in the way):

```bash
docker exec "$WEB" wget -qO- http://127.0.0.1:3000/api/health
```

From your machine (through Cloudflare + the proxy):

```bash
curl -sS -H 'Cache-Control: no-cache' "${SITE}/api/health" | jq
curl -sS -o /dev/null -w '%{http_code}\n' -H 'Cache-Control: no-cache' "${SITE}/api/health"
```

Expected status `200` and body:

```json
{
  "status": "ok",
  "service": "ontarget-erp-v5",
  "commit": "<full sha>",
  "uptimeSeconds": 134,
  "checks": { "database": { "ok": true, "latencyMs": 3 } },
  "time": "2026-12-07T23:20:00.000Z"
}
```

`404` means the deployed image predates #307. `503` with `"status":"degraded"` means the
app cannot reach Postgres: check `DATABASE_URL` and that the database container is up.
Do not restart the app first — the database is the suspect.

---

## 4. Coolify UI: set the health check (this is the only probe that runs)

Application → **Health Checks** (same page as General). Values that match the probe the
app was built for:

| Field | Value |
|---|---|
| Enabled | **on** |
| Check type | `http` |
| Scheme | `http` |
| Host | `localhost` |
| Port | `3000` |
| Path | `/api/health` |
| Method | `GET` |
| Expected code | `200` |
| Expected response text | *(empty)* |
| Interval (seconds) | `30` |
| Timeout (seconds) | `5` |
| Retries | `3` |
| Start period (seconds) | `90` |

Left blank as shipped, the resource has health checks **disabled** with path `/`, port
empty, interval 5, timeout 5, retries 10, start period 5 — which is why the container
reports `health=none`.

**Order matters.** These fields are applied by the *next* deploy. If the image currently
running predates #307, it serves no `/api/health`, so enabling this before deploying would
mark the next probe unhealthy for the wrong reason. Deploy first, then enable.

`Start period 90` covers `prisma migrate deploy` plus the first cold compile; with the
default of 5 a slow boot gets marked unhealthy before migrations finish.

---

## 5. Docker health status: healthy

```bash
docker inspect "$WEB" --format '{{.State.Health.Status}}'
```

Expected: `healthy`.

- `none` — Coolify's health check is still disabled (section 4), or the deploy that would
  have applied it has not run yet. This is the current production state.
- `starting` — normal for the first 90 seconds after a deploy.
- `unhealthy` — the probe cannot get a 200 from `/api/health`; read section 3 first.

Probe history when it flaps:

```bash
docker inspect "$WEB" --format '{{json .State.Health.Log}}' | jq '.[-3:]'
```

---

## 6. Migrations were applied (or already current)

```bash
docker logs "$WEB" 2>&1 | grep '\[entrypoint\]'
```

Expected — one of these pairs, with no error between them:

```
[entrypoint] applying pending Prisma migrations
[entrypoint] migrations up to date
```

or, on a database that is already current:

```
[entrypoint] migrations up to date
```

Check the whole boot for a hidden failure:

```bash
docker logs --tail 80 "$WEB" 2>&1
```

**Fail:** `P3009` / `P3018` (failed migration) → the deploy stops before serving. Read the
migration named in the log; do not edit `_prisma_migrations` by hand.

---

## 7. The new homepage is what is served

```bash
curl -sS -H 'Cache-Control: no-cache' "${SITE}/" -o /tmp/home.html
```

Five assertions, all expected to print `ok`:

```bash
grep -q 'Run your whole company in one place' /tmp/home.html && echo ok || echo FAIL-h1
grep -q 'Multi-Company ERP: Payroll, Books, Storefront' /tmp/home.html && echo ok || echo FAIL-title
grep -q 'We got tired of buying one more tool' /tmp/home.html && echo ok || echo FAIL-story
grep -q '"@type":"FAQPage"' /tmp/home.html && echo ok || echo FAIL-faq-schema
grep -q '\$999' /tmp/home.html && echo ok || echo FAIL-price
```

Pricing must be 999 / 3,499 / 12,500 and read "10 companies" and "100 people" on
Enterprise — never "Unlimited":

```bash
grep -oE '\$(999|3,499|12,500)' /tmp/home.html | sort -u
grep -c 'Unlimited companies' /tmp/home.html   # expected: 0
```

**Fail:** old copy ("All-in-One Business Powerhouse", `$49.99`) → Cloudflare is serving a
cached page or Coolify is still on the previous image. Purge the cache in Cloudflare and
re-run section 2.

---

## 8. Setup stays locked

```bash
curl -sS "${SITE}/api/setup/check" | jq
```

Expected: `"setupLocked": true` (because `ADMIN_EMAIL` + `ADMIN_PASSWORD` are set in the
resource). If it reports `false`, the admin bootstrap variables are missing — the setup
page is exposed until they are restored.

---

## 9. One-shot script

```bash
#!/usr/bin/env bash
set -uo pipefail
APP_UUID=xciey7yrswfa9g2jdxjcypqp
SITE=https://ontargetbrands.com
SSH="ssh -i $HOME/.ssh/do-hashora root@138.197.14.113"

WEB=$($SSH "docker ps --filter name=${APP_UUID} --format '{{.Names}}' | head -1")
echo "container: ${WEB:-NOT FOUND}"
[ -z "$WEB" ] && { echo "FAIL: no container for ${APP_UUID}"; exit 1; }

$SSH "docker inspect '${WEB}' --format 'image={{.Config.Image}} created={{.Created}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}'; docker logs '${WEB}' 2>&1 | grep '\\[entrypoint\\]' | tail -2"

echo -n "public health: "
curl -sS -o /tmp/health.json -w '%{http_code}\n' -H 'Cache-Control: no-cache' "${SITE}/api/health"
jq -c '{status, commit, db: .checks.database}' /tmp/health.json 2>/dev/null || cat /tmp/health.json

curl -sS -H 'Cache-Control: no-cache' "${SITE}/" -o /tmp/home.html
for needle in 'Run your whole company in one place' 'We got tired of buying one more tool' '"@type":"FAQPage"' '\$999'; do
  grep -q "$needle" /tmp/home.html && echo "ok   $needle" || echo "FAIL $needle"
done
```

Expected summary, once the health check is enabled and deployed:

```
container: xciey7yrswfa9g2jdxjcypqp-20261207T231500
image=xciey7yrswfa9g2jdxjcypqp:<full sha> created=2026-12-07T23:14:52Z health=healthy
[entrypoint] migrations up to date
public health: 200
{"status":"ok","commit":"<full sha>","db":{"ok":true,"latencyMs":3}}
ok   Run your whole company in one place
ok   We got tired of buying one more tool
ok   "@type":"FAQPage"
ok   $999
```

---

## 10. If it fails

| Symptom | First check |
|---|---|
| Container restarting (`Restarting (1)`) | `docker logs --tail 60 "$WEB"` — `MODULE_NOT_FOUND` means `dist/` was not copied into the image |
| Health `unhealthy`, `/api/health` 404 | The running image predates #307; section 2 |
| Health `unhealthy`, `/api/health` 503 | Database reachable? `DATABASE_URL` correct? (section 3) |
| Health `starting` for > 5 min | Migrations blocked: section 6, look for `P3009` |
| Health `none` forever | Coolify health checks still disabled: section 4 |
| Page shows old copy or `$49.99` | Cloudflare cache, or stale image: sections 2 and 7 |
| Deploy never starts | The push webhook is not firing; press **Deploy** in Coolify |
