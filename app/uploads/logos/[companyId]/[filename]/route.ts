import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { db } from "@/lib/db";
import { getSuperAdminStorage } from "@/lib/storage-service";
import { createStorageAdapter } from "@/lib/storage/adapters";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function imageResponse(buffer: Buffer, filename: string) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        CONTENT_TYPES[path.extname(filename).toLowerCase()] ||
        "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

/**
 * GET - Serve logo files from cold storage or database base64
 * Route: /uploads/logos/[companyId]/[filename]
 *
 * Handles both:
 * 1. Files stored in cold storage (after storage configuration)
 * 2. Base64 data URLs stored in database (before storage configuration)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string; filename: string }> }
) {
  try {
    const { companyId, filename } = await params;

    // First, check if this is a request for a base64 logo stored in DB
    // (before cold storage was configured)
    const company = await db.company.findUnique({
      where: { id: companyId },
      select: {
        logo: true,
        logoLight: true,
        logoDark: true,
        uploadedLogos: true,
      },
    });

    if (company) {
      // Check if any of the logo fields contain a base64 data URL that matches this filename
      const checkBase64Logo = (logoUrl: string | null) => {
        if (!logoUrl || !logoUrl.startsWith("data:image/")) return null;
        // Base64 logos don't have real filenames, so we check if this is the assigned logo
        return logoUrl;
      };

      let base64Logo = checkBase64Logo(company.logo);
      if (!base64Logo) base64Logo = checkBase64Logo(company.logoLight);
      if (!base64Logo) base64Logo = checkBase64Logo(company.logoDark);

      // Also check uploadedLogos JSON field for base64 entries
      if (!base64Logo && company.uploadedLogos) {
        const uploadedLogos = company.uploadedLogos as Array<{
          url: string;
          filename: string;
        }>;
        const matchingLogo = uploadedLogos.find(
          (logo) =>
            logo.filename === filename && logo.url.startsWith("data:image/")
        );
        if (matchingLogo) {
          base64Logo = matchingLogo.url;
        }
      }

      if (base64Logo) {
        // Extract base64 data and mime type
        const matches = base64Logo.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          const mimeType = matches[1];
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, "base64");

          console.log(
            `[Logo Serve] Serving base64 logo for company ${companyId}, size: ${buffer.length} bytes`
          );

          return new NextResponse(buffer, {
            status: 200,
            headers: {
              "Content-Type": mimeType,
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
      }
    }

    // Read through the active storage provider (LOCAL, S3, Spaces, Drive, OneDrive)
    const storage = await getSuperAdminStorage();
    const key = `logos/${companyId}/${filename}`;

    if (storage) {
      try {
        const adapter = createStorageAdapter(
          storage.provider,
          storage.config as Record<string, unknown>
        );
        const buffer = await adapter.download(key);
        console.log(
          `[Logo Serve] Served ${key} from ${storage.provider}, ${buffer.length} bytes`
        );
        return imageResponse(buffer, filename);
      } catch (error) {
        console.log(
          `[Logo Serve] ${storage.provider} lookup failed for ${key}:`,
          error instanceof Error ? error.message : error
        );
      }
    }

    // Legacy: logos written to public/uploads before the adapter was wired in
    const legacyPath = path.join(
      process.cwd(),
      "public",
      "uploads",
      "logos",
      companyId,
      filename
    );

    try {
      const buffer = await fs.readFile(legacyPath);
      console.log(
        `[Logo Serve] Served legacy file ${companyId}/${filename}, ${buffer.length} bytes`
      );
      return imageResponse(buffer, filename);
    } catch {
      console.error(`[Logo Serve] Not found: ${key} (and no legacy copy)`);
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
  } catch (error) {
    console.error("Logo serving error:", error);
    return NextResponse.json(
      { error: "Failed to serve logo" },
      { status: 500 }
    );
  }
}
