import { db } from "@/lib/db";
import { Decimal } from "@prisma/client/runtime/library";
import { decrypt, migrateLegacyRowSecrets } from "@/lib/encryption";
import type { HederaSetting, Prisma } from "@prisma/client";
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

const MIRROR_NODES: Record<string, string> = {
  MAINNET: "https://mainnet-public.mirrornode.hedera.com",
  TESTNET: "https://testnet.mirrornode.hedera.com",
  PREVIEWNET: "https://previewnet.mirrornode.hedera.com",
};

export function mirrorNodeBase(network: string | null): string {
  return (
    MIRROR_NODES[(network || "TESTNET").toUpperCase()] ??
    MIRROR_NODES.TESTNET
  );
}

/**
 * Hedera consensus timestamps read "1796617837.429096593": whole seconds, then
 * nanoseconds. `new Date()` cannot parse that shape, so it produced an Invalid
 * Date that Prisma rejected — one of the ways a successfully anchored message
 * ended up with no transaction row.
 */
export function hederaTimestampToDate(
  value: string | null | undefined
): Date | null {
  if (!value) return null;
  const [seconds, fraction = "0"] = value.split(".");
  const nanos = Number(fraction.padEnd(9, "0").slice(0, 9));
  const ms = Number(seconds) * 1000 + Math.floor(nanos / 1_000_000);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return new Date(ms);
}

/**
 * Read-only mirror node lookup. The REST mirror answers while the gRPC nodes
 * are throttling with BUSY, which is the failure mode that made a completed
 * submit look like a failed one.
 */
/**
 * Only Hedera-shaped identifiers are allowed into a mirror node path. The
 * topic comes from a request body, so the segment is validated and encoded
 * rather than trusted, and the host stays fixed by mirrorNodeBase().
 */
const HEDERA_ENTITY_ID = /^\d+\.\d+\.\d+$/;
const HEDERA_SEQUENCE_NUMBER = /^\d+$/;

function safeMirrorPath(segments: string[]): string | null {
  const encoded: string[] = [];
  for (const segment of segments) {
    if (!HEDERA_ENTITY_ID.test(segment) && !HEDERA_SEQUENCE_NUMBER.test(segment)) {
      return null;
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

export async function readMirrorNode<T>(
  network: string | null,
  path: string
): Promise<T | null> {
  try {
    const response = await fetch(`${mirrorNodeBase(network)}${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch (error) {
    // Passed as arguments, never interpolated: `path` carries Hedera IDs from
    // the request, and a console format string built from them is both a log
    // injection and a format-string hazard.
    console.warn("[hedera] mirror node request failed", path, error);
    return null;
  }
}

async function readMirrorBalanceHbar(
  accountId: string,
  network: string | null
): Promise<Decimal | null> {
  const accountSegment = safeMirrorPath([accountId]);
  if (!accountSegment) return null;

  const data = await readMirrorNode<{
    balance?: { balance?: number | string | null } | null;
  }>(network, `/api/v1/accounts/${accountSegment}`);
  const tinybars = data?.balance?.balance;
  if (tinybars === null || tinybars === undefined) return null;
  return new Decimal(tinybars.toString()).dividedBy(100_000_000);
}

async function readMirrorConsensusTimestamp(
  topicId: string,
  sequenceNumber: string,
  network: string | null
): Promise<string | null> {
  const topicSegment = safeMirrorPath([topicId]);
  const sequenceSegment = safeMirrorPath([sequenceNumber]);
  if (!topicSegment || !sequenceSegment) return null;

  const data = await readMirrorNode<{ consensus_timestamp?: string | null }>(
    network,
    `/api/v1/topics/${topicSegment}/messages/${sequenceSegment}`
  );
  return data?.consensus_timestamp ?? null;
}
/** Every encrypted column on the Hedera settings row. */
const HEDERA_SECRET_FIELDS = [
  "hederaAccount",
  "hederaHexKey",
  "hederaDerKey",
  "hederaDerPub",
] as const satisfies readonly (keyof HederaSetting & string)[];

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
  const stored = await db.hederaSetting.findFirst({
    where: { scope: "GLOBAL", isActive: true },
  });

  // Move credentials written by the deleted lib/crypto.ts to AES-256-GCM on the
  // way out, so the retired CBC primitive is only ever used once per row.
  const setting = stored
    ? ((await migrateLegacyRowSecrets(
        stored,
        HEDERA_SECRET_FIELDS,
        (updates) =>
          db.hederaSetting.update({
            where: { id: stored.id },
            data: updates as Prisma.HederaSettingUpdateInput,
          }),
      )) as HederaSetting)
    : null;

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
  sequenceNumber: string | null;
  cost?: Decimal;
  balanceAfter: string | null;
  recorded: boolean;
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

  // Only the submit itself may fail this call. Once it returns, the message is
  // on-chain: a failed record read, balance refresh or stats write must not be
  // reported as a failed anchor, or the caller retries and anchors the same
  // hash a second time while the UI still says "failed".
  const resp = await tx.execute(client);
  const transactionId = resp.transactionId?.toString() ?? null;
  const activeNetwork =
    typeof network === "string" ? network : credentials.network;

  let sequenceNumber: string | null = null;
  let consensusTimestamp: string | null = null;
  try {
    const record = await resp.getRecord(client);
    consensusTimestamp = record?.consensusTimestamp?.toString?.() ?? null;
    sequenceNumber = record?.receipt?.topicSequenceNumber?.toString?.() ?? null;
  } catch (error) {
    console.warn(
      "[hedera] message submitted but its record could not be read:",
      error
    );
    try {
      const receipt = await resp.getReceipt(client);
      sequenceNumber = receipt.topicSequenceNumber?.toString() ?? null;
    } catch (receiptError) {
      console.warn("[hedera] receipt lookup failed too:", receiptError);
    }
  }

  if (!consensusTimestamp && sequenceNumber) {
    consensusTimestamp = await readMirrorConsensusTimestamp(
      topicId,
      sequenceNumber,
      activeNetwork
    );
  }

  let balanceHbar: Decimal | null = null;
  try {
    const balanceQuery = new AccountBalanceQuery().setAccountId(
      credentials.accountId
    );
    const balance = await balanceQuery.execute(client);
    balanceHbar = new Decimal(balance.hbars.toString());
  } catch (error) {
    console.warn(
      "[hedera] balance refresh after submit failed; falling back to the mirror node:",
      error
    );
    balanceHbar = await readMirrorBalanceHbar(
      credentials.accountId,
      activeNetwork
    );
  }

  // Best effort: keeps the low-balance alert fresh without failing the anchor.
  if (balanceHbar) {
    await updateAccountBalance(balanceHbar);
  }

  const result = {
    transactionId,
    consensusTimestamp,
    sequenceNumber,
    cost: costCheck.estimatedCost,
    balanceAfter: balanceHbar?.toString() ?? null,
  };

  const recorded = await recordTransactionCost({
    companyId,
    hash: message,
    topicId,
    transactionId: transactionId ?? undefined,
    consensusTimestamp: hederaTimestampToDate(consensusTimestamp) ?? undefined,
    costHbar: result.cost,
    balanceAfter: balanceHbar ?? undefined,
  });

  if (!recorded) {
    console.error(
      "[hedera] message is on-chain but its transaction record was not written",
      { transactionId, topicId, sequenceNumber }
    );
  }

  return { ...result, recorded };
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
