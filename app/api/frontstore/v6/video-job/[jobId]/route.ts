import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const params = await context.params;
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) return validation.response;

    const user = validation.user;
    const job = await db.videoGenerationJob.findUnique({
      where: { id: params.jobId },
      include: { logs: true },
    });
    if (!job)
      return NextResponse.json({ error: "Job not found" }, { status: 404 });

    if (user.role !== "SUPER_ADMIN") {
      // owners only
      const owns = (user as any).ownedCompanies?.some(
        (c: any) => c.id === job.companyId
      );
      if (!owns)
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    return NextResponse.json({ job });
  } catch (err) {
    console.error("Get job error:", err);
    return NextResponse.json({ error: "Failed to fetch job" }, { status: 500 });
  }
}
