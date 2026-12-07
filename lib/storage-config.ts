import { db } from "@/lib/db";
import { isAbsolute, join } from "path";
import { access, constants, mkdir } from "fs/promises";

/**
 * Check if cold storage is configured and return config
 * Handles Docker environment by converting relative paths to absolute /var/storage/cold
 */
export async function getStorageConfig(): Promise<{
  configured: boolean;
  provider: string;
  basePath: string;
} | null> {
  const globalStorage = await db.storageProvider.findFirst({
    where: {
      scope: "GLOBAL",
      isActive: true,
      isConnected: true,
    },
  });

  if (!globalStorage) {
    return null;
  }

  const config = JSON.parse(globalStorage.config || "{}");

  // Use absolute path /var/storage/cold in production (Docker), or relative path for dev
  let basePath = config.path?.trim() || "../var/storage/cold";
  if (globalStorage.provider === "LOCAL") {
    if (isAbsolute(basePath)) {
      // Absolute paths (the Docker deployment uses /var/storage/cold) are used
      // exactly as configured.
    } else {
      // A relative path has to become an absolute one before it can be read or
      // written. The candidates below are built from statically named segments
      // on purpose: Turbopack traces the entire project (public folder included)
      // into the server bundle when it sees resolve(process.cwd(), <dynamic>).
      const candidates = [
        join(process.cwd(), "..", "var", "storage", "cold"), // ../var/storage/cold
        join(process.cwd(), "var", "storage", "cold"), // var/storage/cold in repo
      ];

      let chosen: string | null = null;
      for (const candidate of candidates) {
        try {
          await access(candidate, constants.W_OK);
          chosen = candidate;
          break;
        } catch {
          // candidate not available, try the next one
        }
      }

      if (chosen) {
        basePath = chosen;
        console.log(`[getStorageConfig] Using candidate path: ${chosen}`);
      } else {
        // Fallback to the Docker absolute path
        console.warn(
          `[getStorageConfig] Neither candidate path exists/writable (${candidates.join(
            ", "
          )}). Falling back to /var/storage/cold`
        );
        basePath = "/var/storage/cold";
      }
    }
  } else {
    basePath = "";
  }

  // app/uploads/[...path] can only serve files from public/uploads, so a LOCAL
  // provider pointing somewhere else (e.g. the Docker path /var/storage/cold on
  // a dev machine) would write files that no /uploads/... URL can reach, or
  // fail outright. Verify the directory is usable and fall back to the served
  // directory when it is not.
  if (globalStorage.provider === "LOCAL" && basePath) {
    try {
      await mkdir(basePath, { recursive: true });
      await access(basePath, constants.W_OK);
    } catch (error) {
      const servedPath = join(process.cwd(), "public", "uploads");
      console.warn(
        `[getStorageConfig] ${basePath} is not writable (${
          error instanceof Error ? error.message : error
        }); using ${servedPath}`
      );
      basePath = servedPath;
    }
  }

  return {
    configured: true,
    provider: globalStorage.provider,
    basePath,
  };
}
