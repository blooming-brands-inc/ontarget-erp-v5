import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extname, join } from "path";
import { promises as fs } from "fs";
import { createAuditLog } from "@/lib/audit-log";
import { validateSessionForAPI } from "@/lib/validate-session";
import { getSuperAdminStorage } from "@/lib/storage-service";
import { createStorageAdapter } from "@/lib/storage/adapters";

/**
 * Logo storage always follows the active provider through the storage adapter.
 * Writing straight to a filesystem path broke every non-LOCAL provider: with
 * Google Drive/S3 active there is no local base path, so files landed in a
 * stray ./logos folder and /uploads/logos/… answered 404.
 */
async function getLogoStorage() {
  const storage = await getSuperAdminStorage();
  if (!storage) return null;

  return {
    provider: storage.provider,
    adapter: createStorageAdapter(
      storage.provider,
      storage.config as Record<string, unknown>
    ),
  };
}

/**
 * Convert file buffer to base64 data URL
 */
function bufferToDataURL(buffer: Buffer, mimeType: string): string {
  const base64 = buffer.toString("base64");
  return `data:${mimeType};base64,${base64}`;
}

// POST - Upload multiple logos
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string }> }
) {
  try {
    const { companyId: id } = await params;
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    // Get user role and check ownership
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        ownedCompanies: {
          where: { id },
          select: { id: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check authorization: SUPER_ADMIN can upload to any company, ADMIN can upload to their own companies
    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const ownsCompany = user.ownedCompanies.length > 0;

    if (!isSuperAdmin && !ownsCompany) {
      return NextResponse.json(
        {
          error:
            "Unauthorized. You can only upload logos to companies you own.",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const files = formData.getAll("logos") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    // Validate all files
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `${file.name} is not an image file` },
          { status: 400 }
        );
      }

      if (file.size > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: `${file.name} exceeds 2MB limit` },
          { status: 400 }
        );
      }
    }

    // Storage is the active provider (LOCAL, S3, Spaces, Drive, OneDrive)
    const storageConfig = await getLogoStorage();
    console.log("[POST Logos] Storage provider:", storageConfig?.provider);
    console.log("[POST Logos] Company ID:", id);
    console.log("[POST Logos] Files to upload:", files.length);

    const uploadedLogos = [];
    let usedFallback = false;

    // Process each file
    for (const file of files) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      console.log(
        `[POST Logos] Processing file: ${file.name}, size: ${buffer.length} bytes`
      );

      let logoUrl: string;
      let filename: string;

      if (storageConfig) {
        console.log(
          `[POST Logos] Using ${storageConfig.provider} via storage adapter`
        );
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const extension = extname(file.name);
        filename = `logo-${uniqueSuffix}${extension}`;
        const key = `logos/${id}/${filename}`;

        try {
          await storageConfig.adapter.upload(key, buffer);
          console.log(`[POST Logos] Uploaded ${key}`);
          logoUrl = `/uploads/logos/${id}/${filename}`;
        } catch (uploadError) {
          console.error(
            `[POST Logos] Upload of ${key} failed:`,
            uploadError
          );
          console.warn(
            "[POST Logos] Falling back to DB base64 storage for this file"
          );
          const dataUrl = bufferToDataURL(buffer, file.type);
          logoUrl = dataUrl;
          filename = `${file.name.replace(
            /\.[^/.]+$/,
            ""
          )}-${uniqueSuffix}${extname(file.name)}`;
          usedFallback = true;
        }
      } else {
        // No storage configured → convert to base64
        console.log(`[POST Logos] No storage configured, converting to base64`);
        logoUrl = bufferToDataURL(buffer, file.type);
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        filename = `${file.name.replace(
          /\.[^/.]+$/,
          ""
        )}-${uniqueSuffix}${extname(file.name)}`;
        console.log(
          `[POST Logos] Base64 URL length: ${logoUrl.length}, filename: ${filename}`
        );
      }

      uploadedLogos.push({ url: logoUrl, filename });
    }

    console.log(`[POST Logos] Total logos processed: ${uploadedLogos.length}`);

    // Persist any logo that had to be inlined as base64 (no storage, or a
    // failed write) so an upload never silently disappears. Logos written to
    // disk are already served from /uploads and need no DB row.
    const inlineLogos = uploadedLogos.filter((logo) =>
      logo.url.startsWith("data:")
    );

    if (!storageConfig || inlineLogos.length > 0) {
      console.log(`[POST Logos] Saving to DB uploadedLogos field`);
      const company = await db.company.findUnique({
        where: { id },
        select: { uploadedLogos: true },
      });

      console.log(`[POST Logos] Existing logos in DB:`, company?.uploadedLogos);

      const existingLogos =
        (company?.uploadedLogos as Array<{ url: string; filename: string }>) ||
        [];
      const toPersist = storageConfig ? inlineLogos : uploadedLogos;
      const updatedLogos = [
        ...existingLogos.filter(
          (existing) => !toPersist.some((logo) => logo.url === existing.url)
        ),
        ...toPersist,
      ];

      console.log(
        `[POST Logos] Updating DB with ${updatedLogos.length} total logos`
      );

      await db.company.update({
        where: { id },
        data: { uploadedLogos: updatedLogos },
      });

      console.log(`[POST Logos] DB updated successfully`);
    } else {
      console.log(
        `[POST Logos] Storage configured, logos saved to filesystem, skipping DB update`
      );
    }

    // Create audit log
    await createAuditLog({
      userId,
      action: "UPDATE",
      entityType: "COMPANY",
      entityId: id,
      metadata: {
        field: "logos",
        action: "upload_multiple",
        count: uploadedLogos.length,
        storageType: storageConfig
          ? `${storageConfig.provider}${
              usedFallback ? "_PARTIAL_FALLBACK" : ""
            }`
          : "DB_BASE64_FALLBACK",
      },
    });

    return NextResponse.json({
      success: true,
      logos: uploadedLogos,
      message: `${uploadedLogos.length} logo(s) uploaded successfully`,
    });
  } catch (error) {
    console.error("Multiple logo upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload logos" },
      { status: 500 }
    );
  }
}

// DELETE - Remove a logo from the provider, local legacy copy, and the company's library
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string }> }
) {
  try {
    const { companyId: id } = await params;
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const user = await db.user.findUnique({
      where: { id: validation.user.id },
      select: {
        role: true,
        ownedCompanies: { where: { id }, select: { id: true } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isSuperAdmin = user.role === "SUPER_ADMIN";
    if (!isSuperAdmin && user.ownedCompanies.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized. You can only delete logos for companies you own." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      url?: unknown;
    } | null;
    const url = typeof body?.url === "string" ? body.url.trim() : "";

    if (!url) {
      return NextResponse.json(
        { error: "A logo url is required" },
        { status: 400 }
      );
    }

    const company = await db.company.findUnique({
      where: { id },
      select: {
        uploadedLogos: true,
        logo: true,
        logoLight: true,
        logoDark: true,
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const warnings: string[] = [];
    const prefix = `/uploads/logos/${id}/`;

    // Only a URL that points at this company's own prefix names a real object;
    // anything else (base64 data URL included) lives in the database only.
    if (url.startsWith(prefix)) {
      const filename = url.slice(prefix.length);

      if (filename && !filename.includes("/") && !filename.includes("..")) {
        const key = `logos/${id}/${filename}`;
        const storage = await getLogoStorage();

        if (storage) {
          try {
            await storage.adapter.remove(key);
            console.log(`[DELETE Logos] Removed ${key} from ${storage.provider}`);
          } catch (error) {
            // Already gone on the provider is not a failure worth blocking on.
            console.warn(`[DELETE Logos] Provider delete failed for ${key}:`, error);
            warnings.push(
              `Storage delete skipped: ${
                error instanceof Error ? error.message : String(error)
              }`
            );
          }
        }

        // Legacy copies written to public/uploads before adapters were wired in
        try {
          await fs.unlink(join(process.cwd(), "public", "uploads", "logos", id, filename));
          console.log(`[DELETE Logos] Removed legacy file ${filename}`);
        } catch {
          // No legacy copy is the normal case
        }
      }
    }

    const existing = Array.isArray(company.uploadedLogos)
      ? (company.uploadedLogos as Array<{ url: string; filename: string }>)
      : [];
    const remaining = existing.filter((logo) => logo?.url !== url);

    const data: {
      uploadedLogos: Array<{ url: string; filename: string }>;
      logo?: null;
      logoLight?: null;
      logoDark?: null;
    } = { uploadedLogos: remaining };

    // Unassign the logo wherever it was applied, so a deleted file can never
    // keep rendering as a broken image.
    if (company.logo === url) data.logo = null;
    if (company.logoLight === url) data.logoLight = null;
    if (company.logoDark === url) data.logoDark = null;

    await db.company.update({ where: { id }, data });

    await createAuditLog({
      userId: validation.user.id,
      action: "UPDATE",
      entityType: "COMPANY",
      entityId: id,
      metadata: { field: "logos", action: "delete", url: url.slice(0, 120) },
    });

    return NextResponse.json({
      success: true,
      remaining: remaining.length,
      unassigned: {
        logo: data.logo === null,
        logoLight: data.logoLight === null,
        logoDark: data.logoDark === null,
      },
      warnings: warnings.length ? warnings : undefined,
    });
  } catch (error) {
    console.error("DELETE logo error:", error);
    return NextResponse.json(
      {
        error: "Failed to delete logo",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

// GET - List all uploaded logos for a company
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string }> }
) {
  try {
    const { companyId: id } = await params;
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    // Get user role and check ownership
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        ownedCompanies: {
          where: { id },
          select: { id: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check authorization: SUPER_ADMIN can view any company logos, ADMIN can view their own company logos
    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const ownsCompany = user.ownedCompanies.length > 0;

    if (!isSuperAdmin && !ownsCompany) {
      return NextResponse.json(
        {
          error: "Unauthorized. You can only view logos for companies you own.",
        },
        { status: 403 }
      );
    }

    const storageConfig = await getLogoStorage();
    let logos: { url: string; filename: string }[] = [];

    console.log("[GET Logos] Storage provider:", storageConfig?.provider);
    console.log("[GET Logos] Company ID:", id);

    if (storageConfig) {
      try {
        const files = await storageConfig.adapter.list(`logos/${id}`);
        logos = files.map((file) => {
          const filename = file.name.split("/").pop() ?? file.name;
          return { url: `/uploads/logos/${id}/${filename}`, filename };
        });
        console.log(`[GET Logos] Provider returned ${logos.length} logos`);
      } catch (error) {
        console.log("[GET Logos] Provider listing failed:", error);
        logos = [];
      }
      // Merge DB-stored logos (base64 inlined when storage was unavailable)
      // with whatever is on disk, so an upload never vanishes from the library.
      const companyFallback = await db.company.findUnique({
        where: { id },
        select: {
          uploadedLogos: true,
          logo: true,
          logoLight: true,
          logoDark: true,
        },
      });

      if (Array.isArray(companyFallback?.uploadedLogos)) {
        for (const stored of companyFallback.uploadedLogos as Array<{
          url: string;
          filename: string;
        }>) {
          if (!logos.some((existing) => existing.url === stored.url)) {
            logos.push(stored);
          }
        }
      }

      // Include assigned logo fields in the response as well so theme previews are deletable
      const addLogoIfMissing = (url?: string | null, label?: string) => {
        if (!url) return;
        if (!logos.some((l) => l.url === url)) {
          logos.push({
            url,
            filename: label || (url.split("/").pop() ?? "logo"),
          });
        }
      };
      addLogoIfMissing(companyFallback?.logo, "logo");
      addLogoIfMissing(companyFallback?.logoLight, "logoLight");
      addLogoIfMissing(companyFallback?.logoDark, "logoDark");
    } else {
      // No storage → read from uploadedLogos JSON field
      console.log("[GET Logos] No storage configured, reading from DB");
      const company = await db.company.findUnique({
        where: { id },
        select: { uploadedLogos: true },
      });

      console.log(
        "[GET Logos] Company uploadedLogos field:",
        company?.uploadedLogos
      );

      if (company?.uploadedLogos) {
        logos = company.uploadedLogos as Array<{
          url: string;
          filename: string;
        }>;
      } else {
        logos = [];
      }
      // Also include assigned theme logos if present
      const addLogoIfMissing = (url?: string | null, label?: string) => {
        if (!url) return;
        if (!logos.some((l) => l.url === url)) {
          logos.push({
            url,
            filename: label || (url.split("/").pop() ?? "logo"),
          });
        }
      };
      const companyFallback = await db.company.findUnique({
        where: { id },
        select: { logo: true, logoLight: true, logoDark: true },
      });
      addLogoIfMissing(companyFallback?.logo, "logo");
      addLogoIfMissing(companyFallback?.logoLight, "logoLight");
      addLogoIfMissing(companyFallback?.logoDark, "logoDark");
    }

    return NextResponse.json({ success: true, logos });
  } catch (error) {
    console.error("GET logos failed:", error);
    return NextResponse.json(
      { error: "Failed to list logos" },
      { status: 500 }
    );
  }
}
