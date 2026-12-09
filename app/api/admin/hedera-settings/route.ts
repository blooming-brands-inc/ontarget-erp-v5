import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI, hasRole } from "@/lib/validate-session";
import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import { Decimal } from "@prisma/client/runtime/library";

/**
 * GET /api/admin/hedera-settings
 * Retrieve current Hedera settings (admin only)
 */
export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    // Only admins can access
    if (!hasRole(validation.user, "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Forbidden - Super Admin only" },
        { status: 403 }
      );
    }

    const setting = await db.hederaSetting.findFirst({
      where: { scope: "GLOBAL" },
    });

    if (!setting) {
      return NextResponse.json({
        configured: false,
        isActive: false,
        network: "TESTNET",
      });
    }

    // The account ID is not a secret — it is the public identifier the ledger
    // prints on every transaction — and the form needs it back after a refresh.
    // A decrypt failure must not take down the settings page, so it degrades to
    // null and the form shows the field empty.
    let accountId: string | null = null;
    try {
      if (setting.hederaAccount) accountId = decrypt(setting.hederaAccount);
    } catch (error) {
      console.warn("Could not decrypt stored Hedera account id:", error);
    }

    // Private keys are never returned, only whether they exist. evmAddress and
    // keyType used to be omitted here, which is why both cleared themselves on
    // every page refresh: the form reads them from this response.
    return NextResponse.json({
      configured: !!(
        setting?.hederaAccount &&
        (setting?.hederaHexKey || setting?.hederaDerKey)
      ),
      isActive: setting.isActive,
      network: setting.network || "TESTNET",
      accountId,
      topicId: setting.topicId,
      evmAddress: setting.evmAddress,
      keyType: setting.keyType,
      hasHexKey: !!setting.hederaHexKey,
      hasDerKey: !!setting.hederaDerKey,
      hasDerPublicKey: !!setting.hederaDerPub,
      currentBalance: setting.currentBalance?.toString(),
      lowBalanceThreshold: setting.lowBalanceThreshold.toString(),
      lastBalanceCheck: setting.lastBalanceCheck,
      estimatedCostPerTx: setting.estimatedCostPerTx.toString(),
      totalTransactions: setting.totalTransactions,
      totalCostHbar: setting.totalCostHbar.toString(),
    });
  } catch (error) {
    console.error("Failed to get Hedera settings:", error);
    return NextResponse.json(
      { error: "Failed to retrieve settings" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/hedera-settings
 * Save Hedera configuration (admin only)
 */
export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    // Only admins can configure
    if (!hasRole(validation.user, "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Forbidden - Super Admin only" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      accountId,
      hexPrivateKey,
      derPrivateKey,
      derPublicKey,
      evmAddress,
      keyType,
      topicId,
      network,
      isActive,
      lowBalanceThreshold,
    } = body;

    // Find existing setting first: credentials already in the database count
    // towards the "can be enabled" check. Without this, turning the integration
    // on after a page refresh always failed, because the form (correctly) does
    // not have the stored private key to resend — the operator had to paste the
    // key in again just to flip a switch.
    let setting = await db.hederaSetting.findFirst({
      where: { scope: "GLOBAL" },
    });

    const willHaveAccount = !!accountId || !!setting?.hederaAccount;
    const willHaveKey =
      !!(hexPrivateKey || derPrivateKey) ||
      !!(setting?.hederaHexKey || setting?.hederaDerKey);
    const willHaveTopic = !!topicId || !!setting?.topicId;

    if (isActive) {
      // Name what is missing instead of one blanket sentence: the three fields
      // have different fixes (portal account, key file, Create Topic button).
      const missing: string[] = [];
      if (!willHaveAccount) missing.push("Hedera Account ID");
      if (!willHaveKey) missing.push("Private Key (HEX or DER)");
      if (!willHaveTopic) missing.push("Topic ID (use Create Topic)");

      if (missing.length > 0) {
        return NextResponse.json(
          {
            error: `Cannot enable Hedera yet — missing: ${missing.join(", ")}.`,
            missing,
          },
          { status: 400 }
        );
      }
    }

    const updateData: {
      network?: "TESTNET" | "PREVIEWNET" | "MAINNET";
      isActive?: boolean;
      hederaAccount?: string;
      hederaHexKey?: string;
      hederaDerKey?: string;
      hederaDerPub?: string;
      evmAddress?: string | null;
      keyType?: string | null;
      topicId?: string;
      lowBalanceThreshold?: Decimal;
    } = {
      network:
        (network as "TESTNET" | "PREVIEWNET" | "MAINNET") ||
        setting?.network ||
        "TESTNET",
      isActive: isActive ?? false,
    };

    // Encrypt and save credentials if provided
    if (accountId) {
      updateData.hederaAccount = encrypt(accountId);
    }

    if (hexPrivateKey) {
      updateData.hederaHexKey = encrypt(hexPrivateKey);
    }
    if (derPrivateKey) {
      updateData.hederaDerKey = encrypt(derPrivateKey);
    }
    if (derPublicKey) {
      updateData.hederaDerPub = encrypt(derPublicKey);
    }

    // Derive EVM address server-side if ECDSA key provided and evmAddress not supplied
    if (!evmAddress && keyType === "ECDSA") {
      try {
        const ethers = await import("ethers");
        let candidate: string | null = null;
        if (hexPrivateKey) {
          const c = hexPrivateKey.trim();
          candidate = c.startsWith("0x") ? c : `0x${c}`;
        } else if (derPrivateKey) {
          try {
            const { PrivateKey } = await import("@hiero-ledger/sdk");
            const parsed = PrivateKey.fromString(derPrivateKey);
            candidate = parsed.toString();
            if (candidate && !candidate.startsWith("0x"))
              candidate = `0x${candidate}`;
          } catch (err) {
            console.log("DER to EVM derivation failed:", err);
            candidate = null;
          }
        }
        if (candidate) {
          const wallet = new ethers.Wallet(candidate);
          updateData.evmAddress = wallet.address;
        }
      } catch (err) {
        // Ignore derivation errors
        console.warn("Failed to derive EVM address on server:", err);
      }
    }

    if (evmAddress) updateData.evmAddress = evmAddress;
    if (keyType) updateData.keyType = keyType;

    if (topicId) {
      updateData.topicId = topicId;
    }

    if (lowBalanceThreshold !== undefined) {
      updateData.lowBalanceThreshold = new Decimal(lowBalanceThreshold);
    }
    if (setting) {
      // Update existing
      setting = await db.hederaSetting.update({
        where: { id: setting.id },
        data: updateData,
      });
    } else {
      // Create new
      setting = await db.hederaSetting.create({
        data: {
          scope: "GLOBAL",
          ...updateData,
        },
      });
    }

    // Do not return sensitive keys
    return NextResponse.json({
      success: true,
      configured: !!(
        setting?.hederaAccount ||
        setting?.hederaHexKey ||
        setting?.hederaDerKey
      ),
      isActive: setting?.isActive ?? false,
      evmAddress: setting?.evmAddress || null,
      keyType: setting?.keyType || null,
    });
  } catch (error) {
    console.error("Failed to save Hedera settings:", error);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/hedera-settings/balance
 * Manually refresh Hedera account balance
 */
export async function PUT(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    if (!hasRole(validation.user, "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Forbidden - Super Admin only" },
        { status: 403 }
      );
    }

    // Import Hedera SDK dynamically
    const { AccountBalanceQuery } = await import("@hiero-ledger/sdk");
    const { decrypt } = await import("@/lib/encryption");
    const { updateAccountBalance } = await import("@/lib/hedera/cost-manager");

    // Get credentials from database
    const setting = await db.hederaSetting.findFirst({
      where: { scope: "GLOBAL", isActive: true },
    });

    if (
      !setting?.hederaAccount ||
      !(setting?.hederaHexKey || setting?.hederaDerKey)
    ) {
      return NextResponse.json(
        { error: "Hedera credentials not configured" },
        { status: 400 }
      );
    }

    const accountId = decrypt(setting.hederaAccount);
    const privateKey = setting.hederaHexKey
      ? decrypt(setting.hederaHexKey)
      : decrypt(setting.hederaDerKey!);

    const client = await (async () => {
      const { Client } = await import("@hiero-ledger/sdk");
      switch (setting.network) {
        case "PREVIEWNET":
          return Client.forPreviewnet();
        case "MAINNET":
          return Client.forMainnet();
        default:
          return Client.forTestnet();
      }
    })();

    client.setOperator(accountId, privateKey);

    const balanceQuery = new AccountBalanceQuery().setAccountId(accountId);
    const balance = await balanceQuery.execute(client);
    const balanceHbar = new Decimal(balance.hbars.toString());

    await updateAccountBalance(balanceHbar);
    return NextResponse.json({
      success: true,
      balance: balanceHbar.toString(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to refresh balance:", error);
    return NextResponse.json(
      {
        error: "Failed to refresh balance",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
