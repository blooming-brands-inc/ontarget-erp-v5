import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createPaymentProvider } from "@/lib/payment-providers";
import { validateSessionForAPI } from "@/lib/validate-session";
import { decrypt } from "@/lib/encryption";
import { isUnchangedSecret } from "@/lib/secret-masking";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await params;
    // Get user from session
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const userId = validation.user.id;

    const body = await request.json();
    const { companyId, publicKey, secretKey, webhookSecret, isTestMode } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Verify user has access to this company
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        ownedCompanies: true,
        companyMemberships: {
          include: { company: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if user owns the company or is an admin/manager
    const hasAccess =
      user.role === "SUPER_ADMIN" ||
      user.ownedCompanies.some((c) => c.id === companyId) ||
      user.companyMemberships.some(
        (m) =>
          m.companyId === companyId &&
          ["ADMIN", "MANAGER"].includes(m.role as string)
      );

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // The read path masks stored credentials, so a form that was never re-typed
    // sends the mask (or nothing) back. Fall back to what is stored for that
    // company so "Test connection" tests the saved keys instead of the mask.
    const storedGateway = await db.paymentGateway.findFirst({
      where: { companyId, provider },
    });

    const resolveKey = (
      submitted: unknown,
      stored: string | null | undefined
    ): string | undefined => {
      if (!isUnchangedSecret(submitted)) return submitted as string;
      return stored ? decrypt(stored) : undefined;
    };

    const resolvedSecretKey = resolveKey(secretKey, storedGateway?.secretKey);

    if (!resolvedSecretKey) {
      return NextResponse.json(
        {
          error:
            "No secret key available for this provider. Save the credentials before testing the connection.",
        },
        { status: 400 }
      );
    }

    // Create payment provider instance
    const paymentProvider = createPaymentProvider(provider, {
      publicKey: resolveKey(publicKey, storedGateway?.publicKey),
      secretKey: resolvedSecretKey,
      webhookSecret: resolveKey(webhookSecret, storedGateway?.webhookSecret),
      isTestMode: isTestMode ?? true,
    });

    // Test connection
    const result = await paymentProvider.testConnection();

    // Update gateway with test result
    const gateway = storedGateway;

    if (gateway) {
      await db.paymentGateway.update({
        where: { id: gateway.id },
        data: {
          lastTestedAt: new Date(),
          lastTestResult: result.success ? "success" : "failed",
        },
      });
    }

    return NextResponse.json({
      success: result.success,
      message: result.message,
    });
  } catch (error) {
    console.error("Error testing payment gateway:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to test payment gateway",
      },
      { status: 500 }
    );
  }
}
