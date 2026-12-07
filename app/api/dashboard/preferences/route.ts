import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";

// The dashboard board only ever holds a handful of widgets; these bounds keep a
// tampered payload from storing an arbitrary blob on the user row.
const MAX_WIDGETS = 50;
const MAX_ID_LENGTH = 100;

interface DashboardPreferences {
  widgetOrder: string[];
}

function parsePreferences(value: Prisma.JsonValue | null): DashboardPreferences | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const order = (value as { widgetOrder?: unknown }).widgetOrder;
  if (!Array.isArray(order)) return null;

  return {
    widgetOrder: order.filter((id): id is string => typeof id === "string"),
  };
}

export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) return validation.response;

    const user = await db.user.findUnique({
      where: { id: validation.user.id },
      select: { dashboardPreferences: true },
    });

    return NextResponse.json({
      success: true,
      preferences: parsePreferences(user?.dashboardPreferences ?? null),
    });
  } catch (error) {
    console.error("[Dashboard Preferences GET]:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard preferences" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) return validation.response;

    const body = (await request.json().catch(() => null)) as {
      widgetOrder?: unknown;
    } | null;
    const rawOrder = body?.widgetOrder;

    if (!Array.isArray(rawOrder)) {
      return NextResponse.json(
        { error: "widgetOrder must be an array of widget ids" },
        { status: 400 }
      );
    }

    const widgetOrder = rawOrder.filter(
      (id): id is string => typeof id === "string"
    );

    if (widgetOrder.length !== rawOrder.length) {
      return NextResponse.json(
        { error: "widgetOrder must be an array of widget ids" },
        { status: 400 }
      );
    }

    if (
      widgetOrder.length > MAX_WIDGETS ||
      widgetOrder.some((id) => id.length > MAX_ID_LENGTH)
    ) {
      return NextResponse.json(
        { error: "widgetOrder is out of range" },
        { status: 400 }
      );
    }

    await db.user.update({
      where: { id: validation.user.id },
      data: { dashboardPreferences: { widgetOrder } },
    });

    return NextResponse.json({ success: true, preferences: { widgetOrder } });
  } catch (error) {
    console.error("[Dashboard Preferences PUT]:", error);
    return NextResponse.json(
      { error: "Failed to save dashboard preferences" },
      { status: 500 }
    );
  }
}
