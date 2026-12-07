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
/**
 * A company that authorizes its own Google Drive reuses the platform's OAuth
 * client, so its row stores only the refresh token. Fill the client id/secret
 * in from the global row; never duplicate the secret per tenant.
 */
function withSharedDriveCredentials(
  provider: string,
  config: Record<string, unknown>,
  globalConfig: Record<string, unknown>
): Record<string, unknown> {
  if (provider.toUpperCase() !== "GOOGLE_DRIVE") return config;

  return {
    ...config,
    clientId: config.clientId ?? globalConfig.clientId,
    clientSecret: config.clientSecret ?? globalConfig.clientSecret,
  };
}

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

  // A company that connected its own provider always uses it. An ERP customer
  // who authorized their own Google Drive expects their files in their Drive,
  // so the plan decides whether global storage ALSO keeps a copy — not whether
  // their own storage is used at all.
  if (companyStorage) {
    const result: StorageDestination = {
      primary: {
        provider: companyStorage.provider,
        path: "HR-Docs",
        config: withSharedDriveCredentials(
          companyStorage.provider,
          companyStorage.config,
          globalStorage?.config ?? {}
        ),
      },
    };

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
  }

  // No company storage: the company uses the platform drive. ENTERPRISE is the
  // one plan that must bring its own, so it cannot fall back.
  if (plan === "ENTERPRISE") {
    throw new Error(
      "Enterprise plan requires custom storage configuration. Please configure storage in Settings."
    );
  }

  // Global storage for every other plan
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
 * Mirrors the ERP folder tree onto providers that model real folders.
 *
 * Google Drive has no paths: until now the folder tree existed only as
 * FileFolder rows in MySQL, so a customer opening their Drive saw one flat
 * folder with no Employees/, Contractors/ or Projects/. Local disk and object
 * stores create directories implicitly, so they report `folders: false` and the
 * caller can stay quiet about it.
 */
export async function ensureStorageFolders(
  companyId: string,
  paths: string[]
): Promise<{ provider: string; synced: number; folders: boolean }> {
  const storage = await getCompanyStorage(companyId);
  const adapter = createStorageAdapter(
    storage.primary.provider,
    storage.primary.config
  );

  if (!adapter.ensureFolder) {
    return { provider: storage.primary.provider, synced: 0, folders: false };
  }

  let synced = 0;
  for (const path of paths) {
    await adapter.ensureFolder(path.replace(/^\/+/, ""));
    synced += 1;
  }

  return { provider: storage.primary.provider, synced, folders: true };
}

/**
 * Storage quota as reported by the provider. Google Drive reports the account's
 * own allowance (15 GB on a free account), which is what the files page should
 * show — the plan's storageGB is a billing allowance, not the disk size.
 */
export async function getStorageQuota(companyId: string): Promise<{
  provider: string;
  limitBytes: number;
  usedBytes: number;
  account?: string;
} | null> {
  try {
    const storage = await getCompanyStorage(companyId);
    const adapter = createStorageAdapter(
      storage.primary.provider,
      storage.primary.config
    );
    if (!adapter.quota) return null;

    const quota = await adapter.quota();
    return { provider: storage.primary.provider, ...quota };
  } catch (error) {
    console.warn(
      `[storage] quota lookup failed for ${companyId}:`,
      error instanceof Error ? error.message : error
    );
    return null;
  }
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
  provider: string,
  companyId?: string
): Promise<Record<string, unknown>> {
  const type = provider.toUpperCase() as PrismaStorageProvider;

  // A company that authorized its own drive holds the only refresh token that
  // can see its files, so its row wins over the global one.
  const companyRow = companyId
    ? await db.storageProvider.findFirst({
        where: { provider: type, companyId, isActive: true },
        orderBy: { updatedAt: "desc" },
      })
    : null;

  const row =
    companyRow ??
    (await db.storageProvider.findFirst({
      where: { provider: type, isActive: true },
      orderBy: { updatedAt: "desc" },
    }));

  if (!row) {
    throw new Error(`No active ${provider} storage provider is configured`);
  }

  const config = JSON.parse(row.config || "{}") as Record<string, unknown>;
  if (!row.companyId) return config;

  const globalRow = await db.storageProvider.findFirst({
    where: { provider: type, scope: "GLOBAL", isActive: true },
    orderBy: { updatedAt: "desc" },
  });

  return withSharedDriveCredentials(
    row.provider,
    config,
    globalRow
      ? (JSON.parse(globalRow.config || "{}") as Record<string, unknown>)
      : {}
  );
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
  provider: string,
  companyId?: string
): Promise<Buffer> {
  if (provider.toUpperCase() === "LOCAL") {
    const { promises: fs } = await import("fs");
    // LOCAL paths are persisted as absolute paths; anything else falls through
    // to the configured ative directory below.
    if (filePath.startsWith("/")) return fs.readFile(filePath);
  }

  const config = await findProviderConfig(provider, companyId);
  const adapter = createStorageAdapter(provider, config);
  return adapter.download(filePath);
}

/**
 * Delete file from storage
 */
export async function deleteDocument(
  filePath: string,
  provider: string,
  companyId?: string
): Promise<void> {
  if (provider.toUpperCase() === "LOCAL") {
    const { promises: fs } = await import("fs");
    await fs.unlink(filePath);
    return;
  }

  const config = await findProviderConfig(provider, companyId);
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
