# Auto-deploy: how a merge reaches production

A push to `main` should start a Coolify deployment with no click. This file records the
wiring, the failure that broke it on 2026-12-07, and how to check it in one command.

## The path a merge takes

```
git merge → push to main
  → GitHub App "ontarget-erp-v5" (app_id 6104744, installation 190186547)
  → POST https://coolify.ontargetbrands.com/webhooks/source/github/events
  → Coolify verifies X-Hub-Signature-256 with the App's webhook secret
  → matches blooming-brands-inc/ontarget-erp-v5 + branch main
  → queues ApplicationDeploymentJob (visible in the Deployments tab)
```

This resource uses a **GitHub App source**, so there is no repository webhook to look for:
`gh api repos/<owner>/<repo>/hooks` only lists the Snyk hook, and that is expected. App
webhooks live on the App, not the repository.

## What broke

Coolify created the App while its own base URL was unset, so the manifest registered the
hook against the pre-domain address:

```
http://138.197.14.113:8000/webhooks/source/github/events
```

Every delivery failed — `status: "failed to connect to host"`, `status_code: 502` — and
because nothing arrived, Coolify logged nothing either. Every deployment in that window
(20:12, 20:42, 21:12) was a manual click, and the running image stayed on `c9a8af8`.

Two symptoms that mislead:

- `POST /webhooks/source/github/events` with a bogus signature returns
  `Invalid signature.`, so the endpoint looks healthy from a laptop even while GitHub
  cannot reach it.
- `audit_events` only records webhook *failures that reached Coolify*. Zero rows means
  zero deliveries, not zero problems.

## The fix

1. App hook URL repointed to the public origin:

   ```
   PATCH https://api.github.com/app/hook/config
   {"url":"https://coolify.ontargetbrands.com/webhooks/source/github/events",
    "content_type":"json","insecure_ssl":"0"}
   ```

   A redelivery then returned `status: "OK"`, `status_code: 200`.

2. `APP_URL=https://coolify.ontargetbrands.com` added to `/data/coolify/source/.env`
   (the file mounted at `/var/www/html/.env`), then `php artisan config:clear` and a
   `docker restart coolify`. Without it, Coolify falls back to the server IP and any
   re-created GitHub App registers the dead URL again.

## Checking it

Deliveries need an App JWT (signed with the App's private key), not a user token:

```bash
curl -sS -H "Authorization: Bearer $JWT" \
     -H 'Accept: application/vnd.github+json' \
     'https://api.github.com/app/hook/deliveries?per_page=5' \
  | grep -E '"status"|"status_code"|"event"'
```

Expected: `200` / `"OK"` for `push` events.

Coolify side, after a merge:

```bash
docker exec coolify-db psql -U coolify -d coolify -At -F ' | ' -c \
  "select to_char(created_at,'MM-DD HH24:MI'), status, left(commit,10)
   from application_deployment_queues order by created_at desc limit 5;"
```

A row created within seconds of the merge, with the merge commit, means the webhook did
its job. No row means the hook is down again — check the delivery status above first.

Webhook rejections that *do* arrive are recorded:

```bash
docker exec coolify-db psql -U coolify -d coolify -At -F ' | ' -c \
  "select to_char(created_at,'MM-DD HH24:MI'), event, action
   from audit_events where event like 'webhook.github%' order by created_at desc limit 5;"
```

`signature_failed` with `github_app_name: "Public GitHub"` is what an unsigned probe
produces; a real delivery failing this way means the App's secret and Coolify's stored
secret have diverged.
