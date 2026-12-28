import { and, count, eq, isNull, sql } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  files,
  memories,
  personas,
  subscriptions,
  usageEvents,
} from "../../db/schema.js";
import {
  type EvaluatedMeter,
  type MeterId,
  PLANS,
  type PlanId,
  evaluateThresholdStatus,
  getMeterMeta,
  getPlanLimitForMeter,
} from "../../config/plans.js";
import { QuotaExceededError } from "../../lib/errors.js";
import type { MetricsRegistry } from "../../lib/metrics.js";

export function currentPeriodMonth(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatRenewalDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export class MeteringService {
  constructor(private readonly metrics: MetricsRegistry) {}

  async ensureSubscription(db: AppDatabase, userId: string) {
    const existing = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);
    if (existing[0]) return existing[0];

    const start = new Date();
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 2));
    const [created] = await db
      .insert(subscriptions)
      .values({
        userId,
        planId: "free",
        status: "active",
        currentPeriodStart: start,
        currentPeriodEnd: end,
        cancelAtPeriodEnd: false,
      })
      .onConflictDoNothing()
      .returning();

    if (created) return created;
    const [retried] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);
    return retried;
  }

  async getUsageSnapshot(db: AppDatabase, userId: string): Promise<{
    planId: PlanId;
    subscription: typeof subscriptions.$inferSelect;
    meters: EvaluatedMeter[];
    byId: Record<MeterId, EvaluatedMeter>;
  }> {
    const sub = await this.ensureSubscription(db, userId);
    const planId: PlanId = sub.planId === "pro" ? "pro" : "free";
    const period = currentPeriodMonth();
    const resetLabel = formatShortDate(sub.currentPeriodEnd);

    const [msgRow] = await db
      .select({ total: sql<number>`coalesce(sum(${usageEvents.quantity}), 0)` })
      .from(usageEvents)
      .where(
        and(
          eq(usageEvents.ownerId, userId),
          eq(usageEvents.periodMonth, period),
          eq(usageEvents.kind, "message")
        )
      );

    const [voiceRow] = await db
      .select({ total: sql<number>`coalesce(sum(${usageEvents.quantity}), 0)` })
      .from(usageEvents)
      .where(
        and(
          eq(usageEvents.ownerId, userId),
          eq(usageEvents.periodMonth, period),
          eq(usageEvents.kind, "voice_minute")
        )
      );

    const [personaRow] = await db
      .select({ total: count() })
      .from(personas)
      .where(and(eq(personas.ownerId, userId), isNull(personas.archivedAt)));

    const [memoryRow] = await db
      .select({
        totalBytes: sql<number>`coalesce(sum(octet_length(${memories.content}) + 6144), 0)`,
      })
      .from(memories)
      .where(eq(memories.ownerId, userId));

    const [fileRow] = await db
      .select({ total: count() })
      .from(files)
      .where(eq(files.ownerId, userId));

    const memoryBytes = Number(memoryRow?.totalBytes ?? 0);
    const memoryMbExact = memoryBytes / (1024 * 1024);
    const memoryDisplay =
      memoryBytes === 0
        ? "0 KB"
        : memoryBytes < 1024 * 1024
          ? `${(memoryBytes / 1024).toFixed(1)} KB`
          : `${memoryMbExact.toFixed(2)} MB`;

    const rawValues: Record<MeterId, number> = {
      messages: Math.round(Number(msgRow?.total ?? 0)),
      voice: Math.round(Number(voiceRow?.total ?? 0)),
      personas: Number(personaRow?.total ?? 0),
      memory: Number(memoryMbExact.toFixed(3)),
      files: Number(fileRow?.total ?? 0),
    };

    const order: MeterId[] = ["messages", "voice", "personas", "memory", "files"];
    const meters: EvaluatedMeter[] = order.map((id) => {
      const used = rawValues[id];
      const limit = getPlanLimitForMeter(planId, id);
      const { percent, thresholdStatus } = evaluateThresholdStatus(used, limit);
      const meta = getMeterMeta(id, resetLabel);
      return {
        id,
        label: meta.label,
        used,
        limit,
        ...(meta.unit ? { unit: meta.unit } : {}),
        ...(id === "memory" ? { usedBytes: memoryBytes, displayUsed: memoryDisplay } : {}),
        percent,
        thresholdStatus,
        caption: meta.caption,
      };
    });

    const byId = Object.fromEntries(meters.map((m) => [m.id, m])) as Record<MeterId, EvaluatedMeter>;
    return { planId, subscription: sub, meters, byId };
  }

  async assertWithinQuota(
    db: AppDatabase,
    userId: string,
    meter: MeterId,
    increment = 1
  ): Promise<{ planId: PlanId; meter: EvaluatedMeter }> {
    const snap = await this.getUsageSnapshot(db, userId);
    const current = snap.byId[meter];
    if (current.used >= current.limit || current.used + increment > current.limit) {
      throw new QuotaExceededError(meter, current.limit, PLANS[snap.planId].displayName);
    }
    return { planId: snap.planId, meter: current };
  }

  async recordUsage(
    db: AppDatabase,
    params: {
      userId: string;
      personaId?: string | null;
      kind: "message" | "voice_minute" | "tts_chars" | "stt_seconds" | "embedding" | "storage";
      quantity: number;
      provider: string;
      model?: string | null;
      costMicroUsd?: number;
      promptTokens?: number;
      completionTokens?: number;
    }
  ): Promise<void> {
    await db.insert(usageEvents).values({
      ownerId: params.userId,
      personaId: params.personaId ?? null,
      kind: params.kind,
      quantity: params.quantity,
      provider: params.provider,
      model: params.model ?? null,
      costMicroUsd: params.costMicroUsd ?? 0,
      periodMonth: currentPeriodMonth(),
    });

    if (params.promptTokens || params.completionTokens) {
      this.metrics.aiCallsTotal += 1;
      this.metrics.aiTokensPromptTotal += params.promptTokens ?? 0;
      this.metrics.aiTokensCompletionTotal += params.completionTokens ?? 0;
    }
  }
}
