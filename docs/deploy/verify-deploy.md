# Runbook — verify a Coolify deploy of OnTarget ERP v5

Run these after a **Deploy** in Coolify finishes, or after the push webhook fires.
Every command is copy-paste; every "expected" line is what a good deploy prints.

Target: `ontargetbrands.com` on DigitalOcean (`138.197.14.113`, Coolify compose resource
`xciey7yrswfa9g2jdxjcypqp`).

---

## 0. Variables

```bash
export APP_UUID=xciey7yrswfa9g2jdxjcypqp
export HOST=138.197.14.113
export SITE=https://ontargetbrands.com
export MERGE_SHA=$(git rev-parse --short HEAD)   # run in the repo, on main
echo "expecting $MERGE_SHA"
```

SSH with the key that already exists:

```bash
ssh -i ~/.ssh/do-hashora root@138.197.14.113
```

---

## 1. Wait for the new containers (a build takes ~5–8 minutes)

```bash
docker ps --filter "name=${APP_UUID}" --format '{{.Names}}\t{{.Status}}'
```

Expected — two lines, both `Up`, web first:

```
web-xciey7yrswfa9g2jdxjcypqp-20261207T231500	Up 2 minutes (health: starting)
worker-xciey7yrswfa9g2jdxjcypqp-20261207T231500	Up 2 minutes
```

The timestamp suffix changes on every deploy. If the suffix is older than your merge,
Coolify has not deployed yet: check the resource's Deployments tab.

Poll until the suffix changes:

```bash
for i in $(seq 1 40); do
  docker ps --filter "name=web-${APP_UUID}" --format '{{.Names}} {{.Status}}'
  sleep 15
done
```

---

## 2. The running image matches the merge commit

```bash
WEB=$(docker ps --filter "name=web-${APP_UUID}" --format '{{.Names}}' | head -1)
echo "$WEB"
docker inspect "$WEB" --format '{{.Config.Image}}'
docker inspect "$WEB" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'
```

Compose builds a local tag, so `Config.Image` is normally `ontarget-erp-v5:latest` and the
label may be empty. The authoritative check is the commit the app reports itself:

```bash
curl -sS "${SITE}/api/health" | jq -r '.commit'
```

Expected: your merge SHA (or its long form), e.g. `a369578`.

If `.commit` is `null`, the platform injected no commit variable — fall back to the image
creation time being *after* the merge:

```bash
docker inspect "$WEB" --format '{{.Created}}'
```

**Fail:** commit does not match → the deploy is stale, redeploy from the Coolify UI.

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
  "commit": "<merge sha>",
  "uptimeSeconds": 134,
  "checks": { "database": { "ok": true, "latencyMs": 3 } },
  "time": "2026-12-07T23:20:00.000Z"
}
```

**503 with `"status":"degraded"`** means the app cannot reach Postgres: check
`DATABASE_URL` in the resource's environment and that the database container is up.
Do not restart the app first — the database is the suspect.

---

## 4. Docker health status: healthy

```bash
docker inspect "$WEB" --format '{{.State.Health.Status}}'
```

Expected: `healthy`.

`starting` is normal for the first ~90 seconds (`start_period` covers
`prisma migrate deploy` plus the first cold compile). `unhealthy` after that means the
probe cannot get a 200 from `/api/health` — read section 3 before touching anything.

Probe history, if it is flapping:

```bash
docker inspect "$WEB" --format '{{json .State.Health.Log}}' | jq '.[-3:]'
```

The worker deliberately has **no** port probe (it serves no HTTP); it is healthy when
`Up`:

```bash
docker ps --filter "name=worker-${APP_UUID}" --format '{{.Names}} {{.Status}}'
```

---

## 5. Migrations were applied (or already current)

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

## 6. The new homepage is what is served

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

## 7. Setup stays locked

```bash
curl -sS "${SITE}/api/setup/check" | jq
```

Expected: `"setupLocked": true` (because `ADMIN_EMAIL` + `ADMIN_PASSWORD` are set in the
resource). If it reports `false`, the admin bootstrap variables are missing — the setup
page is exposed until they are restored.

---

## 8. One-shot script

```bash
#!/usr/bin/env bash
set -uo pipefail
APP_UUID=xciey7yrswfa9g2jdxjcypqp
SITE=https://ontargetbrands.com
TO=()
while IFS= read -r line; do TO+=("$line"); done < <(
  ssh -i ~/.ssh/do-hashora root@138.197.14.113 \
    "docker ps --filter name=web-${APP_UUID} --format '{{.Names}}' | head -1"
)
WEB=${TO[0]:-}
echo "web container: ${WEB:-NOT FOUND}"
[ -z "$WEB" ] && { echo "FAIL: no web container for ${APP_UUID}"; exit 1; }

ssh -i ~/.ssh/do-hashora root@138.197.14.113 \
  "docker inspect '${WEB}' --format 'image={{.Config.Image}} created={{.Created}} health={{.State.Health.Status}}'; docker logs '${WEB}' 2>&1 | grep '\\[entrypoint\\]' | tail -2"

echo -n "public health: "
curl -sS -o /tmp/health.json -w '%{http_code}\n' -H 'Cache-Control: no-cache' "${SITE}/api/health"
jq -c '{status, commit, db: .checks.database}' /tmp/health.json 2>/dev/null || cat /tmp/health.json

curl -sS -H 'Cache-Control: no-cache' "${SITE}/" -o /tmp/home.html
for needle in 'Run your whole company in one place' 'We got tired of buying one more tool' '"@type":"FAQPage"' '\$999'; do
  grep -q "$needle" /tmp/home.html && echo "ok   $needle" || echo "FAIL $needle"
done
```

Expected summary:

```
web container: web-xciey7yrswfa9g2jdxjcypqp-20261207T231500
image=ontarget-erp-v5:latest created=2026-12-07T23:14:52Z health=healthy
[entrypoint] migrations up to date
public health: 200
{"status":"ok","commit":"a369578","db":{"ok":true,"latencyMs":3}}
ok   Run your whole company in one place
ok   We got tired of buying one more tool
ok   "@type":"FAQPage"
ok   $999
```

---

## 9. If it fails

| Symptom | First check |
|---|---|
| Container restarting (`Restarting (1)`) | `docker logs --tail 60 "$WEB"` — `MODULE_NOT_FOUND` means `dist/` was not copied into the image |
| Health `unhealthy`, `/api/health` 503 | Database reachable? `DATABASE_URL` correct? (section 3) |
| Health `starting` for > 5 min | Migrations blocked: section 5, look for `P3009` |
| Page shows old copy or `$49.99` | Cloudflare cache, or stale image: sections 2 and 6 |
| Deploy never starts | The push webhook is not firing; press **Deploy** in Coolify |
