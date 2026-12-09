import { NextRequest, NextResponse } from "next/server";
import { validateSessionForAPI, hasRole } from "@/lib/validate-session";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import {
  describeHederaError,
  parseOperatorPrivateKey,
} from "@/lib/hedera/service";

export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) return validation.response;

    if (!hasRole(validation.user, "SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Forbidden - Super Admin only" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      accountId: bodyAccountId,
      hexPrivateKey,
      derPrivateKey,
      keyType: bodyKeyType,
      network: bodyNetwork,
    } = body;

    // Fall back to the saved credentials when the form has none to send. The
    // form clears private keys after a save (they are never sent back to the
    // browser), so requiring them here meant "Test Connection" could only ever
    // work in the same session the key was pasted.
    let accountId: string | null = bodyAccountId || null;
    let key: string | null = hexPrivateKey || derPrivateKey || null;
    let keyType: string | null = bodyKeyType || null;
    let network: string | null = bodyNetwork || null;
    let usedStoredCredentials = false;

    if (!accountId || !key) {
      const stored = await db.hederaSetting.findFirst({
        where: { scope: "GLOBAL" },
      });

      if (stored?.hederaAccount && (stored.hederaHexKey || stored.hederaDerKey)) {
        accountId = decrypt(stored.hederaAccount);
        key = stored.hederaHexKey
          ? decrypt(stored.hederaHexKey)
          : decrypt(stored.hederaDerKey!);
        keyType = keyType || stored.keyType || "ECDSA";
        network = network || stored.network || "TESTNET";
        usedStoredCredentials = true;
      }
    }

    if (!accountId || !key) {
      return NextResponse.json(
        {
          error:
            "Nothing to test yet — enter an Account ID and private key, or save them first.",
        },
        { status: 400 }
      );
    }

    // Dynamic import of Hedera SDK to avoid including it in test/runtime when not needed
    const { Client, AccountBalanceQuery, PrivateKey } = await import(
      "@hiero-ledger/sdk"
    );

    // ECDSA accounts reject an ED25519-parsed key with INVALID_SIGNATURE, so the
    // curve has to follow the key type / 0x prefix instead of being guessed.
    const parsedKey = await parseOperatorPrivateKey(key, keyType);
    const operatorKey: string = parsedKey.toStringRaw();

    // Select correct client based on requested network
    const client = ((): any => {
      switch (network) {
        case "PREVIEWNET":
          return Client.forPreviewnet();
        case "MAINNET":
          return Client.forMainnet();
        default:
          return Client.forTestnet();
      }
    })();

    // Try to set operator and read balance
    try {
      client.setOperator(accountId, parsedKey);
      const balanceQuery = new AccountBalanceQuery().setAccountId(accountId);
      const balance = await balanceQuery.execute(client);

      // Return HBAR balance as string
      const balanceHbar = balance.hbars.toString();

      // Persist the balance to the DB
      const { updateAccountBalance } = await import(
        "@/lib/hedera/cost-manager"
      );
      const { Decimal } = await import("@prisma/client/runtime/library");
      await updateAccountBalance(new Decimal(balanceHbar));

      // Try to derive EVM address from hex or DER when keyType is ECDSA
      let evmAddress: string | null = null;
      try {
        if (keyType === "ECDSA") {
          const ethers = (await import("ethers")) as any;
          let candidate = operatorKey.trim();
          if (!candidate.startsWith("0x")) candidate = `0x${candidate}`;
          const wallet = new ethers.Wallet(candidate);
          evmAddress = wallet.address;
        }
      } catch {
        // Attempt DER parse -> derive by parsing DER to PrivateKey
        try {
          if (typeof derPrivateKey === "string" && keyType === "ECDSA") {
            const parsed = PrivateKey.fromString(derPrivateKey);
            let candidate = parsed.toString();
            if (!candidate.startsWith("0x")) candidate = `0x${candidate}`;
            const ethers = (await import("ethers")) as any;
            const wallet = new ethers.Wallet(candidate);
            evmAddress = wallet.address;
          }
        } catch {
          evmAddress = null;
        }
      }

      return NextResponse.json({
        success: true,
        balance: balanceHbar,
        evmAddress,
        usedStoredCredentials,
      });
    } catch (err) {
      console.error("Hedera test connection failed:", err);
      return NextResponse.json(
        {
          error: describeHederaError(err),
          details: err instanceof Error ? err.message : String(err),
        },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("/api/admin/hedera-settings/test error:", error);
    return NextResponse.json(
      { error: "Failed to test Hedera connection" },
      { status: 500 }
    );
  }
}
