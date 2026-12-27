import { and, desc, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  activityEvents,
  conversations,
  exportJobs,
  files,
  invoices,
  memories,
  messages,
  personas,
  proactiveSchedules,
  userSettings,
  users,
  voiceClones,
} from "../../db/schema.js";
import type { ObjectStorage } from "../storage/objectStorage.js";
import type { AiProviders } from "../ai/providers.js";
import type { QueueBus } from "../queue/queueBus.js";
import { recordAudit } from "../audit/auditService.js";
import { MetricsRegistry } from "../../lib/metrics.js";
import { ValidationError } from "../../lib/errors.js";
import { formatUiTime } from "../memory/memoryService.js";

function parseUtcOffsetMinutes(timezoneLabel: string): number {
  if (timezoneLabel.includes("UTC+5:30") || timezoneLabel.includes("Asia/Kolkata")) {
    return 330;
  }
  if (timezoneLabel.includes("PST")) {
    return -480;
  }
  return 0;
}

export function isWithinQuietHours(
  nowUtc: Date,
  timezoneLabel: string,
  quietStartHour: number,
  quietEndHour: number
): boolean {
  const offsetMin = parseUtcOffsetMinutes(timezoneLabel);
  const localMs = nowUtc.getTime() + offsetMin * 60000;
  const localHour = new Date(localMs).getUTCHours();

  if (quietStartHour > quietEndHour) {
    // Overnight window e.g. 23 -> 8
    return localHour >= quietStartHour || localHour < quietEndHour;
  }
  return localHour >= quietStartHour && localHour < quietEndHour;
}

export class LifecycleService {
  constructor(
    private readonly storage: ObjectStorage,
    private readonly ai: AiProviders,
    private readonly queueBus: QueueBus,
    private readonly metrics: MetricsRegistry
  ) {}

  async createExportJob(db: AppDatabase, userId: string, ipAddress?: string) {
    const [job] = await db
      .insert(exportJobs)
      .values({ ownerId: userId, status: "queued" })
      .returning();

    await recordAudit(db, {
      userId,
      action: "privacy.export_requested",
      resourceType: "export_job",
      resourceId: job.id,
      ipAddress,
    });

    await this.queueBus.enqueue("export.archive", {
      userId,
      exportJobId: job.id,
    });

    const [fresh] = await db
      .select()
      .from(exportJobs)
      .where(eq(exportJobs.id, job.id))
      .limit(1);

    const downloadUrl =
      fresh?.storageKey && fresh.status === "completed"
        ? await this.storage.getSignedDownloadUrl({ key: fresh.storageKey, expiresInSeconds: 3600 })
        : null;

    return { ...fresh, downloadUrl };
  }

  async processExportJob(db: AppDatabase, userId: string, exportJobId: string) {
    await db
      .update(exportJobs)
      .set({ status: "processing" })
      .where(and(eq(exportJobs.id, exportJobId), eq(exportJobs.ownerId, userId)));

    try {
      const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      const [settings] = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);
      const ownedPersonas = await db
        .select()
        .from(personas)
        .where(eq(personas.ownerId, userId));
      const ownedMessages = await db
        .select()
        .from(messages)
        .where(eq(messages.ownerId, userId));
      const ownedMemories = await db
        .select()
        .from(memories)
        .where(eq(memories.ownerId, userId));
      const ownedFiles = await db
        .select()
        .from(files)
        .where(eq(files.ownerId, userId));
      const ownedClones = await db
        .select()
        .from(voiceClones)
        .where(eq(voiceClones.ownerId, userId));
      const ownedInvoices = await db
        .select()
        .from(invoices)
        .where(eq(invoices.userId, userId));

      const archive = {
        exportedAt: new Date().toISOString(),
        schemaVersion: "1.0",
        user: user ? { id: user.id, name: user.name, email: user.email } : null,
        settings,
        personas: ownedPersonas,
        memories: ownedMemories.map((m) => ({
          id: m.id,
          personaId: m.personaId,
          type: m.type,
          category: m.category,
          content: m.content,
          importance: m.importance,
          pinned: m.pinned,
          source: m.source,
          createdAt: m.createdAt,
        })),
        messages: ownedMessages.map((m) => ({
          id: m.id,
          personaId: m.personaId,
          sender: m.sender,
          type: m.type,
          content: m.content,
          createdAt: m.createdAt,
        })),
        files: ownedFiles,
        voiceClones: ownedClones,
        invoices: ownedInvoices,
      };

      const key = `users/${userId}/exports/echo-archive-${exportJobId}.json`;
      await this.storage.putObject({
        key,
        body: Buffer.from(JSON.stringify(archive, null, 2), "utf8"),
        contentType: "application/json",
      });

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await db
        .update(exportJobs)
        .set({
          status: "completed",
          storageKey: key,
          expiresAt,
          completedAt: new Date(),
        })
        .where(eq(exportJobs.id, exportJobId));

      this.metrics.exportsTotal += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export failed";
      await db
        .update(exportJobs)
        .set({ status: "failed", errorMessage: msg })
        .where(eq(exportJobs.id, exportJobId));
    }
  }

  async getExportJob(db: AppDatabase, userId: string, exportJobId: string) {
    const [job] = await db
      .select()
      .from(exportJobs)
      .where(and(eq(exportJobs.id, exportJobId), eq(exportJobs.ownerId, userId)))
      .limit(1);
    if (!job) return null;

    const downloadUrl =
      job.status === "completed" && job.storageKey
        ? await this.storage.getSignedDownloadUrl({ key: job.storageKey, expiresInSeconds: 3600 })
        : null;
    return { ...job, downloadUrl };
  }

  async deleteAccount(
    db: AppDatabase,
    userId: string,
    confirmation: string,
    ipAddress?: string
  ): Promise<void> {
    if (confirmation !== "DELETE") {
      throw new ValidationError('Must confirm account deletion with "DELETE"');
    }

    // 1. Upstream provider purge for all cloned voices
    const clones = await db
      .select()
      .from(voiceClones)
      .where(eq(voiceClones.ownerId, userId));
    for (const clone of clones) {
      if (clone.providerVoiceId) {
        await this.ai.voiceClone.deleteClone(clone.providerVoiceId);
      }
    }

    // 2. Object storage complete prefix purge (avatars, voice samples, files, exports)
    await this.storage.deletePrefix(`users/${userId}/`);

    // 3. Hard delete user row (ON DELETE CASCADE purges sessions, settings, personas, messages, memories, files, subscriptions, exports)
    await db.delete(users).where(eq(users.id, userId));

    // 4. Anonymized compliance audit log entry
    await recordAudit(db, {
      userId: null,
      action: "account.deleted_permanently",
      resourceType: "user",
      resourceId: userId,
      metadata: { purgedClonesCount: clones.length },
      ipAddress,
    });

    this.metrics.accountDeletionsTotal += 1;
  }

  async runProactiveSchedulerTick(db: AppDatabase, targetPersonaId?: string): Promise<number> {
    const schedules = await db
      .select()
      .from(proactiveSchedules)
      .where(
        targetPersonaId
          ? and(
              eq(proactiveSchedules.enabled, true),
              eq(proactiveSchedules.personaId, targetPersonaId)
            )
          : eq(proactiveSchedules.enabled, true)
      );

    let sentCount = 0;
    const now = new Date();

    for (const sched of schedules) {
      const [settings] = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, sched.ownerId))
        .limit(1);

      if (settings && !settings.proactiveFollowUps) continue;

      if (
        isWithinQuietHours(
          now,
          settings?.timezone ?? "Asia/Kolkata",
          sched.quietHoursStart,
          sched.quietHoursEnd
        )
      ) {
        continue;
      }

      const [persona] = await db
        .select()
        .from(personas)
        .where(and(eq(personas.id, sched.personaId), isNull(personas.archivedAt)))
        .limit(1);
      if (!persona || !persona.proactiveEnabled) continue;

      if (
        sched.lastSentAt &&
        now.getTime() - sched.lastSentAt.getTime() < Math.floor((24 / Math.max(1, sched.maxPerDay)) * 3600000)
      ) {
        continue;
      }

      const [conv] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.ownerId, sched.ownerId), eq(conversations.personaId, persona.id)))
        .limit(1);
      if (!conv) continue;

      const [topMem] = await db
        .select()
        .from(memories)
        .where(and(eq(memories.ownerId, sched.ownerId), eq(memories.personaId, persona.id)))
        .orderBy(desc(memories.pinned), desc(memories.importance))
        .limit(1);

      const content = topMem
        ? persona.relationship === "memorial"
          ? `Beta, mujhe yaad aaya: "${topMem.content}" — aaj din shanti se guzar raha hai na?`
          : `Hey! Just checking in—earlier you shared "${topMem.content}". How is that going?`
        : `${persona.catchphrase} Thought I'd check in on you.`;

      const [msg] = await db
        .insert(messages)
        .values({
          conversationId: conv.id,
          ownerId: sched.ownerId,
          personaId: persona.id,
          sender: "persona",
          type: "text",
          content,
          isProactive: true,
          recalledMemoryIds: topMem ? [topMem.id] : [],
          recalledMemory: topMem?.content ?? null,
          recalledSource: topMem?.source ?? null,
        })
        .returning();

      await db
        .update(conversations)
        .set({ unreadCount: conv.unreadCount + 1, lastMessageAt: now })
        .where(eq(conversations.id, conv.id));

      await db
        .update(proactiveSchedules)
        .set({
          lastSentAt: now,
          nextRunAt: new Date(now.getTime() + 12 * 3600000),
        })
        .where(eq(proactiveSchedules.id, sched.id));

      await db.insert(activityEvents).values({
        ownerId: sched.ownerId,
        personaId: persona.id,
        title: "Scheduled proactive check-in",
        subtitle: topMem ? `Recalled: ${topMem.content}` : "Periodic companion nudge",
        done: true,
      });

      await recordAudit(db, {
        userId: sched.ownerId,
        action: "proactive.message_sent",
        resourceType: "message",
        resourceId: msg.id,
        metadata: { personaId: persona.id, recalledMemoryId: topMem?.id ?? null },
      });

      await this.queueBus.publishToUser(sched.ownerId, "chat:proactive", {
        personaId: persona.id,
        message: {
          id: msg.id,
          sender: "persona",
          text: msg.content,
          timestamp: formatUiTime(msg.createdAt),
          dateGroup: "Today",
          isProactive: true,
          ...(msg.recalledMemory ? { recalledMemory: msg.recalledMemory } : {}),
          ...(msg.recalledSource ? { recalledSource: msg.recalledSource } : {}),
        },
      });

      sentCount += 1;
    }

    return sentCount;
  }
}
