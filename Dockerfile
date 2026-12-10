# syntax=docker/dockerfile:1.4

# =============================================================================
# SECURITY NOTE: Only NEXT_PUBLIC_* variables should be build-time ARGs
# All secrets (DATABASE_URL, ENCRYPTION_KEY, NEXTAUTH_SECRET, etc.) 
# should be set as RUNTIME environment variables in Coolify, not build args
# =============================================================================

# 1. Update to Node 22 (Alpine version recommended for small size)
FROM node:22-alpine AS base

# Keep the npm CLI current. Deliberately on the 11.x line: npm 12 blocks
# dependency lifecycle scripts by default (Prisma's engine download, sharp's
# native build) and would break `npm ci` without an allowScripts migration.
RUN npm install -g npm@11

# Install dependencies only when needed
FROM base AS deps
# libc6-compat is needed for many Node native packages on Alpine
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies
COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* .npmrc* ./
# Copy prisma schema for prisma client generation during install
COPY prisma ./prisma

# --- FIX: Set memory limit to 6GB for the install step ---
ENV NODE_OPTIONS="--max-old-space-size=6144"

RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM base AS builder

# Only accept NEXT_PUBLIC_* ARGs that will be baked into the client bundle
# These are safe to expose in logs since they're public anyway
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_PROJECT_FINANCE_FEATURE

# Coolify metadata (safe to expose)
ARG SOURCE_COMMIT
ARG COOLIFY_URL
ARG COOLIFY_FQDN
ARG COOLIFY_BRANCH
ARG COOLIFY_RESOURCE_UUID
ARG COOLIFY_CONTAINER_NAME

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# --- FIX: Set memory limit to 6GB for the build step ---
ENV NODE_OPTIONS="--max-old-space-size=6144"

# Disable telemetry during the build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Make NEXT_PUBLIC_* variables available to Next.js build
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV NEXT_PUBLIC_PROJECT_FINANCE_FEATURE=${NEXT_PUBLIC_PROJECT_FINANCE_FEATURE}

# Generate and Build the application (Your custom command)
RUN npx prisma generate && npm run build && npm run build:workers && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# 2. Create the non-root user and group
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# No sudo. The container runs as `nextjs` and nothing in it escalates: the
# entrypoint applies migrations as that user, and the Prisma CLI below is
# installed and chowned before the USER switch. A passwordless sudoers entry for
# node/npx/npm/su would turn any code execution into root.

# Install Prisma CLI globally with correct ownership
RUN npm install -g prisma@6.19.0 && \
    chown -R nextjs:nodejs /usr/local/lib/node_modules && \
    chown -R nextjs:nodejs /usr/local/bin

# Copy public folder with correct permissions
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Copy prisma schema and generated client for runtime
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Copy package.json so `npm run seed:demo` works from inside the running
# container. Next's standalone output only traces server code, so bcryptjs (used
# by the seed script and bundled into the routes) and @next/env (the env loader
# the seed uses) are not always present in node_modules. Both are tiny and have
# no dependencies. Copy them explicitly below, after the standalone output, so a
# re-seed needs no files copied in by hand. See docs/deploy/coolify.md.
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# The entrypoint applies pending Prisma migrations before the app starts. It is
# copied while the stage is still root so the executable bit applies, then runs
# as the runtime user.
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Seed-script dependencies. `node prisma/seed-demo.mjs` imports bcryptjs and
# @next/env from the project's node_modules, but the standalone output above
# only contains what the server traces pulled in. Copy both packages so
# `npm run seed:demo` runs inside this container without extra files. They are
# small (about 170 KB) and have no dependencies of their own.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/bcryptjs ./node_modules/bcryptjs
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@next/env ./node_modules/@next/env

# `npm run build:workers` bundles the job worker into dist/. The compose `worker`
# service runs `node ./dist/lib/frontstore/v6-job-worker.js` from this same image,
# so without this copy it crash-looped with MODULE_NOT_FOUND.
COPY --from=builder --chown=nextjs:nodejs /app/dist ./dist

# 4. Switch to the non-root user
USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]

