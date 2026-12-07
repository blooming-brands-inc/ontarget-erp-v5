import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI } from "@/lib/validate-session";
import { db } from "@/lib/db";
import { ensureStorageFolders } from "@/lib/storage-service";

/** Companies whose provider-side tree has already been repaired this process. */
const storageSynced = new Set<string>();

export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Verify user
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check access to company
    let hasAccess = false;
    let isAdmin = false;
    let staffRecord = null;

    if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
      const company = await db.company.findFirst({
        where: {
          id: companyId,
          OR: [
            { ownerId: user.id },
            {
              subscriberSubscriptions: {
                some: {
                  rootCompany: {
                    ownerId: user.id,
                  },
                  status: {
                    in: ["ACTIVE", "TRIAL"],
                  },
                },
              },
            },
          ],
        },
      });
      hasAccess = !!company;
      isAdmin = true;
    } else {
      // Check if user is staff/manager/contractor in this company
      staffRecord = await db.companyStaff.findFirst({
        where: {
          userId: user.id,
          companyId,
        },
      });
      hasAccess = !!staffRecord;
    }

    if (!hasAccess) {
      return NextResponse.json(
        { error: "Access denied to this company" },
        { status: 403 }
      );
    }

    // Get folder tree based on user role
    let folders;

    if (isAdmin) {
      // Admin sees everything
      folders = await db.fileFolder.findMany({
        where: { companyId },
        include: {
          files: {
            select: {
              id: true,
              fileName: true,
              fileSize: true,
              mimeType: true,
              createdAt: true,
            },
          },
        },
        orderBy: {
          path: "asc",
        },
      });
    } else {
      // Staff sees Shared, their own folder, and project folders they are assigned to
      // Compute allowed project-based folder paths
      const company = await db.company.findUnique({
        where: { id: companyId },
        select: { name: true },
      });

      const assignedProjects = await db.project.findMany({
        where: {
          companyId,
          OR: [
            { projectManagerId: staffRecord?.id || "" },
            { teamLeadId: staffRecord?.id || "" },
            {
              team: {
                members: {
                  some: { staffId: staffRecord?.id || "" },
                },
              },
            },
          ],
        },
        select: { name: true },
      });

      const sanitizedCompanyName = company?.name
        ? company.name.replace(/[^a-zA-Z0-9-]/g, "-")
        : "company";
      const projectsBase = `/${sanitizedCompanyName}-store/Projects`;
      const allowedProjectPaths = assignedProjects.map(
        (p) =>
          `${projectsBase}/${p.name
            .replace(/[^a-zA-Z0-9-]/g, "-")
            .toLowerCase()}`
      );
      const projectPathPrefixes = allowedProjectPaths.map((p) => ({
        path: { startsWith: p },
      }));

      const employeesBase = `/${sanitizedCompanyName}-store/Employees`;

      folders = await db.fileFolder.findMany({
        where: {
          companyId,
          OR: [
            { type: "SHARED" },
            { ownerId: staffRecord?.id || "" },
            { path: { in: allowedProjectPaths } },
            ...projectPathPrefixes,
            // Include the Projects root so users can expand it
            { path: projectsBase },
            // Include the Employees root so users can expand it to see their folder
            { path: employeesBase },
          ],
        },
        include: {
          files: {
            select: {
              id: true,
              fileName: true,
              fileSize: true,
              mimeType: true,
              createdAt: true,
            },
          },
        },
        orderBy: {
          path: "asc",
        },
      });
    }

    // Repair the provider-side tree once per company per process. Companies
    // that existed before folders were mirrored already have FileFolder rows but
    // nothing on Drive; without this their Drive folder stays empty and there is
    // no other action that would create it.
    if (isAdmin && folders.length > 0 && !storageSynced.has(companyId)) {
      storageSynced.add(companyId);
      try {
        await ensureStorageFolders(
          companyId,
          folders.map((folder) => folder.path)
        );
      } catch (error) {
        storageSynced.delete(companyId);
        console.warn("[Folder Tree] storage sync failed:", error);
      }
    }

    // Build folder tree structure
    const folderTree = buildFolderTree(folders);

    return NextResponse.json({
      folders: folderTree,
      isAdmin,
      totalFolders: folders.length,
      totalFiles: folders.reduce((sum, f) => sum + f.fileCount, 0),
    });
  } catch (error) {
    console.error("[Folder Tree Error]:", error);
    return NextResponse.json(
      { error: "Failed to load folder tree" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    const body = await request.json();
    const {
      companyId,
      name,
      parentId,
      type,
      ownerId,
      isPasswordProtected,
      password,
    } = body;

    if (!companyId || !name) {
      return NextResponse.json(
        { error: "Company ID and folder name are required" },
        { status: 400 }
      );
    }

    // Verify user is ADMIN or SUPER_ADMIN
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Only Admins can create folders" },
        { status: 403 }
      );
    }

    // Verify company access
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: user.id },
          {
            subscriberSubscriptions: {
              some: {
                rootCompany: {
                  ownerId: user.id,
                },
                status: {
                  in: ["ACTIVE", "TRIAL"],
                },
              },
            },
          },
        ],
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Access denied to this company" },
        { status: 403 }
      );
    }

    // Build folder path
    let folderPath = `/${company.name}-store`;
    if (parentId) {
      const parent = await db.fileFolder.findUnique({
        where: { id: parentId },
      });
      if (parent) {
        folderPath = `${parent.path}/${name}`;
      }
    } else {
      folderPath = `${folderPath}/${name}`;
    }

    // Create folder
    const folder = await db.fileFolder.create({
      data: {
        companyId,
        name,
        path: folderPath,
        parentId: parentId || null,
        type: type || "CUSTOM",
        ownerId: ownerId || null,
        isPasswordProtected: isPasswordProtected || false,
        passwordHash: password ? await hashPassword(password) : null,
      },
    });

    // Mirror onto providers that keep real folders (Drive). Storage being
    // unreachable must not fail folder creation: the row is what the ERP uses.
    let storageSync: { provider: string; synced: number } | { error: string } | null =
      null;
    try {
      const sync = await ensureStorageFolders(companyId, [folder.path]);
      storageSync = sync.folders
        ? { provider: sync.provider, synced: sync.synced }
        : null;
    } catch (error) {
      console.warn("[Create Folder] storage folder sync failed:", error);
      storageSync = {
        error: error instanceof Error ? error.message : "Storage sync failed",
      };
    }

    return NextResponse.json({
      success: true,
      folder,
      storage: storageSync,
    });
  } catch (error) {
    console.error("[Create Folder Error]:", error);
    return NextResponse.json(
      { error: "Failed to create folder" },
      { status: 500 }
    );
  }
}

// Helper to build hierarchical folder tree
type FolderWithChildren = {
  id: string;
  name: string;
  path: string;
  type: string;
  parentId: string | null;
  ownerId: string | null;
  isPasswordProtected: boolean;
  fileCount: number;
  files: Array<{
    id: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    createdAt: string;
  }>;
  children: FolderWithChildren[];
};

function buildFolderTree(
  folders: Array<{
    id: string;
    name: string;
    path: string;
    type: string;
    parentId: string | null;
    ownerId: string | null;
    isPasswordProtected: boolean;
    _count?: { files: number };
    fileCount?: number;
    files?: Array<{
      id: string;
      fileName: string;
      fileSize: number;
      mimeType: string;
      createdAt: Date;
    }>;
  }>
): FolderWithChildren[] {
  const folderMap = new Map<string, FolderWithChildren>();
  const rootFolders: FolderWithChildren[] = [];

  // Create map of all folders
  folders.forEach((folder) => {
    folderMap.set(folder.id, {
      id: folder.id,
      name: folder.name,
      path: folder.path,
      type: folder.type,
      parentId: folder.parentId,
      ownerId: folder.ownerId,
      isPasswordProtected: folder.isPasswordProtected,
      fileCount: folder._count?.files || folder.fileCount || 0,
      files: folder.files
        ? folder.files.map((f) => ({
            id: f.id,
            fileName: f.fileName,
            fileSize: f.fileSize,
            mimeType: f.mimeType,
            createdAt: f.createdAt.toISOString(),
          }))
        : [],
      children: [],
    });
  });

  // Build tree structure
  folders.forEach((folder) => {
    const folderNode = folderMap.get(folder.id);
    if (folderNode) {
      if (folder.parentId) {
        const parent = folderMap.get(folder.parentId);
        if (parent) {
          parent.children.push(folderNode);
        }
      } else {
        rootFolders.push(folderNode);
      }
    }
  });

  return rootFolders;
}

// Helper to hash password (simple example, use bcrypt in production)
async function hashPassword(password: string): Promise<string> {
  // TODO: Use proper password hashing (bcrypt)
  return Buffer.from(password).toString("base64");
}
