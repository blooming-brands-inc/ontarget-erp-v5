#!/bin/sh
#
# Container entrypoint for both the web and worker services, which share one
# image. Nothing in the Dockerfile touches the database, so a fresh Postgres
# would come up with zero tables and every query would fail. Applying the
# migrations here means a deploy provisions its own database.
#
# Opt-in via RUN_MIGRATIONS=true (set on the web service only) because both
# services start from this image at the same moment and `prisma migrate deploy`
# takes a lock; letting the worker run it too just produces contention. The
# command is idempotent, so a restart or a rollback re-runs it as a no-op.
#
set -e

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "[entrypoint] applying pending Prisma migrations"
  # The runner image installs the Prisma CLI globally and ships prisma/ with the
  # migrations directory, so this needs no network access beyond the database.
  prisma migrate deploy
  echo "[entrypoint] migrations up to date"
fi

exec "$@"
