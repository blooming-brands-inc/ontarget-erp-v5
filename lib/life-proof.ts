import { db } from "@/lib/db";
import { mirrorNodeBase } from "@/lib/hedera/service";

/**
 * Public "life proof" records.
 *
 * A company appears here only when its owner is an ERP subscriber and the
 * company switched Hedera anchoring on, so publishing is opt-in per tenant.
 * Nothing about the anchored content is exposed: only the company, the record
 * type, when it was anchored and the identifiers needed to check it on Hedera.
 */

const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const HEDERA_TRANSACTION =
  /^(\d+\.\d+\.\d+)[@-](\d+)[.-](\d+)$/;
const HEDERA_TOPIC = /^\d+\.\d+\.\d+$/;

export interface PublicProofRecord {
  hash: string;
  transactionId: string | null;
  consensusTimestamp: string | null;
  anchoredAt: string;
  status: string;
  topicId: string;
  network: string;
  company: string;
  recordType: string | null;
  action: string | null;
  explorerUrl: string | null;
  topicUrl: string | null;
}

export interface PublicProofPage {
  records: PublicProofRecord[];
  total: number;
  cursor: string | null;
  nextCursor: string | null;
}

export function explorerUrl(
  network: string,
  transactionId: string | null
): string | null {
  if (!transactionId) return null;
  const parsed = parseTransactionId(transactionId);
  if (!parsed) return null;
  const prefix = network.toLowerCase();
  return `https://hashscan.io/${prefix}/transaction/${parsed.account}-${parsed.seconds}-${parsed.nanos}`;
}

export function topicExplorerUrl(
  network: string,
  topicId: string
): string | null {
  if (!HEDERA_TOPIC.test(topicId)) return null;
  return `https://hashscan.io/${network.toLowerCase()}/topic/${topicId}`;
}

export function parseTransactionId(
  value: string
): { account: string; seconds: string; nanos: string } | null {
  const match = HEDERA_TRANSACTION.exec(value.trim());
  if (!match) return null;
  return { account: match[1], seconds: match[2], nanos: match[3] };
}

/**
 * Hashscan and the mirror node spell a transaction `0.0.x-secs-nanos` while the
 * SDK writes `0.0.x@secs.nanos`; both spellings from a visitor are the same
 * transaction, so they compare equal here.
 */
export function canonicalTransactionId(value: string): string | null {
  const parsed = parseTransactionId(value);
  if (!parsed) return null;
  return `${parsed.account}@${parsed.seconds}.${parsed.nanos}`;
}

async function network(): Promise<string> {
  const setting = await db.hederaSetting.findFirst({
    select: { network: true },
    orderBy: { createdAt: "desc" },
  });
  return setting?.network ?? "TESTNET";
}

function recordTypeLabel(
  audit: { action: string; entityType: string | null } | null
): { recordType: string | null; action: string | null } {
  if (!audit) return { recordType: null, action: null };
  return {
    recordType: audit.entityType,
    // Audit actions are stored as a constant-style string; show it readably.
    action: audit.action.replace(/_/g, " ").toLowerCase(),
  };
}

export async function listPublicRecords(options: {
  take?: number;
  cursor?: string | null;
}): Promise<PublicProofPage> {
  const take = Math.min(Math.max(options.take ?? 20, 1), 50);

  // Publishing is opt-in: the company switched anchoring on and its owner is an
  // ERP subscriber. HederaTransaction only carries a companyId, so the public
  // set is resolved here rather than by a relation filter.
  const published = await db.companyHederaSetting.findMany({
    where: {
      enabled: true,
      company: { owner: { role: "ERP_CUSTOMER" } },
    },
    select: { companyId: true },
  });
  const companyIds = published.map((setting) => setting.companyId);
  const currentNetwork = await network();

  if (companyIds.length === 0) {
    return {
      records: [],
      total: 0,
      cursor: options.cursor ?? null,
      nextCursor: null,
    };
  }

  const where = { companyId: { in: companyIds } };

  const [total, rows] = await Promise.all([
    db.hederaTransaction.count({ where }),
    db.hederaTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    }),
  ]);

  const page = rows.slice(0, take);
  const auditIds = page
    .map((row) => row.auditLogId)
    .filter((id): id is string => typeof id === "string");
  const pageCompanyIds = page
    .map((row) => row.companyId)
    .filter((id): id is string => typeof id === "string");

  const [audits, companies] = await Promise.all([
    auditIds.length
      ? db.auditLog.findMany({
          where: { id: { in: auditIds } },
          select: { id: true, action: true, entityType: true },
        })
      : Promise.resolve([]),
    pageCompanyIds.length
      ? db.company.findMany({
          where: { id: { in: pageCompanyIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  const auditById = new Map(audits.map((audit) => [audit.id, audit]));
  const companyNameById = new Map(
    companies.map((company) => [company.id, company.name])
  );

  return {
    records: page.map((row) => {
      const audit = row.auditLogId ? auditById.get(row.auditLogId) ?? null : null;
      const labels = recordTypeLabel(audit);
      return {
        hash: row.hash,
        transactionId: row.transactionId,
        consensusTimestamp: row.consensusTimestamp
          ? row.consensusTimestamp.toISOString()
          : null,
        anchoredAt: row.createdAt.toISOString(),
        status: row.status,
        topicId: row.topicId,
        network: currentNetwork,
        company:
          companyNameById.get(row.companyId ?? "") ?? "Private company",
        explorerUrl: explorerUrl(currentNetwork, row.transactionId),
        topicUrl: topicExplorerUrl(currentNetwork, row.topicId),
        ...labels,
      };
    }),
    total,
    cursor: options.cursor ?? null,
    nextCursor: rows.length > take ? page[page.length - 1]?.id ?? null : null,
  };
}

export interface VerificationResult {
  found: boolean;
  /** Present when the visitor supplied a Hedera transaction id. */
  onChain: "confirmed" | "not_found" | "unknown" | null;
  consensusTimestamp: string | null;
  result: string | null;
  record: PublicProofRecord | null;
  /** What the visitor's input was understood as. */
  matchedBy: "hash" | "transaction" | null;
}

async function checkMirrorNode(
  transactionId: string,
  currentNetwork: string
): Promise<{
  onChain: "confirmed" | "not_found" | "unknown";
  consensusTimestamp: string | null;
  result: string | null;
}> {
  const parsed = parseTransactionId(transactionId);
  if (!parsed) {
    return { onChain: "unknown", consensusTimestamp: null, result: null };
  }

  // The path is built from digits only (parseTransactionId validated the shape),
  // and the host comes from the fixed network map, never from the request.
  const path = `/api/v1/transactions/${parsed.account}-${parsed.seconds}-${parsed.nanos}`;

  let response: Response;
  try {
    response = await fetch(`${mirrorNodeBase(currentNetwork)}${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch (error) {
    // Unreachable mirror node is not evidence the transaction is missing.
    console.warn("[life-proof] mirror node unreachable", path, error);
    return { onChain: "unknown", consensusTimestamp: null, result: null };
  }

  // A 404 is a real answer: Hedera does not know that transaction.
  if (response.status === 404) {
    return { onChain: "not_found", consensusTimestamp: null, result: null };
  }
  if (!response.ok) {
    console.warn("[life-proof] mirror node responded", path, response.status);
    return { onChain: "unknown", consensusTimestamp: null, result: null };
  }

  const data = (await response.json().catch(() => null)) as {
    transactions?: Array<{
      result?: string | null;
      consensus_timestamp?: string | null;
    }>;
  } | null;

  const transaction = data?.transactions?.[0];
  if (!transaction) {
    return { onChain: "not_found", consensusTimestamp: null, result: null };
  }

  return {
    onChain: transaction.result === "SUCCESS" ? "confirmed" : "not_found",
    consensusTimestamp: transaction.consensus_timestamp ?? null,
    result: transaction.result ?? null,
  };
}

export async function verifyPublicRecord(
  rawQuery: string
): Promise<VerificationResult> {
  const query = rawQuery.trim();
  const empty: VerificationResult = {
    found: false,
    onChain: null,
    consensusTimestamp: null,
    result: null,
    record: null,
    matchedBy: null,
  };

  if (!query) return empty;

  let row = null;
  let matchedBy: "hash" | "transaction" | null = null;

  if (HASH_PATTERN.test(query)) {
    matchedBy = "hash";
    row = await db.hederaTransaction.findUnique({
      where: { hash: query.toLowerCase() },
    });
  } else {
    const canonical = canonicalTransactionId(query);
    if (!canonical) return empty;
    matchedBy = "transaction";
    row = await db.hederaTransaction.findFirst({
      where: { transactionId: canonical },
    });
  }

  const currentNetwork = await network();

  if (!row) {
    // A transaction the platform never anchored can still be checked directly
    // against Hedera, which is the honest answer for a guest who has only the
    // transaction id.
    const canonical =
      matchedBy === "transaction" ? canonicalTransactionId(query) : null;
    if (canonical) {
      const chain = await checkMirrorNode(canonical, currentNetwork);
      return { ...empty, matchedBy, ...chain };
    }
    return { ...empty, matchedBy };
  }

  // Only opt-in tenants are published; a match on a company that never opted in
  // still confirms the record exists, but the tenant stays unnamed.
  const published = await db.companyHederaSetting.findUnique({
    where: { companyId: row.companyId ?? "" },
    select: { enabled: true },
  });

  const [audit, company] = await Promise.all([
    row.auditLogId
      ? db.auditLog.findUnique({
          where: { id: row.auditLogId },
          select: { action: true, entityType: true },
        })
      : Promise.resolve(null),
    row.companyId
      ? db.company.findUnique({
          where: { id: row.companyId },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);

  const chain =
    matchedBy === "transaction" && row.transactionId
      ? await checkMirrorNode(row.transactionId, currentNetwork)
      : { onChain: null, consensusTimestamp: null, result: null };

  return {
    found: true,
    matchedBy,
    ...chain,
    record: {
      hash: row.hash,
      transactionId: row.transactionId,
      consensusTimestamp: row.consensusTimestamp
        ? row.consensusTimestamp.toISOString()
        : null,
      anchoredAt: row.createdAt.toISOString(),
      status: row.status,
      topicId: row.topicId,
      network: currentNetwork,
      company: published?.enabled ? company?.name ?? "" : "Private company",
      explorerUrl: explorerUrl(currentNetwork, row.transactionId),
      topicUrl: topicExplorerUrl(currentNetwork, row.topicId),
      ...recordTypeLabel(audit),
    },
  };
}

