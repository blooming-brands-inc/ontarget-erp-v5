import { db } from "@/lib/db";
import type { OutboxJob } from "@prisma/client";

export type OutboxJobType = "HEDERA_ANCHOR" | string;

export async function enqueueOutboxJob(
  type: OutboxJobType,
  payload: object,
  runAt?: Date
): Promise<OutboxJob> {
  return db.outboxJob.create({
    data: {
      type,
      payload: payload as any,
      runAt: runAt || null,
    },
  });
}

export async function getPendingJobs(limit = 10): Promise<OutboxJob[]> {
  const now = new Date();
  return db.outboxJob.findMany({
    where: {
      status: "PENDING",
      OR: [{ runAt: null }, { runAt: { lte: now } }],
    },
    orderBy: { runAt: "asc" },
    take: limit,
  });
}

export async function markJobInProgress(
  id: string,
  lockId: string
): Promise<OutboxJob | null> {
  // Claim the job only while it is still PENDING. Two workers that read the
  // same row must not both run it (a Hedera anchor costs money twice).
  const claimed = await db.outboxJob.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "IN_PROGRESS", lockedAt: new Date(), lockId },
  });

  if (claimed.count === 0) return null;

  return db.outboxJob.findUnique({ where: { id } });
}

export async function markJobCompleted(id: string): Promise<OutboxJob> {
  return db.outboxJob.update({
    where: { id },
    data: { status: "COMPLETED" },
  });
}

export async function markJobFailed(
  id: string,
  error: any,
  scheduleRetry: Date | null
): Promise<OutboxJob> {
  const attemptsInc = await db.outboxJob.update({
    where: { id },
    data: {
      attempts: { increment: 1 },
      lastError: String(error?.message || error),
      status: scheduleRetry ? "PENDING" : "FAILED",
      runAt: scheduleRetry,
    },
  });
  return attemptsInc;
}
