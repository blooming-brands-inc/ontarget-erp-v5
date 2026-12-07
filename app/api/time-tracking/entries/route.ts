import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";

// GET - Fetch time entries
export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");
    const staffId = searchParams.get("staffId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Check user's access
    const staff = await db.companyStaff.findFirst({
      where: {
        userId: user.id,
        companyId,
      },
      include: {
        user: {
          select: {
            role: true,
          },
        },
      },
    });

    if (!staff) {
      // Company owners (and super admins) can read their company's timesheet
      // without a CompanyStaff row: /api/time-tracking/status already treats
      // them as clock-in capable, so refusing here left owners staring at an
      // empty Timesheet page.
      const ownedCompany =
        user.role === "SUPER_ADMIN"
          ? await db.company.findUnique({
              where: { id: companyId },
              select: { id: true },
            })
          : await db.company.findFirst({
              where: { id: companyId, ownerId: user.id },
              select: { id: true },
            });

      if (!ownedCompany) {
        return NextResponse.json(
          { error: "You don't have access to this company" },
          { status: 403 }
        );
      }
    }

    // Build query
    const where: {
      companyId: string;
      staffId?: string;
      clockIn?: {
        gte?: Date;
        lte?: Date;
      };
    } = { companyId };

    // Members only see their own entries; admins, managers and owners see all.
    if (staff && !["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(staff.user.role)) {
      where.staffId = staff.id;
    } else if (staffId) {
      // Admin/manager can filter by specific staff
      where.staffId = staffId;
    }

    // Date filters. Dates arrive as YYYY-MM-DD, so an inclusive end date has to
    // cover that whole day instead of stopping at its midnight.
    if (startDate || endDate) {
      where.clockIn = {};
      if (startDate) where.clockIn.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          end.setUTCHours(23, 59, 59, 999);
        }
        where.clockIn.lte = end;
      }
    }

    // Fetch entries
    const entries = await db.timeEntry.findMany({
      where,
      include: {
        staff: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        clockIn: "desc",
      },
    });

    // Get current active entry
    const activeEntry = entries.find(
      (e) => e.status === "CLOCKED_IN" || e.status === "ON_BREAK"
    );

    return NextResponse.json({
      success: true,
      entries,
      activeEntry: activeEntry || null,
    });
  } catch (error) {
    console.error("Get entries error:", error);
    return NextResponse.json(
      { error: "Failed to fetch time entries" },
      { status: 500 }
    );
  }
}
