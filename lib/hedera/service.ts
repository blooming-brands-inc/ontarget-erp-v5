import { db } from "@/lib/db";
import { Decimal } from "@prisma/client/runtime/library";
import { decrypt } from "@/lib/encryption";
import {
  canAffordTransaction,
  recordTransactionCost,
  updateAccountBalance,
} from "./cost-manager";

/**
 * Translate raw Hedera/SDK failures into something actionable.
 * The SDK reports network throttling as "BUSY", which looked like a
 * credential problem to users because the callers replaced it with
 * "failed with provided credentials".
 */
/**
 * Parse an operator private key without guessing the wrong curve.
 *
 * A raw 32-byte hex key is ambiguous, and `PrivateKey.fromString()` resolves
 * that ambiguity as ED25519. Hedera's ECDSA_SECP256K1 accounts (the default
 * for 0x-prefixed keys from the portal) then fail every request with
 * INVALID_SIGNATURE, which looks like "wrong key" even though the key is right.
 */
export async function parseOperatorPrivateKey(
  raw: string,
  keyType?: string | null
) {
  const { PrivateKey } = await import("@hashgraph/sdk");
  const value = raw.trim();

  if (keyType === "ECDSA" || /^0x/i.test(value)) {
    return PrivateKey.fromStringECDSA(value);
  }
  if (keyType === "ED25519") {
    return PrivateKey.fromStringED25519(value);
  }
  return PrivateKey.fromString(value);
}

export function describeHederaError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);

  if (/\bBUSY\b/i.test(raw)) {
    return "The Hedera network is throttling requests (BUSY). This is on Hedera's side, not your credentials — check status.hedera.com and retry in a few minutes.";
  }
  if (/INSUFFICIENT_PAYER_BALANCE|INSUFFICIENT_TX_FEE/i.test(raw)) {
    return "The operator account cannot pay for this transaction. Top up its HBAR balance and retry.";
  }
  if (/INVALID_SIGNATURE/i.test(raw)) {
    return "Hedera rejected the signature: the private key does not match this account ID, or the key type is wrong (ED25519 vs ECDSA).";
  }
  if (/INVALID_ACCOUNT_ID|ACCOUNT_ID_DOES_NOT_EXIST/i.test(raw)) {
    return "Hedera does not recognise that account ID on the selected network.";
  }
  if (/credentials not configured/i.test(raw)) {
    return "No Hedera credentials found. Save them on this page first, or set HEDERA_ACCOUNT_ID and HEDERA_PRIVATE_KEY in the environment.";
  }
  if (/timeout|UNAVAILABLE|ECONN|ENOTFOUND|EAI_AGAIN/i.test(raw)) {
    return "Could not reach the Hedera network (connection error or timeout).";
  }
  return "Hedera rejected the request.";
}

async function getClient(network: string | null = null) {
  const { Client } = await import("@hashgraph/sdk");
  switch (network) {
    case "PREVIEWNET":
      return Client.forPreviewnet();
    case "MAINNET":
      return Client.forMainnet();
    case "TESTNET":
    default:
      return Client.forTestnet();
  }
}

/**
 * Get Hedera credentials from database (encrypted storage)
 * Falls back to env vars for backward compatibility
 */
async function getHederaCredentials(): Promise<{
  accountId: string;
  privateKey: string;
  network: string;
  keyType: string | null;
}> {
  const setting = await db.hederaSetting.findFirst({
    where: { scope: "GLOBAL", isActive: true },
  });

  // Try to use encrypted credentials from database first (prefer HEX, then DER)
  if (
    setting?.hederaAccount &&
    (setting?.hederaHexKey || setting?.hederaDerKey)
  ) {
    try {
      const accountId = decrypt(setting.hederaAccount);
      const privateKey = setting.hederaHexKey
        ? decrypt(setting.hederaHexKey)
        : decrypt(setting.hederaDerKey!);

      if (accountId && privateKey) {
        return {
          accountId,
          privateKey,
          network: setting.network || "TESTNET",
          keyType: setting.keyType ?? null,
        };
      }
    } catch (error) {
      console.error(
        "Failed to decrypt Hedera credentials from database:",
        error
      );
      // Fall through to env vars
    }
  }

  // Fallback to environment variables
  const accountId = process.env.HEDERA_ACCOUNT_ID;
  const privateKey = process.env.HEDERA_PRIVATE_KEY;

  if (!accountId || !privateKey) {
    throw new Error(
      "Hedera credentials not configured. Please configure via admin settings or environment variables."
    );
  }

  return {
    accountId,
    privateKey,
    network: process.env.HEDERA_NETWORK?.toUpperCase() || "TESTNET",
    keyType: null,
  };
}

export async function createTopic(
  network: string | null = null,
  memo?: string | null
) {
  const credentials = await getHederaCredentials();
  const client = await getClient(network || credentials.network);
  client.setOperator(
    credentials.accountId,
    await parseOperatorPrivateKey(credentials.privateKey, credentials.keyType)
  );

  const { TopicCreateTransaction } = await import("@hashgraph/sdk");
  const tx = new TopicCreateTransaction();
  if (memo) tx.setTopicMemo(memo);
  const resp = await tx.execute(client);
  const receipt = await resp.getReceipt(client);
  return receipt.topicId?.toString() || null;
}

export async function submitMessage(
  topicId: string,
  message: string,
  network: string | null = null,
  companyId?: string
): Promise<{
  transactionId: string | null;
  consensusTimestamp: string | null;
  cost?: Decimal;
}> {
  // Cost check before transaction
  const costCheck = await canAffordTransaction(companyId);
  if (!costCheck.canProceed) {
    throw new Error(`Transaction blocked: ${costCheck.reason}`);
  }

  const credentials = await getHederaCredentials();
  const client = await getClient(network || credentials.network);
  client.setOperator(
    credentials.accountId,
    await parseOperatorPrivateKey(credentials.privateKey, credentials.keyType)
  );

  const { TopicMessageSubmitTransaction, AccountBalanceQuery } = await import(
    "@hashgraph/sdk"
  );
  const tx = new TopicMessageSubmitTransaction({ topicId, message });
  const resp = await tx.execute(client);
  const record = await resp.getRecord(client);

  // Get updated balance
  const balanceQuery = new AccountBalanceQuery().setAccountId(
    credentials.accountId
  );
  const balance = await balanceQuery.execute(client);
  const balanceHbar = new Decimal(balance.hbars.toString());

  // Update balance in database
  await updateAccountBalance(balanceHbar);

  const result = {
    transactionId: resp.transactionId?.toString() ?? null,
    consensusTimestamp: record?.consensusTimestamp?.toString?.() ?? null,
    cost: costCheck.estimatedCost,
  };

  // Record transaction cost
  await recordTransactionCost({
    companyId,
    hash: message,
    topicId,
    transactionId: result.transactionId ?? undefined,
    consensusTimestamp: result.consensusTimestamp
      ? new Date(result.consensusTimestamp)
      : undefined,
    costHbar: result.cost,
    balanceAfter: balanceHbar,
  });

  return result;
}

// Convenience wrapper that uses DB-stored HederaSetting when available
export async function anchorHashToHedera(hash: string, companyId?: string) {
  const setting = await db.hederaSetting.findFirst({
    where: { scope: "GLOBAL", isActive: true },
  });

  if (!setting) {
    throw new Error("Hedera is not configured or active");
  }

  const topicId = setting.topicId || process.env.HEDERA_TOPIC_ID;

  if (!topicId) {
    throw new Error("No Hedera topic configured");
  }

  return submitMessage(topicId, hash, setting.network, companyId);
}
