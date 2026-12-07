import { db } from "@/lib/db";
import { getMimeTypeFromExtension } from "@/lib/file-utils";
import {
  createStorageAdapter,
  resolveLocalBase,
} from "@/lib/storage/adapters";
import type { StorageProviderType as PrismaStorageProvider } from "@prisma/client";

// ============================================================================
// HYBRID STORAGE SERVICE - Subscription-Based Architecture
// ============================================================================
// ESSENTIAL Plan: Uses global storage (Super Admin controls)
// GROWTH Plan: Can use custom storage + optional backup (charged add-on)
// ENTERPRISE Plan: Must use custom storage, no backup to global
// ============================================================================

export interface StorageConfig {
  provider: string;
  config: {
    // LOCAL
    path?: string;

    // AWS S3
    accessKeyId?: string;
    secretAccessKey?: string;
    bucket?: string;
    region?: string;

    // Google Drive
    apiKey?: string;
    clientId?: string;
    clientSecret?: string;
    folderId?: string;

    // OneDrive
    tenantId?: string;

    // DigitalOcean
    accessKey?: string;
    secretKey?: string;
    space?: string;
    endpoint?: string;
  };
}

export interface StorageDestination {
  primary: {
    provider: string;
    path: string;
    config: Record<string, unknown>;
  };
  backup?: {
    provider: string;
    path: string;
    config: Record<string, unknown>;
  };
}

/**
 * Get active global storage configuration from StorageProvider table
 */
async function getGlobalStorage(): Promise<{
  provider: string;
  config: Record<string, unknown>;
} | null> {
  const globalStorage = await db.storageProvider.findFirst({
    where: {
      scope: "GLOBAL",
      isActive: true,
      isConnected: true,
    },
  });

  if (!globalStorage) {
    // Fallback to default LOCAL storage
    return {
      provider: "LOCAL",
      config: { path: "../var/storage/cold" },
    };
  }

  return {
    provider: globalStorage.provider,
    config: JSON.parse(globalStorage.config || "{}"),
  };
}

/**
 * Get company-specific storage configuration from StorageProvider table
 */
async function getCompanySpecificStorage(companyId: string): Promise<{
  provider: string;
  config: Record<string, unknown>;
  enableGlobalBackup: boolean;
} | null> {
  const companyStorage = await db.storageProvider.findFirst({
    where: {
      companyId: companyId,
      isActive: true,
      isConnected: true,
    },
  });

  if (!companyStorage) {
    return null;
  }

  return {
    provider: companyStorage.provider,
    config: JSON.parse(companyStorage.config || "{}"),
    enableGlobalBackup: companyStorage.enableGlobalBackup,
  };
}

/**
 * Get storage configuration for a company based on subscription plan
 * ESSENTIAL: Uses global storage only
 * GROWTH: Can override + optional backup to global (if storageBackupEnabled)
 * ENTERPRISE: Must use custom storage, no backup
 */
export async function getCompanyStorage(
  companyId: string
): Promise<StorageDestination> {
  // Get company with subscription info
  const company = await db.company.findUnique({
    where: { id: companyId },
    select: {
      name: true,
      storageBackupEnabled: true,
      subscriberSubscriptions: {
        select: {
          plan: true,
          status: true,
        },
        where: {
          status: { in: ["TRIAL", "ACTIVE"] },
        },
        take: 1,
      },
    },
  });

  if (!company) {
    throw new Error("Company not found");
  }

  const subscription = company.subscriberSubscriptions[0];
  const plan = subscription?.plan || "ESSENTIAL";

  // Get global storage (Super Admin configured)
  const globalStorage = await getGlobalStorage();

  // Get company-specific storage if exists
  const companyStorage = await getCompanySpecificStorage(companyId);

  // ESSENTIAL PLAN: Must use global storage only
  if (plan === "ESSENTIAL") {
    if (!globalStorage) {
      throw new Error(
        "Global storage not configured. Contact system administrator."
      );
    }

    return {
      primary: {
        provider: globalStorage.provider,
        path: `${company.name}/HR-Docs`,
        config: globalStorage.config,
      },
    };
  }

  // GROWTH PLAN: Can use custom storage + optional backup
  if (plan === "GROWTH") {
    if (companyStorage) {
      // Company has custom storage configured
      const result: StorageDestination = {
        primary: {
          provider: companyStorage.provider,
          path: `HR-Docs`,
          config: companyStorage.config,
        },
      };

      // Add backup if enabled (charged feature)
      if (
        company.storageBackupEnabled &&
        companyStorage.enableGlobalBackup &&
        globalStorage
      ) {
        result.backup = {
          provider: globalStorage.provider,
          path: `${company.name}/HR-Docs`,
          config: globalStorage.config,
        };
      }

      return result;
    } else {
      // No custom storage, use global
      if (!globalStorage) {
        throw new Error(
          "Global storage not configured. Contact system administrator."
        );
      }

      return {
        primary: {
          provider: globalStorage.provider,
          path: `${company.name}/HR-Docs`,
          config: globalStorage.config,
        },
      };
    }
  }

  // ENTERPRISE PLAN: Must use custom storage, no backup
  if (plan === "ENTERPRISE") {
    if (!companyStorage) {
      throw new Error(
        "Enterprise plan requires custom storage configuration. Please configure storage in Settings."
      );
    }

    return {
      primary: {
        provider: companyStorage.provider,
        path: `HR-Docs`,
        config: companyStorage.config,
      },
      // No backup for Enterprise - they manage their own redundancy
    };
  }

  // Fallback to global storage
  if (!globalStorage) {
    throw new Error(
      "Global storage not configured. Contact system administrator."
    );
  }

  return {
    primary: {
      provider: globalStorage.provider,
      path: `${company.name}/HR-Docs`,
      config: globalStorage.config,
    },
  };
}

/**
 * Get super admin global storage configuration (NEW SYSTEM)
 * Reads from StorageProvider table with scope=GLOBAL
 */
export async function getSuperAdminStorage(): Promise<StorageConfig | null> {
  const globalStorage = await getGlobalStorage();

  if (!globalStorage) {
    return null;
  }

  return {
    provider: globalStorage.provider,
    config: globalStorage.config as StorageConfig["config"],
  };
}

/**
 * Update company storage backup preference
 * Controls whether Growth plan customers get backup to global storage
 */
export async function updateCompanyStorageBackup(
  companyId: string,
  enabled: boolean
): Promise<void> {
  await db.company.update({
    where: { id: companyId },
    data: { storageBackupEnabled: enabled },
  });
}

/**
 * Build file path for storage
 */
export function buildStoragePath(
  companyName: string,
  category: "HR-Docs" | "Invoices" | "Contracts" | "Other",
  fileName: string
): string {
  return `${companyName}/${category}/${fileName}`;
}

/**
 * Uploads one object to the configured provider and returns the path callers
 * should persist. LOCAL keeps an absolute path (existing rows already store
 * those); remote providers store the relative key.
 */
async function uploadToProvider(
  provider: string,
  config: Record<string, unknown>,
  key: string,
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  const adapter = createStorageAdapter(provider, config);
  await adapter.upload(key, buffer, mimeType);
  if (provider.toUpperCase() === "LOCAL") {
    const base = resolveLocalBase(
      typeof config.path === "string" ? config.path : ""
    );
    return `${base}/${key}`;
  }
  return key;
}

/**
 * Finds the active provider row for a provider name, used by download/delete
 * callers that only know the provider name stored on the file record.
 */
async function findProviderConfig(
  provider: string
): Promise<Record<string, unknown>> {
  const row = await db.storageProvider.findFirst({
    where: {
      provider: provider.toUpperCase() as PrismaStorageProvider,
      isActive: true,
    },
    orderBy: { updatedAt: "desc" },
  });
  if (!row) {
    throw new Error(`No active ${provider} storage provider is configured`);
  }
  return JSON.parse(row.config || "{}");
}

/**
 * Upload file to storage with subscription-based backup rules
 *
 * ESSENTIAL: Primary = Global storage (e.g., ../var/storage/cold/CompanyName/...)
 * GROWTH: Primary = Company storage, Backup = Global (if backup enabled)
 * ENTERPRISE: Primary = Company storage only, no backup
 */
export async function uploadDocument(
  companyId: string,
  category: "HR-Docs" | "Invoices" | "Contracts" | "Other",
  fileName: string,
  fileBuffer: Buffer,
  mimeType?: string
): Promise<{
  primaryPath: string;
  backupPath?: string;
  storageProvider: string;
  mimeType: string;
}> {
  // Detect mimeType if not provided
  const detectedMimeType = mimeType || getMimeTypeFromExtension(fileName);

  const storage = await getCompanyStorage(companyId);
  const company = await db.company.findUnique({
    where: { id: companyId },
    select: { name: true },
  });

  if (!company) {
    throw new Error("Company not found");
  }

  // Build paths
  const primaryPath = buildStoragePath(company.name, category, fileName);
  let backupPath: string | undefined;

  // Upload to primary storage
  const primaryFullPath = await uploadToProvider(
    storage.primary.provider,
    storage.primary.config,
    primaryPath,
    fileBuffer,
    detectedMimeType
  );

  // Upload to backup storage if configured (Growth plan with backup enabled)
  let backupFullPath: string | undefined;
  if (storage.backup) {
    backupPath = buildStoragePath(company.name, category, fileName);
    backupFullPath = await uploadToProvider(
      storage.backup.provider,
      storage.backup.config,
      backupPath,
      fileBuffer,
      detectedMimeType
    );
  }

  return {
    primaryPath: primaryFullPath,
    backupPath: backupFullPath,
    storageProvider: storage.primary.provider,
    mimeType: detectedMimeType,
  };
}

/**
 * Download file from storage
 */
export async function downloadDocument(
  filePath: string,
  provider: string
): Promise<Buffer> {
  if (provider.toUpperCase() === "LOCAL") {
    const { promises: fs } = await import("fs");
    // LOCAL paths are persisted as absolute paths; anything else falls through
    // to the configured ative directory below.
    if (filePath.startsWith("/")) return fs.readFile(filePath);
  }

  const config = await findProviderConfig(provider);
  const adapter = createStorageAdapter(provider, config);
  return adapter.download(filePath);
}

/**
 * Delete file from storage
 */
export async function deleteDocument(
  filePath: string,
  provider: string
): Promise<void> {
  if (provider.toUpperCase() === "LOCAL") {
    const { promises: fs } = await import("fs");
    await fs.unlink(filePath);
    return;
  }

  const config = await findProviderConfig(provider);
  const adapter = createStorageAdapter(provider, config);
  await adapter.remove(filePath);
}

/**
 * List files in company storage (for file explorer)
 */
export async function listCompanyFiles(
  companyId: string,
  category: "HR-Docs" | "Invoices" | "Contracts" | "Other" | "All" = "All"
): Promise<
  Array<{
    name: string;
    size: number;
    type: string;
    path: string;
    uploadedAt: Date;
    category: string;
  }>
> {
  const storage = await getCompanyStorage(companyId);
  const company = await db.company.findUnique({
    where: { id: companyId },
    select: { name: true },
  });

  if (!company) {
    return [];
  }

  const localBase =
    storage.primary.provider === "LOCAL"
      ? resolveLocalBase(
          typeof storage.primary.config.path === "string"
            ? storage.primary.config.path
            : ""
        )
      : null;

  const adapter = createStorageAdapter(
    storage.primary.provider,
    storage.primary.config
  );
  // LOCAL stores absolute paths, so list from the company's folder on disk;
  // remote providers use the relative prefix.
  const prefix =
    storage.primary.provider === "LOCAL" ? company.name : storage.primary.path;

  const files = await adapter.list(prefix);

  return files
    .filter((file) =>
      category === "All" ? true : file.name.startsWith(`${category}/`)
    )
    .map((file) => ({
      name: file.name,
      size: file.size,
      type: getMimeTypeFromExtension(file.name),
      path: localBase !== null ? `${localBase}/${file.name}` : file.name,
      uploadedAt: file.mtime,
      category: category === "All" ? "Other" : category,
    }));
}
