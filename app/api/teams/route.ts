import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI } from "@/lib/validate-session";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/audit-log";

// GET /api/teams - List all teams for a company (with filtering)
// POST /api/teams - Create a new team
export async function GET(req: NextRequest) {
  try {
    const validation = await validateSessionForAPI(req);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get companyId from query params
    const { searchParams } = req.nextUrl;
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Check if user has access to this company
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: userId }, // Owner
          { members: { some: { userId } } }, // Member
          { staff: { some: { userId } } }, // Staff
        ],
      },
    });

    if (!company && user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "You don't have access to this company" },
        { status: 403 }
      );
    }

    // Get all teams for the company with member count and project count
    const teams = await db.team.findMany({
      where: { companyId },
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
        members: {
          take: 5, // Get first 5 members for preview
          include: {
            staff: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    image: true,
                  },
                },
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      teams: teams.map((team) => ({
        id: team.id,
        name: team.name,
        description: team.description,
        companyId: team.companyId,
        memberCount: team._count.members,
        projectCount: team._count.projects,
        members: team.members.map((m) => ({
          id: m.id,
          role: m.role,
          staffId: m.staffId,
          staff: {
            id: m.staff.id,
            user: m.staff.user,
          },
        })),
        createdAt: team.createdAt,
        updatedAt: team.updatedAt,
      })),
    });
  } catch (error) {
    console.error("Error fetching teams:", error);
    return NextResponse.json(
      { error: "Failed to fetch teams" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const validation = await validateSessionForAPI(req);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const { name, description, companyId, memberIds, managerIds, teamLeadIds } =
      body;

    if (!name || !companyId) {
      return NextResponse.json(
        { error: "Name and Company ID are required" },
        { status: 400 }
      );
    }

    // Check if user can create teams in this company
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: userId }, // Owner can create teams
          {
            members: {
              some: {
                userId,
                role: { in: ["ADMIN"] }, // Only ADMIN members can create teams
              },
            },
          },
        ],
      },
    });

    if (!company && user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "You don't have permission to create teams in this company" },
        { status: 403 }
      );
    }

    // Prevent duplicate team names within the same company
    const existingTeam = await db.team.findFirst({
      where: {
        companyId,
        name,
      },
    });

    if (existingTeam) {
      return NextResponse.json(
        {
          error:
            "A team with this name already exists for this company. Please choose a different name.",
        },
        { status: 400 }
      );
    }

    // Validate every referenced staff member before writing anything. The old
    // order created the team first and deleted it again on a bad id, so any
    // failure in between left a team behind that the caller never saw confirmed.
    const requestedStaffIds = [
      ...new Set<string>([
        ...(Array.isArray(memberIds) ? memberIds : []),
        ...(Array.isArray(managerIds) ? managerIds : []),
        ...(Array.isArray(teamLeadIds) ? teamLeadIds : []),
      ]),
    ];

    if (requestedStaffIds.length > 0) {
      const validStaff = await db.companyStaff.findMany({
        where: { id: { in: requestedStaffIds }, companyId },
        select: { id: true },
      });

      if (validStaff.length !== requestedStaffIds.length) {
        return NextResponse.json(
          { error: "Some staff members are invalid" },
          { status: 400 }
        );
      }
    }

    const managerIdSet = new Set<string>(
      Array.isArray(managerIds) ? managerIds : []
    );
    const teamLeadIdSet = new Set<string>(
      Array.isArray(teamLeadIds) ? teamLeadIds : []
    );

    // One row per person. A staff member can be picked as a member, a manager
    // and a team lead in the same dialog, and TeamMember is unique on
    // (teamId, staffId) — inserting one row per list raised a constraint error
    // after the team already existed, which is what surfaced as "Failed to
    // create team" for a team that appeared on refresh.
    const memberRows = requestedStaffIds.map((staffId) => ({
      staffId,
      role: managerIdSet.has(staffId)
        ? ("MANAGER" as const)
        : teamLeadIdSet.has(staffId)
          ? ("ADMIN" as const)
          : ("STAFF" as const),
    }));

    // Team and members are written together, so either the whole team exists or
    // none of it does and the response can never contradict the database.
    const team = await db.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          name,
          description,
          companyId,
        },
      });

      if (memberRows.length > 0) {
        await tx.teamMember.createMany({
          data: memberRows.map((row) => ({
            teamId: created.id,
            staffId: row.staffId,
            role: row.role,
          })),
        });
      }

      return created;
    });

    // Audit logging is best effort. createAuditLog rethrows, so a failure here
    // used to turn a team that had already been created into a 500 response.
    try {
      await createAuditLog({
        userId,
        companyId,
        action: "TEAM_CREATED",
        entityType: "Team",
        entityId: team.id,
        description: `Created team: ${name}`,
      });
    } catch (auditError) {
      console.error("Team created but audit log failed:", auditError);
    }

    // Fetch the created team with members
    const createdTeam = await db.team.findUnique({
      where: { id: team.id },
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
        members: {
          include: {
            staff: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    image: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      team: createdTeam,
      message: "Team created successfully",
    });
  } catch (error) {
    console.error("Error creating team:", error);
    return NextResponse.json(
      { error: "Failed to create team" },
      { status: 500 }
    );
  }
}
