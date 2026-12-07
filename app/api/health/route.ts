import { NextResponse } from "next/server";

import { db } from "@/lib/db";

/**
 * Liveness and readiness in one endpoint, for Coolify, Docker and uptime probes.
 *
 * "Process is up" is not the same as "app can serve": the worker crash-loop and
 * the `MODULE_NOT_FOUND` deploy both looked healthy to a container check. This
 * route answers with the one dependency the app cannot work without — the
 * database — and returns 503 when it is unreachable, so a probe can tell the
 * difference between "no traffic" and "cannot take traffic".
 *
 * Nothing here is sensitive: no environment values, no connection details, no
 * counts. The commit is whatever the platform injects, so a probe response also
 * answers "which build is this?".
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DB_TIMEOUT_MS = 3000;

async function checkDatabase(): Promise<{ ok: boolean; latencyMs: number }> {
  const started = Date.now();

  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error(`database check exceeded ${DB_TIMEOUT_MS}ms`)),
          DB_TIMEOUT_MS
        )
      ),
    ]);

    return { ok: true, latencyMs: Date.now() - started };
  } catch (error) {
    // The message only; Prisma errors can echo the datasource, and a health
    // endpoint is public.
    console.error(
      "[health] database check failed:",
      error instanceof Error ? error.message : "unknown error"
    );
    return { ok: false, latencyMs: Date.now() - started };
  }
}

export async function GET() {
  const database = await checkDatabase();

  const body = {
    status: database.ok ? "ok" : "degraded",
    service: "ontarget-erp-v5",
    commit:
      process.env.SOURCE_COMMIT ??
      process.env.GIT_COMMIT_SHA ??
      process.env.COOLIFY_COMMIT ??
      null,
    uptimeSeconds: Math.round(process.uptime()),
    checks: { database },
    time: new Date().toISOString(),
  };

  return NextResponse.json(body, {
    status: database.ok ? 200 : 503,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex",
    },
  });
}