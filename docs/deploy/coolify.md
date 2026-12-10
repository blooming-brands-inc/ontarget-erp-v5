# Deploy OnTarget ERP v5 on Coolify

A short, practical guide for a small business that wants its own copy of OnTarget ERP
on its own server. It uses one VPS, one Coolify install, one PostgreSQL database and this
repository.

For checking a deploy after it runs, see [`verify-deploy.md`](./verify-deploy.md).

---

## What you need

| Item | Minimum |
| --- | --- |
| VPS | 2 CPU cores, 2 GB RAM, 30 GB disk (the build needs the memory) |
| OS | Ubuntu 24.04 LTS (Debian-based, 64-bit) |
| Access | SSH as root, or a user with sudo |
| DNS | Two names you can edit: one for the app, one for Coolify |
| Repository | This repo, on GitHub |

Recommended VPS provider: [Nodes Unlimited](https://nodesunlimited.com).

The server must run **only** Coolify. The installer adds Docker and its own proxy on
ports 80 and 443, so an existing Nginx, Apache or Docker setup will collide with it.

---

## 1. Point DNS at the server

Create two `A` records that point to the VPS IP address:

| Name | Points to | Purpose |
| --- | --- | --- |
| `erp.example.com` | VPS IP | the application |
| `coolify.example.com` | VPS IP | the Coolify dashboard |

If the domain is behind Cloudflare, set both records to **DNS only** (grey cloud) for now.
Coolify must answer a certificate challenge on port 80. You can turn the proxy on after
HTTPS works.

---

## 2. Install Coolify

Log in to the server and run the official installer as root:

```bash
ssh root@<vps-ip>
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

The installer prints the dashboard URL when it finishes. If the firewall is on, allow
these inbound TCP ports:

```bash
ufw allow 22/tcp     # SSH — keep this open
ufw allow 80/tcp     # HTTP and certificate challenge
ufw allow 443/tcp    # HTTPS
ufw allow 8000/tcp   # Coolify dashboard (first login only)
ufw allow 6001/tcp   # Dashboard live updates
ufw allow 6002/tcp   # Web terminal
```

Open `http://<vps-ip>:8000` and create the admin account **immediately**. The first
visitor becomes the administrator.

Then add `https://coolify.example.com` as the dashboard domain in Coolify's settings and
turn HTTPS on. Once the dashboard loads over HTTPS, you can close ports 8000, 6001 and
6002.

---

## 3. Create the database

1. Open the project Coolify created (or make one: **Projects → + Add**).
2. **+ New → Database → PostgreSQL**.
3. Keep the generated name and password, choose PostgreSQL 16 or 17, and press **Deploy**.
4. Open the database and copy the **internal** connection URL. It looks like:

   ```
   postgresql://postgres:<password>@<database-uuid>:5432/postgres
   ```

This URL is reachable only from containers in the same Coolify project, which is what
you want. If the app and database end up in different projects, publish the database port
and use the server IP instead — with a long password.

---

## 4. Create the application

1. **+ New → Application**.
2. Choose **Private Repository (with GitHub App)** for a private repo, or **Public
   Repository** for the open-source copy. Authorize the GitHub App if Coolify asks.
3. Pick `blooming-brands-inc/ontarget-erp-v5` and branch `main`.
4. **Build Pack: `Dockerfile`.** This repo ships a multi-stage `Dockerfile` that builds
   Next.js in standalone mode and copies `public/`, `.next/static` and `dist/` into the
   runtime image.
5. **Ports Exposes: `3000`.**

Notes that save time:

- The app is **one container** (`node server.js`). `docker-compose.yml` in this repo is
  for a manual Compose host; a Dockerfile-pack resource in Coolify ignores it.
- Leave the build and start commands empty. The image already contains them.
- The container entrypoint applies pending Prisma migrations when `RUN_MIGRATIONS=true`.
  Keep that on for this single container.

---

## 5. Set the environment variables

Open **Environment Variables** and add the values from
[`.env.example`](../../.env.example). The ones a fresh install cannot run without:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the internal URL from step 3 |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `SESSION_SECRET` | `openssl rand -base64 32` |
| `NEXT_PUBLIC_APP_URL` | `https://erp.example.com` |
| `ADMIN_EMAIL` | your email — becomes the first super admin |
| `ADMIN_PASSWORD` | a password of 8+ characters |
| `RUN_MIGRATIONS` | `true` |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `WEBHOOK_PROCESSOR_SECRET` | `openssl rand -hex 32` |

`NEXT_PUBLIC_*` values are baked in at **build** time. If you change one, redeploy.

When `ADMIN_EMAIL` and `ADMIN_PASSWORD` are both set, the account is created on boot and
the `/setup` wizard is locked. If you skip them, keep `/setup` reachable only until you
have created your account.

---

## 6. Set the domain and HTTPS

1. **General → Domains**: add `https://erp.example.com` and save.
2. **Deploy** again so the proxy picks up the domain.
3. Coolify's proxy asks Let's Encrypt for a certificate. This needs DNS to point at the
   server and port 80 to be open.
4. After the certificate is issued, you may enable the Cloudflare proxy (orange cloud)
   and set SSL mode to **Full (strict)**.

---

## 7. Add the health check

**Application → Health Checks** — these fields match the `/api/health` endpoint:

| Field | Value |
| --- | --- |
| Enabled | on |
| Check type | `http` |
| Scheme | `http` |
| Host | `localhost` |
| Port | `3000` |
| Path | `/api/health` |
| Method | `GET` |
| Expected code | `200` |
| Interval | `30` |
| Timeout | `5` |
| Retries | `3` |
| Start period | `90` |

`/api/health` returns `200` when the app can reach PostgreSQL and `503` when it cannot.
The 90-second start period covers the migrations and the first cold start.

Health check changes apply on the **next** deploy.

---

## 8. First run

1. Open `https://erp.example.com`. If you set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, log in
   with them.
2. If you did not, open `/setup`, create the super admin, and configure the root company.
3. Check the deploy:

   ```bash
   curl -sS https://erp.example.com/api/health
   ```

   Expected: `{"status":"ok", ..., "checks":{"database":{"ok":true,...}}}`.

---

## 8a. Re-seed the public demo (optional)

The read-only demo tenant at `/demo` comes from a seed script. The runtime image
ships the script and the two packages it needs (`bcryptjs`, `@next/env`), so you
can reset the demo from inside the running container:

```bash
docker exec -it <app-container> npm run seed:demo
```

The demo needs its environment variables in the container. Without them it
stops with `Environment variable not found: DATABASE_URL`. The script is
idempotent: it deletes the demo tenant and the `@demo.ontargetbrands.com`
accounts, then builds them again.

---

## 9. Updates

Coolify deploys on every push to `main` once the GitHub App webhook is connected
(**Webhooks** tab). To deploy by hand, press **Deploy** in the resource.

Before you open a pull request, run the local checks:

```bash
npx tsc --noEmit
npx eslint app components lib
npm test
```

---

## If something fails

| Symptom | Check |
| --- | --- |
| Build stops with out-of-memory | Give the VPS 2+ GB RAM, or add swap |
| `/api/health` returns 503 | `DATABASE_URL`, and that the database container is running |
| Container restarts in a loop | **Logs** — a Prisma migration error (`P3009`, `P3018`) stops the boot |
| Certificate never issues | DNS must point at the server, port 80 open, Cloudflare proxy off |
| Page shows old content | Cloudflare cache, or the deploy did not run — compare the commit in `/api/health` |
| `Missing required environment variable ENCRYPTION_KEY` | Set `ENCRYPTION_KEY`; production refuses the dev placeholder |
