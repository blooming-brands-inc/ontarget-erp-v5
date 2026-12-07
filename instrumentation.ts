/**
 * Provision the deployment's super admin as soon as the server starts, so a
 * deployment with ADMIN_EMAIL/ADMIN_PASSWORD set is usable without visiting any
 * page first. Skipped during `next build`, where the database is not available.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  try {
    const { ensureEnvSuperAdmin } = await import("./lib/bootstrap-admin");
    const result = await ensureEnvSuperAdmin();
    if (result.status === "created" || result.status === "promoted") {
      console.log(`[setup] super admin ready from environment (${result.status})`);
    } else if (result.status === "failed") {
      console.error(`[setup] super admin bootstrap failed: ${result.error}`);
    }
  } catch (error) {
    console.error("[setup] super admin bootstrap failed:", error);
  }
}
