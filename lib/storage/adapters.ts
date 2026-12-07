import { promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { google } from "googleapis";
import { encrypt, decrypt } from "@/lib/encryption";

/**
 * Provider-agnostic cold storage. Every provider implements the same five
 * operations so callers never need to know where the bytes live.
 *
 * "key" is always a forward-slash relative path, e.g.
 *   "Acme Ltd/HR-Docs/contract.pdf"
 */
export interface StorageFile {
  name: string;
  size: number;
  mtime: Date;
}

export interface StorageAdapter {
  /** Throws with a human readable message when the provider is unreachable. */
  test(): Promise<string>;
  upload(key: string, buffer: Buffer, mimeType?: string): Promise<string>;
  download(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  list(prefix: string): Promise<StorageFile[]>;
  /**
   * Creates a directory path on providers that model folders (Drive) and
   * returns its provider-side id. Providers where folders are implicit (local
   * disk, object stores) leave this undefined.
   */
  ensureFolder?(path: string): Promise<string>;
  /** Quota reported by the provider, when the provider exposes one. */
  quota?(): Promise<{ limitBytes: number; usedBytes: number; account?: string }>;
}

export type StorageProviderType =
  | "LOCAL"
  | "AWS_S3"
  | "GOOGLE_DRIVE"
  | "ONEDRIVE"
  | "DIGITALOCEAN";

type Config = Record<string, unknown>;

const str = (config: Config, key: string): string =>
  typeof config[key] === "string" ? (config[key] as string).trim() : "";

// ---------------------------------------------------------------------------
// Secrets at rest
// ---------------------------------------------------------------------------

/**
 * Fields that must never be stored as plaintext in StorageProvider.config.
 */
const SECRET_FIELDS = [
  "secretAccessKey",
  "secretKey",
  "clientSecret",
  "refreshToken",
] as const;

/** Encrypts the secret fields of a provider config before it is persisted. */
export function encryptStorageSecrets(config: Config): Config {
  const next: Config = { ...config };
  for (const field of SECRET_FIELDS) {
    const value = next[field];
    if (typeof value === "string" && value.trim()) {
      // Leave values that are already encrypted untouched (re-saving a form).
      next[field] = isEncrypted(value) ? value : encrypt(value.trim());
    }
  }
  return next;
}

/**
 * Decrypts secret fields. Records written before encryption was added hold
 * plaintext, so anything that is not in iv:tag:cipher form is passed through.
 */
export function decryptStorageSecrets(config: Config): Config {
  const next: Config = { ...config };
  for (const field of SECRET_FIELDS) {
    const value = next[field];
    if (typeof value === "string" && value) {
      next[field] = isEncrypted(value) ? decrypt(value) : value;
    }
  }
  return next;
}

function isEncrypted(value: string): boolean {
  // lib/encryption produces "<iv base64>:<tag base64>:<cipher base64>".
  const parts = value.split(":");
  return (
    parts.length === 3 &&
    parts.every((p) => p.length > 0 && /^[A-Za-z0-9+/=]+$/.test(p))
  );
}

/** Masks secrets for API responses; never send stored keys to the browser. */
export function maskStorageSecrets(config: Config): Config {
  const next: Config = { ...config };
  for (const field of SECRET_FIELDS) {
    if (typeof next[field] === "string" && next[field]) {
      next[field] = "••••••••";
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// LOCAL
// ---------------------------------------------------------------------------

/** Absolute local directory for a configured LOCAL path. */
export function resolveLocalBase(configured: string): string {
  const value = configured.trim() || "../var/storage/cold";

  if (path.isAbsolute(value)) return value;

  // The only relative path this app ships with. Resolved from statically named
  // segments on purpose: Turbopack traces the whole project into the server
  // bundle when it sees path.resolve(process.cwd(), <dynamic>).
  if (value === "../var/storage/cold") {
    return path.join(process.cwd(), "..", "var", "storage", "cold");
  }

  throw new Error(
    `Local storage path "${value}" must be absolute (for example /var/storage/cold).`
  );
}

function localAdapter(config: Config): StorageAdapter {
  const base = resolveLocalBase(str(config, "path")).replace(/\/+$/, "");
  // Plain concatenation on purpose: Turbopack treats path.join(dynamicBase, key)
  // as a dynamic filesystem access and traces the entire project into the
  // server bundle. The root here is runtime configuration, not bundle content.
  const at = (key: string) => (key ? `${base}/${key}` : base);
  const dirName = (full: string) => full.slice(0, full.lastIndexOf("/")) || "/";

  return {
    async test() {
      await fs.mkdir(base, { recursive: true });
      await fs.access(base, fs.constants.W_OK);
      return `Directory ${base} is writable`;
    },
    async upload(key, buffer) {
      const target = at(key);
      await fs.mkdir(dirName(target), { recursive: true });
      await fs.writeFile(target, buffer);
      return key;
    },
    async download(key) {
      return fs.readFile(at(key));
    },
    async remove(key) {
      await fs.unlink(at(key));
    },
    async list(prefix) {
      const root = at(prefix);
      const files: StorageFile[] = [];
      const walk = async (dir: string) => {
        let entries;
        try {
          entries = await fs.readdir(dir, { withFileTypes: true });
        } catch {
          return; // directory does not exist yet
        }
        for (const entry of entries) {
          const full = `${dir}/${entry.name}`;
          if (entry.isDirectory()) {
            await walk(full);
          } else if (entry.isFile()) {
            const stats = await fs.stat(full);
            files.push({
              name: full.slice(base.length + 1),
              size: stats.size,
              mtime: stats.mtime,
            });
          }
        }
      };
      await walk(root);
      return files;
    },
  };
}

// ---------------------------------------------------------------------------
// AWS S3 + DigitalOcean Spaces (S3 compatible)
// ---------------------------------------------------------------------------

async function bodyToBuffer(body: unknown): Promise<Buffer> {
  const stream = body as {
    transformToByteArray?: () => Promise<Uint8Array>;
    [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
  };
  if (!stream) return Buffer.alloc(0);
  if (typeof stream.transformToByteArray === "function") {
    return Buffer.from(await stream.transformToByteArray());
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stream as AsyncIterable<Uint8Array>) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function s3Adapter(
  config: Config,
  options: { bucket: string; endpoint?: string; region: string }
): StorageAdapter {
  const client = new S3Client({
    region: options.region,
    ...(options.endpoint
      ? { endpoint: options.endpoint, forcePathStyle: false }
      : {}),
    credentials: {
      accessKeyId: str(config, "accessKeyId") || str(config, "accessKey"),
      secretAccessKey:
        str(config, "secretAccessKey") || str(config, "secretKey"),
    },
  });

  const bucket = options.bucket;

  return {
    async test() {
      try {
        await client.send(new HeadBucketCommand({ Bucket: bucket }));
        return `Bucket ${bucket} is reachable`;
      } catch (err) {
        const e = err as {
          name?: string;
          $metadata?: { httpStatusCode?: number };
        };
        const status = e.$metadata?.httpStatusCode;
        if (status === 404) {
          throw new Error(`Bucket "${bucket}" does not exist`);
        }
        if (status === 403) {
          throw new Error(
            `Access denied for bucket "${bucket}" - check the access key, secret and region`
          );
        }
        if (status === 301 || status === 400) {
          throw new Error(
            `Bucket "${bucket}" is not in the configured region - check the region / endpoint`
          );
        }
        throw new Error(
          `${e.name ?? "S3 request failed"}${status ? ` (HTTP ${status})` : ""}`
        );
      }
    },
    async upload(key, buffer, mimeType) {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: mimeType,
        })
      );
      return key;
    },
    async download(key) {
      const result = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: key })
      );
      return bodyToBuffer(result.Body);
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async list(prefix) {
      const out: StorageFile[] = [];
      let token: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefix ? `${prefix}/` : undefined,
            ContinuationToken: token,
          })
        );
        for (const item of page.Contents ?? []) {
          if (!item.Key) continue;
          out.push({
            name: item.Key,
            size: item.Size ?? 0,
            mtime: item.LastModified ?? new Date(),
          });
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return out;
    },
  };
}

// ---------------------------------------------------------------------------
// Google Drive (OAuth refresh token, drive.file scope)
// ---------------------------------------------------------------------------

function driveConfig(config: Config) {
  const clientId = str(config, "clientId");
  const clientSecret = str(config, "clientSecret");
  const refreshToken = str(config, "refreshToken");

  if (!clientId || !clientSecret) {
    throw new Error("Google Drive needs a Client ID and Client Secret");
  }
  return { clientId, clientSecret, refreshToken };
}

function driveClient(config: Config) {
  const { clientId, clientSecret, refreshToken } = driveConfig(config);
  if (!refreshToken) {
    throw new Error(
      'Google Drive is not authorized yet - save the credentials, then click "Connect Google Drive"'
    );
  }

  const auth = new google.auth.OAuth2(clientId, clientSecret);
  auth.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: "v3", auth });
}

/**
 * Validates the OAuth client id/secret without a user consent round trip by
 * deliberately presenting a bogus refresh token. Google answers
 * `invalid_grant` when the client itself is fine, and `invalid_client` when the
 * id/secret pair is wrong.
 */
async function testDriveClientCredentials(
  clientId: string,
  clientSecret: string
): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: "probe-invalid-refresh-token",
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string };

  if (data.error === "invalid_grant") {
    return "Client ID and Secret are valid - save, then click Connect Google Drive to authorize access";
  }
  if (data.error === "invalid_client") {
    throw new Error("Google rejected the Client ID / Client Secret pair");
  }
  if (!res.ok) {
    throw new Error(`Google returned ${res.status}: ${data.error ?? "unknown"}`);
  }
  return "Client credentials accepted";
}

function escapeQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

/** Storage keys are relative paths: "Acme/HR-Docs/contract.pdf". */
function splitStorageKey(key: string) {
  const clean = key.replace(/^\/+/, "");
  const slash = clean.lastIndexOf("/");
  return slash === -1
    ? { directory: "", name: clean }
    : { directory: clean.slice(0, slash), name: clean.slice(slash + 1) };
}

function formatDriveQuota(quota: {
  limit?: string | null;
  usage?: string | null;
} | null | undefined): string {
  const limit = Number(quota?.limit ?? 0);
  const used = Number(quota?.usage ?? 0);
  if (!Number.isFinite(limit) || limit <= 0) return "";
  const gb = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${gb(used)} of ${gb(limit)} used`;
}

/**
 * Drive has no real paths. Uploads used to be written flat into the configured
 * folder ID, so nothing the ERP created showed up as a folder tree in Drive.
 * The key's directory segments are now materialised as real folders under that
 * folder, which is what makes Employees/, Contractors/ and Projects/ visible.
 */
function googleDriveAdapter(config: Config): StorageAdapter {
  const rootFolderId = str(config, "folderId");
  // Lazily built so test() can validate credentials before authorization.
  let cached: ReturnType<typeof driveClient> | null = null;
  const client = () => (cached ??= driveClient(config));
  /** Directory path -> Drive folder id, so each segment is resolved once. */
  const folders = new Map<string, string>();

  const findChild = async (parent: string, name: string) => {
    const res = await client().files.list({
      q: `'${escapeQuery(parent)}' in parents and name = '${escapeQuery(
        name
      )}' and trashed = false`,
      fields: "files(id, name, size, modifiedTime, mimeType)",
      pageSize: 1,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    return res.data.files?.[0] ?? null;
  };

  const ensureFolder = async (directory: string): Promise<string> => {
    const clean = directory.replace(/^\/+|\/+$/g, "");
    if (!clean) return rootFolderId || "root";

    const known = folders.get(clean);
    if (known) return known;

    let current = rootFolderId || "root";
    let walked = "";
    for (const segment of clean.split("/").filter(Boolean)) {
      walked = walked ? `${walked}/${segment}` : segment;
      const memo = folders.get(walked);
      if (memo) {
        current = memo;
        continue;
      }

      const existing = await findChild(current, segment);
      if (existing?.id) {
        folders.set(walked, existing.id);
        current = existing.id;
        continue;
      }

      const created = await client().files.create({
        requestBody: {
          name: segment,
          mimeType: DRIVE_FOLDER_MIME,
          parents: [current],
        },
        fields: "id",
        supportsAllDrives: true,
      });
      if (!created.data.id) {
        throw new Error(
          `Google Drive did not return an id for the folder "${segment}"`
        );
      }
      folders.set(walked, created.data.id);
      current = created.data.id;
    }
    return current;
  };

  const locateFile = async (key: string) => {
    const { directory, name } = splitStorageKey(key);
    const parent = await ensureFolder(directory);
    const found = await findChild(parent, name);
    return found && found.mimeType !== DRIVE_FOLDER_MIME ? found : null;
  };

  return {
    async test() {
      const { clientId, clientSecret, refreshToken } = driveConfig(config);
      if (!refreshToken) {
        return testDriveClientCredentials(clientId, clientSecret);
      }
      const about = await client().about.get({
        fields: "user(emailAddress),storageQuota(limit,usage)",
      });
      const who = about.data.user?.emailAddress ?? "Google Drive";
      const quota = formatDriveQuota(about.data.storageQuota);
      return quota ? `Connected as ${who} (${quota})` : `Connected as ${who}`;
    },
    ensureFolder,
    async quota() {
      const about = await client().about.get({
        fields: "user(emailAddress),storageQuota(limit,usage)",
      });
      const limit = Number(about.data.storageQuota?.limit ?? 0);
      const used = Number(about.data.storageQuota?.usage ?? 0);
      if (!Number.isFinite(limit) || limit <= 0) {
        throw new Error(
          "Google Drive did not report a storage quota for this account"
        );
      }
      return {
        limitBytes: limit,
        usedBytes: Number.isFinite(used) ? used : 0,
        account: about.data.user?.emailAddress ?? undefined,
      };
    },
    async upload(key, buffer, mimeType) {
      const { directory, name } = splitStorageKey(key);
      const parent = await ensureFolder(directory);
      const existing = await findChild(parent, name);

      if (existing?.id) {
        await client().files.update({
          fileId: existing.id,
          media: mimeType
            ? { mimeType, body: toStream(buffer) }
            : { body: toStream(buffer) },
          supportsAllDrives: true,
        });
        return key;
      }

      await client().files.create({
        requestBody: { name, parents: [parent] },
        media: mimeType
          ? { mimeType, body: toStream(buffer) }
          : { body: toStream(buffer) },
        fields: "id",
        supportsAllDrives: true,
      });
      return key;
    },
    async download(key) {
      const file = await locateFile(key);
      if (!file?.id) throw new Error(`Google Drive file not found: ${key}`);
      const res = await client().files.get(
        { fileId: file.id, alt: "media", supportsAllDrives: true },
        { responseType: "arraybuffer" }
      );
      return Buffer.from(res.data as ArrayBuffer);
    },
    async remove(key) {
      const file = await locateFile(key);
      if (!file?.id) return;
      await client().files.delete({ fileId: file.id, supportsAllDrives: true });
    },
    async list(prefix) {
      const res = await client().files.list({
        q: `trashed = false${
          prefix ? ` and name contains '${escapeQuery(prefix)}'` : ""
        }`,
        fields: "files(id, name, size, modifiedTime)",
        pageSize: 1000,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      });
      return (res.data.files ?? [])
        .filter((f) => f.name)
        .map((f) => ({
          name: f.name as string,
          size: Number(f.size ?? 0),
          mtime: f.modifiedTime ? new Date(f.modifiedTime) : new Date(),
        }));
    },
  };
}

/** Minimal Readable so googleapis accepts a Buffer without node type juggling. */
function toStream(buffer: Buffer): NodeJS.ReadableStream {
  return Readable.from(buffer);
}

// ---------------------------------------------------------------------------
// OneDrive / SharePoint (Microsoft Graph, app-only credentials)
// ---------------------------------------------------------------------------

let graphToken: { token: string; expiresAt: number; cacheKey: string } | null =
  null;

async function getGraphToken(config: Config): Promise<string> {
  const tenantId = str(config, "tenantId");
  const clientId = str(config, "clientId");
  const clientSecret = str(config, "clientSecret");

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error(
      "OneDrive needs a Tenant ID, Client ID and Client Secret"
    );
  }

  const cacheKey = `${tenantId}:${clientId}`;
  if (graphToken && graphToken.cacheKey === cacheKey && graphToken.expiresAt > Date.now()) {
    return graphToken.token;
  }

  const res = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(
      tenantId
    )}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: "https://graph.microsoft.com/.default",
        grant_type: "client_credentials",
      }),
      signal: AbortSignal.timeout(15_000),
    }
  );

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      `Microsoft rejected the credentials: ${
        data.error_description || data.error || res.status
      }`
    );
  }

  graphToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000,
    cacheKey,
  };
  return graphToken.token;
}

function oneDriveAdapter(config: Config): StorageAdapter {
  // App-only tokens cannot use /me, so the drive owner must be named explicitly.
  const owner = str(config, "driveOwner");
  if (!owner) {
    throw new Error(
      "OneDrive needs the drive owner (UPN such as admin@contoso.com, or the user id)"
    );
  }

  const base = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(
    owner
  )}/drive`;

  const authFetch = async (url: string, init: RequestInit = {}) => {
    const token = await getGraphToken(config);
    return fetch(url, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(60_000),
    });
  };

  const itemUrl = (key: string) =>
    `${base}/root:/${key.split("/").map(encodeURIComponent).join("/")}`;

  return {
    async test() {
      const res = await authFetch(`${base}/root`);
      if (!res.ok) {
        throw new Error(
          `OneDrive responded ${res.status}: ${(await res.text()).slice(0, 200)}`
        );
      }
      const data = (await res.json()) as { name?: string };
      return `Connected to drive "${data.name ?? "root"}" for ${owner}`;
    },
    async upload(key, buffer, mimeType) {
      const res = await authFetch(`${itemUrl(key)}:/content`, {
        method: "PUT",
        headers: mimeType ? { "Content-Type": mimeType } : {},
        body: new Uint8Array(buffer),
      });
      if (!res.ok) {
        throw new Error(
          `OneDrive upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`
        );
      }
      return key;
    },
    async download(key) {
      const res = await authFetch(`${itemUrl(key)}:/content`);
      if (!res.ok) {
        throw new Error(`OneDrive download failed (${res.status})`);
      }
      return Buffer.from(await res.arrayBuffer());
    },
    async remove(key) {
      const res = await authFetch(itemUrl(key), { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        throw new Error(`OneDrive delete failed (${res.status})`);
      }
    },
    async list(prefix) {
      const url = prefix
        ? `${itemUrl(prefix)}:/children`
        : `${base}/root/children`;
      const res = await authFetch(`${url}?$select=name,size,lastModifiedDateTime`);
      if (!res.ok) {
        if (res.status === 404) return [];
        throw new Error(`OneDrive listing failed (${res.status})`);
      }
      const data = (await res.json()) as {
        value?: Array<{
          name?: string;
          size?: number;
          lastModifiedDateTime?: string;
          folder?: unknown;
        }>;
      };
      return (data.value ?? [])
        .filter((item) => item.name && !item.folder)
        .map((item) => ({
          name: prefix ? `${prefix}/${item.name}` : (item.name as string),
          size: item.size ?? 0,
          mtime: item.lastModifiedDateTime
            ? new Date(item.lastModifiedDateTime)
            : new Date(),
        }));
    },
  };
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createStorageAdapter(
  provider: string,
  rawConfig: Config
): StorageAdapter {
  // Secrets come back encrypted from the database; decrypt for every use.
  const config = decryptStorageSecrets(rawConfig);
  const type = provider.toUpperCase() as StorageProviderType;

  switch (type) {
    case "LOCAL":
      return localAdapter(config);

    case "AWS_S3": {
      const bucket = str(config, "bucket");
      if (!bucket) throw new Error("S3 needs a bucket name");
      return s3Adapter(config, {
        bucket,
        region: str(config, "region") || "us-east-1",
      });
    }

    case "DIGITALOCEAN": {
      const space = str(config, "space");
      if (!space) throw new Error("DigitalOcean Spaces needs a space name");
      const endpoint = str(config, "endpoint") || "nyc3.digitaloceanspaces.com";
      const host = endpoint.replace(/^https?:\/\//, "");
      const region = host.split(".")[0] || "nyc3";
      return s3Adapter(config, {
        bucket: space,
        endpoint: `https://${host}`,
        region,
      });
    }

    case "GOOGLE_DRIVE":
      // Constructed eagerly so missing refresh token errors surface early.
      return googleDriveAdapter(config);

    case "ONEDRIVE":
      return oneDriveAdapter(config);

    default:
      throw new Error(`Unsupported storage provider: ${provider}`);
  }
}
