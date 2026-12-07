import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI } from "@/lib/validate-session";
import { db } from "@/lib/db";
import { PLAN_LIMITS } from "@/lib/plan-limits";
import { getStorageQuota } from "@/lib/storage-service";

// GET - Fetch company storage configuration
export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const user = validation.user;

    if (!["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Access Denied: Only admins can view storage settings" },
        { status: 403 }
      );
    }

    // Get user's company
    let company;
    if (user.role === "SUPER_ADMIN") {
      company = await db.company.findFirst({
        where: { ownerId: user.id },
        select: {
          id: true,
          name: true,
          storageProvider: true,
          storageConfig: true,
          storageConfiguredAt: true,
          storageConfiguredBy: true,
        },
      });
    } else {
      company = await db.company.findFirst({
        where: {
          OR: [
            { ownerId: user.id },
            {
              members: {
                some: {
                  userId: user.id,
                  role: "ADMIN",
                },
              },
            },
          ],
        },
        select: {
          id: true,
          name: true,
          storageProvider: true,
          storageConfig: true,
          storageConfiguredAt: true,
          storageConfiguredBy: true,
        },
      });
    }

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    // Get super admin global storage for reference
    const rootCompany = await db.company.findFirst({
      where: { isRoot: true },
      select: {
        storageProvider: true,
      },
    });

    // The plan allowance (billing) and the provider's own capacity (Google
    // Drive reports 15 GB on a free account) are different numbers. The files
    // page needs both: the bar shows the provider's capacity when it has one.
    const owner = await db.company.findUnique({
      where: { id: company.id },
      select: { owner: { select: { plan: true } } },
    });
    const plan = owner?.owner.plan ?? "ESSENTIAL";
    const planLimits =
      PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS] ?? PLAN_LIMITS.ESSENTIAL;

    return NextResponse.json({
      company: {
        id: company.id,
        name: company.name,
        storageProvider: company.storageProvider || "INHERIT",
        storageConfig: company.storageConfig,
        storageConfiguredAt: company.storageConfiguredAt,
      },
      storageLimit: Number.isFinite(planLimits.storageGB)
        ? planLimits.storageGB
        : null,
      driveQuota: await getStorageQuota(company.id),
      globalStorage: {
        provider: rootCompany?.storageProvider || "LOCAL",
        isConfigured: !!rootCompany?.storageProvider,
      },
    });
  } catch (error) {
    console.error("Error fetching company storage:", error);
    return NextResponse.json(
      { error: "Failed to fetch storage configuration" },
      { status: 500 }
    );
  }
}

// POST - Update company storage configuration
export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const user = validation.user;

    if (!["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Access Denied: Only admins can update storage settings" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { companyId, storageProvider, storageConfig } = body;

    if (!companyId || !storageProvider) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify user has access to this company
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: user.id },
          {
            members: {
              some: {
                userId: user.id,
                role: "ADMIN",
              },
            },
          },
        ],
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found or access denied" },
        { status: 404 }
      );
    }

    // Update storage configuration
    await db.company.update({
      where: { id: companyId },
      data: {
        storageProvider,
        storageConfig: storageConfig || null,
        storageConfiguredAt: new Date(),
        storageConfiguredBy: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Storage configuration updated successfully",
    });
  } catch (error) {
    console.error("Error updating company storage:", error);
    return NextResponse.json(
      { error: "Failed to update storage configuration" },
      { status: 500 }
    );
  }
}
