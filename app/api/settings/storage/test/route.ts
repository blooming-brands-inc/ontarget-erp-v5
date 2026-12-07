import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI } from "@/lib/validate-session";
import { createStorageAdapter } from "@/lib/storage/adapters";

// POST - Test storage provider connection.
// Every provider performs a real network round trip; nothing here is a
// presence check of the form fields any more.
export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) return validation.response;

    const user = validation.user;

    if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { provider, config } = body as {
      provider?: string;
      config?: Record<string, unknown>;
    };

    if (!provider || !config) {
      return NextResponse.json(
        { error: "Provider and config are required" },
        { status: 400 }
      );
    }

    try {
      const adapter = createStorageAdapter(provider, config);
      const message = await adapter.test();
      return NextResponse.json({
        success: true,
        connected: true,
        message,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Connection test failed";
      console.error(`Storage connection test failed for ${provider}:`, message);
      return NextResponse.json(
        { success: false, connected: false, error: message },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Error testing storage connection:", error);
    return NextResponse.json(
      { error: "Failed to test connection" },
      { status: 500 }
    );
  }
}
