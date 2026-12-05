import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { encrypt, decrypt } from "@/lib/encryption";
import { maskSecret, isUnchangedSecret } from "@/lib/secret-masking";

// GET - Retrieve payment gateways for a company
export async function GET(request: NextRequest) {
  try {
    // Validate session
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Verify user has access to this company
    const userWithCompanies = await db.user.findUnique({
      where: { id: user.id },
      include: {
        ownedCompanies: true,
        companyMemberships: {
          include: { company: true },
        },
      },
    });

    if (!userWithCompanies) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if user owns the company or is a member with appropriate role
    const hasAccess =
      user.role === "SUPER_ADMIN" ||
      userWithCompanies.ownedCompanies.some((c) => c.id === companyId) ||
      userWithCompanies.companyMemberships.some(
        (m) =>
          m.companyId === companyId &&
          ["ADMIN", "MANAGER"].includes(m.role as string)
      );

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Fetch payment gateways for the company
    const gateways = await db.paymentGateway.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });

    // Credentials are write-only here: the secret key and webhook signing
    // secret are returned masked, with a flag saying one is stored. Decrypting
    // them into the response let any company ADMIN or MANAGER read the live
    // Stripe/PayPal secret from devtools -- and a webhook signing secret lets
    // them forge payment events. The publishable key is safe to return: it is
    // already shipped to the browser by the checkout flow.
    const safeGateways = gateways.map((gateway) => ({
      id: gateway.id,
      provider: gateway.provider,
      isEnabled: gateway.isEnabled,
      isTestMode: gateway.isTestMode,
      publicKey: gateway.publicKey ? decrypt(gateway.publicKey) : null,
      secretKey: maskSecret(gateway.secretKey),
      webhookSecret: maskSecret(gateway.webhookSecret),
      hasSecretKey: Boolean(gateway.secretKey),
      hasWebhookSecret: Boolean(gateway.webhookSecret),
      lastTestedAt: gateway.lastTestedAt,
      lastTestResult: gateway.lastTestResult,
      createdAt: gateway.createdAt,
      updatedAt: gateway.updatedAt,
    }));

    return NextResponse.json(safeGateways);
  } catch (error) {
    console.error("Error fetching payment gateways:", error);
    return NextResponse.json(
      { error: "Failed to fetch payment gateways" },
      { status: 500 }
    );
  }
}

// POST - Create or update payment gateway
export async function POST(request: NextRequest) {
  try {
    // Validate session
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;

    const body = await request.json();
    const {
      companyId,
      provider,
      publicKey,
      secretKey,
      webhookSecret,
      isTestMode,
    } = body;

    if (!companyId || !provider) {
      return NextResponse.json(
        { error: "Company ID and provider are required" },
        { status: 400 }
      );
    }

    // Verify user has access to this company
    const userWithCompanies = await db.user.findUnique({
      where: { id: user.id },
      include: {
        ownedCompanies: true,
        companyMemberships: {
          include: { company: true },
        },
      },
    });

    if (!userWithCompanies) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if user owns the company or is an admin/manager
    const hasAccess =
      user.role === "SUPER_ADMIN" ||
      userWithCompanies.ownedCompanies.some((c) => c.id === companyId) ||
      userWithCompanies.companyMemberships.some(
        (m) =>
          m.companyId === companyId &&
          ["ADMIN", "MANAGER"].includes(m.role as string)
      );

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Check if gateway already exists for this company + provider
    const existingGateway = await db.paymentGateway.findFirst({
      where: {
        companyId,
        provider,
      },
    });

    // Validate Stripe requires all 3 keys on initial creation. A masked value
    // counts as missing: on create there is nothing stored to fall back to.
    if (!existingGateway && provider === "stripe") {
      if (
        isUnchangedSecret(publicKey) ||
        isUnchangedSecret(secretKey) ||
        isUnchangedSecret(webhookSecret)
      ) {
        return NextResponse.json(
          {
            error:
              "Stripe requires all three keys: publishable key, secret key, and webhook secret",
          },
          { status: 400 }
        );
      }
    }

    let gateway;

    if (existingGateway) {
      // Update existing gateway - only update keys if provided (non-empty)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const updateData: Record<string, any> = {
        isTestMode: isTestMode ?? existingGateway.isTestMode,
        configuredBy: user.id,
      };

      // Update keys only if a real value was provided. The read path returns a
      // mask, so a round-tripped form posts that mask back for secrets the user
      // did not touch; storing it would destroy the working credential.
      if (publicKey && publicKey.trim()) {
        updateData.publicKey = encrypt(publicKey);
      }
      if (!isUnchangedSecret(secretKey)) {
        updateData.secretKey = encrypt(secretKey);
      }
      if (!isUnchangedSecret(webhookSecret)) {
        updateData.webhookSecret = encrypt(webhookSecret);
      }

      gateway = await db.paymentGateway.update({
        where: { id: existingGateway.id },
        data: updateData,
      });
    } else {
      // Create new gateway - all keys required for Stripe
      gateway = await db.paymentGateway.create({
        data: {
          companyId,
          provider,
          publicKey: publicKey ? encrypt(publicKey) : null,
          secretKey: isUnchangedSecret(secretKey) ? null : encrypt(secretKey),
          webhookSecret: isUnchangedSecret(webhookSecret)
            ? null
            : encrypt(webhookSecret),
          isTestMode: isTestMode ?? true,
          configuredBy: user.id,
        },
      });
    }

    return NextResponse.json({
      message: "Payment gateway saved successfully",
      gateway: {
        id: gateway.id,
        provider: gateway.provider,
        isEnabled: gateway.isEnabled,
        isTestMode: gateway.isTestMode,
      },
    });
  } catch (error) {
    console.error("Error saving payment gateway:", error);
    return NextResponse.json(
      { error: "Failed to save payment gateway" },
      { status: 500 }
    );
  }
}

// PUT - Update gateway (toggle enable/disable, etc.)
export async function PUT(request: NextRequest) {
  try {
    // Validate session
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;

    const { searchParams } = new URL(request.url);
    const gatewayId = searchParams.get("gatewayId");

    if (!gatewayId) {
      return NextResponse.json(
        { error: "Gateway ID is required" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { isEnabled } = body;

    // Fetch the gateway
    const gateway = await db.paymentGateway.findUnique({
      where: { id: gatewayId },
      include: { company: true },
    });

    if (!gateway) {
      return NextResponse.json({ error: "Gateway not found" }, { status: 404 });
    }

    // Verify user has access
    const userWithCompanies = await db.user.findUnique({
      where: { id: user.id },
      include: {
        ownedCompanies: true,
        companyMemberships: {
          include: { company: true },
        },
      },
    });

    if (!userWithCompanies) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const hasAccess =
      user.role === "SUPER_ADMIN" ||
      userWithCompanies.ownedCompanies.some(
        (c) => c.id === gateway.companyId
      ) ||
      userWithCompanies.companyMemberships.some(
        (m) =>
          m.companyId === gateway.companyId &&
          ["ADMIN", "MANAGER"].includes(m.role as string)
      );

    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Update gateway
    const updatedGateway = await db.paymentGateway.update({
      where: { id: gatewayId },
      data: { isEnabled },
    });

    return NextResponse.json({
      message: "Gateway updated successfully",
      gateway: updatedGateway,
    });
  } catch (error) {
    console.error("Error updating payment gateway:", error);
    return NextResponse.json(
      { error: "Failed to update payment gateway" },
      { status: 500 }
    );
  }
}
