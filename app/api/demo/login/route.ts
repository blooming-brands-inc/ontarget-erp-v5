import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  DEMO_ACCOUNTS,
  DEMO_COMPANY_SLUG,
  DEMO_ROLES,
  type DemoRole,
} from "@/lib/demo";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * POST /api/demo/login
 *
 * Signs a visitor into one of the seeded demo seats without a password, so the
 * landing page can offer a real product tour instead of screenshots. The account
 * itself is what makes the session read-only (see lib/validate-session.ts), so
 * nothing here needs to grant or withhold extra permission.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const role = body?.role as DemoRole | undefined;

    if (!role || !DEMO_ROLES.includes(role)) {
      return NextResponse.json(
        { error: "Choose a demo role: admin, manager or staff" },
        { status: 400 }
      );
    }

    const account = DEMO_ACCOUNTS[role];

    const user = await db.user.findUnique({
      where: { email: account.email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        companyMemberships: {
          select: { company: { select: { id: true, slug: true, isActive: true } } },
        },
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        {
          error:
            "The demo tenant has not been seeded yet. Run `npm run seed:demo`.",
        },
        { status: 503 }
      );
    }

    const membership = user.companyMemberships.find(
      (m) => m.company?.slug === DEMO_COMPANY_SLUG
    );

    if (!membership || !membership.company.isActive) {
      return NextResponse.json(
        { error: "Demo tenant is unavailable." },
        { status: 503 }
      );
    }

    const sessionToken = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await db.session.create({
      data: {
        sessionToken,
        userId: user.id,
        expires: expiresAt,
        sessionUserAgent: request.headers.get("user-agent") || null,
        sessionIpAddress:
          request.headers.get("x-forwarded-for") ||
          request.headers.get("x-real-ip") ||
          null,
      },
    });

    const response = NextResponse.json({
      success: true,
      role,
      companyId: membership.company.id,
      redirect: "/dashboard",
    });

    response.cookies.set("sessionToken", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Demo login error:", error);
    return NextResponse.json(
      { error: "Failed to open the demo" },
      { status: 500 }
    );
  }
}
