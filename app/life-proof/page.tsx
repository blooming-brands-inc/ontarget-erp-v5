"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  HelpCircle,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface PublicRecord {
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

interface VerificationResult {
  found: boolean;
  onChain: "confirmed" | "not_found" | "unknown" | null;
  consensusTimestamp: string | null;
  result: string | null;
  record: PublicRecord | null;
  matchedBy: "hash" | "transaction" | null;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function shortHash(hash: string): string {
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

function StatusBadge({ status }: { status: string }) {
  if (status === "CONFIRMED") {
    return (
      <Badge className="bg-emerald-600 hover:bg-emerald-600">Anchored</Badge>
    );
  }
  if (status === "FAILED") {
    return <Badge variant="destructive">Failed</Badge>;
  }
  return <Badge variant="secondary">Pending</Badge>;
}

function RecordRow({ record }: { record: PublicRecord }) {
  return (
    <div className="flex flex-col gap-3 border-b py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{record.company}</span>
          <StatusBadge status={record.status} />
          {record.recordType && (
            <Badge variant="outline" className="font-normal capitalize">
              {record.recordType.toLowerCase().replace(/_/g, " ")}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {record.action ? `Record ${record.action} · ` : ""}
          anchored {formatDate(record.anchoredAt)}
        </p>
        <p
          className="break-all font-mono text-xs text-muted-foreground"
          title={record.hash}
        >
          sha256 {shortHash(record.hash)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {record.explorerUrl ? (
          <Button asChild size="sm" variant="outline">
            <a
              href={record.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Hashscan
              <ExternalLink className="ml-2 h-3.5 w-3.5" />
            </a>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            Awaiting transaction id
          </span>
        )}
      </div>
    </div>
  );
}

function VerificationOutcome({ result }: { result: VerificationResult }) {
  if (!result.found && !result.onChain && !result.matchedBy) {
    return (
      <p className="text-sm text-muted-foreground">
        That does not look like a Hedera transaction ID or a SHA-256 hash.
      </p>
    );
  }

  if (!result.found && result.onChain === "confirmed") {
    return (
      <div className="flex gap-2 text-sm">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          The transaction exists on Hedera and succeeded
          {result.consensusTimestamp
            ? ` (consensus ${result.consensusTimestamp})`
            : ""}
          . This ledger never anchored that transaction, so it was written by
          someone else.
        </span>
      </div>
    );
  }

  if (!result.found && result.onChain === "not_found") {
    return (
      <div className="flex gap-2 text-sm">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <span>
          Hedera has no matching transaction
          {result.result ? ` (result: ${result.result})` : ""}. Treat this
          reference as unverified.
        </span>
      </div>
    );
  }

  if (!result.found) {
    return (
      <div className="flex gap-2 text-sm">
        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <span>
          No anchored record matches that
          {result.matchedBy === "hash" ? " hash" : " transaction"}.
        </span>
      </div>
    );
  }

  const record = result.record;
  if (!record) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        <span className="font-medium">Anchored by OnTarget</span>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Company</dt>
          <dd>{record.company}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Record</dt>
          <dd className="capitalize">
            {record.recordType
              ? record.recordType.toLowerCase().replace(/_/g, " ")
              : "Unspecified"}
            {record.action ? ` · ${record.action}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Anchored</dt>
          <dd>{formatDate(record.anchoredAt)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Consensus</dt>
          <dd>
            {formatDate(result.consensusTimestamp ?? record.consensusTimestamp)}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-muted-foreground">SHA-256</dt>
          <dd className="break-all font-mono text-xs">{record.hash}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Topic</dt>
          <dd className="font-mono text-xs">{record.topicId}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Hedera</dt>
          <dd>
            {result.onChain === "confirmed"
              ? "Confirmed on the mirror node"
              : result.onChain === "not_found"
                ? "Not found on the mirror node"
                : "Not checked (hash lookup)"}
          </dd>
        </div>
      </dl>
      <div className="flex gap-2">
        {record.explorerUrl && (
          <Button asChild size="sm" variant="outline">
            <a
              href={record.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View transaction
              <ExternalLink className="ml-2 h-3.5 w-3.5" />
            </a>
          </Button>
        )}
        {record.topicUrl && (
          <Button asChild size="sm" variant="ghost">
            <a href={record.topicUrl} target="_blank" rel="noopener noreferrer">
              View topic
              <ExternalLink className="ml-2 h-3.5 w-3.5" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

export default function LifeProofPage() {
  const [records, setRecords] = useState<PublicRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const loadRecords = useCallback(async (cursor: string | null) => {
    try {
      const response = await fetch(
        `/api/proof-of-life${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load records");
      }
      setRecords((current) =>
        cursor ? [...current, ...data.records] : data.records
      );
      setTotal(data.total);
      setNextCursor(data.nextCursor);
      setListError(null);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Failed to load records"
      );
    }
  }, []);

  useEffect(() => {
    loadRecords(null).finally(() => setLoading(false));
  }, [loadRecords]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setVerifying(true);
    setVerifyError(null);
    setResult(null);
    try {
      const response = await fetch(
        `/api/proof-of-life/verify?query=${encodeURIComponent(trimmed)}`
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to verify that record");
      }
      setResult(data);
    } catch (error) {
      setVerifyError(
        error instanceof Error ? error.message : "Failed to verify that record"
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b bg-muted/30">
        <div className="container mx-auto px-4 py-14">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline" className="mb-4 gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Public ledger
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Life Proof
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Records anchored to the Hedera public ledger by OnTarget
              subscribers who opted in. Each entry can be checked against Hedera
              itself — this page is not the only witness.
            </p>
          </div>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl space-y-8 px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Fingerprint className="h-5 w-5" />
              Verify a transaction
            </CardTitle>
            <CardDescription>
              Enter a Hedera transaction ID (for example{" "}
              <span className="font-mono text-xs">0.0.1234@1699999999.123456789</span>{" "}
              or <span className="font-mono text-xs">0.0.1234-1699999999-123456789</span>)
              or the SHA-256 hash printed on a contract, invoice or receipt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleVerify} className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="0.0.1234@1699999999.123456789 or a 64-character hash"
                aria-label="Transaction ID or hash"
                autoComplete="off"
                spellCheck={false}
              />
              <Button type="submit" disabled={verifying || !query.trim()}>
                {verifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span className="ml-2">Verify</span>
              </Button>
            </form>

            {verifyError && (
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {verifyError}
              </p>
            )}

            {result && <VerificationOutcome result={result} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Anchored records</CardTitle>
            <CardDescription>
              {loading
                ? "Loading…"
                : `${total} record${total === 1 ? "" : "s"} from subscribers who publish their anchoring.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {listError && (
              <p className="flex items-center gap-2 py-4 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {listError}
              </p>
            )}

            {!listError && !loading && records.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No subscriber has published an anchored record yet.
              </p>
            )}

            {records.map((record, index) => (
              <RecordRow key={`${record.hash}-${index}`} record={record} />
            ))}

            {nextCursor && (
              <div className="pt-4">
                <Button
                  variant="outline"
                  disabled={loadingMore}
                  onClick={async () => {
                    setLoadingMore(true);
                    await loadRecords(nextCursor);
                    setLoadingMore(false);
                  }}
                >
                  {loadingMore && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Load more
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Only the anchoring identifiers are public: no documents, amounts or
          personal data are published here. A subscriber appears once it enables
          blockchain records in its own settings.
        </p>
      </div>
    </main>
  );
}
