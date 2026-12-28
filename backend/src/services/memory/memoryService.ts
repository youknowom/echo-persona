import { and, desc, eq, ilike, inArray } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  activityEvents,
  memories,
  memoryConsolidations,
  personas,
  userSettings,
} from "../../db/schema.js";
import type { AiProviders } from "../ai/providers.js";
import type { PromptBuilder, RetrievedMemoryContext } from "../ai/promptBuilder.js";
import { MeteringService } from "../billing/meteringService.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import { recordAudit } from "../audit/auditService.js";

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export function scoreMemoryCandidate(params: {
  cosine: number;
  importance: number;
  pinned: boolean;
  createdAt: Date;
  now?: Date;
}): number {
  const nowMs = (params.now ?? new Date()).getTime();
  const ageDays = Math.max(0, (nowMs - params.createdAt.getTime()) / (1000 * 60 * 60 * 24));
  const recencyDecay = Math.exp(-ageDays / 30); // halves roughly every ~21 days
  const pinnedBoost = params.pinned ? 0.35 : 0;
  return (
    params.cosine * 0.65 +
    params.importance * 0.2 +
    recencyDecay * 0.15 +
    pinnedBoost
  );
}

export function formatUiTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatRelativeMemoryDate(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return "Just now";
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

export class MemoryService {
  constructor(
    private readonly ai: AiProviders,
    private readonly prompts: PromptBuilder,
    private readonly metering: MeteringService
  ) {}

  async createMemory(
    db: AppDatabase,
    params: {
      userId: string;
      personaId: string;
      content: string;
      category?: "preference" | "event" | "person" | "habit";
      type?: "episodic" | "semantic" | "emotional" | "relational" | "procedural" | "preference";
      importance?: number;
      importanceScore?: number;
      emotionTag?: string | null;
      isConsolidated?: boolean;
      pinned?: boolean;
      source?: string;
      sourceMessageId?: string | null;
      sourceFileId?: string | null;
      dedupeThreshold?: number;
    }
  ): Promise<{ memory: typeof memories.$inferSelect; deduplicated: boolean }> {
    const clean = params.content.trim();
    if (!clean) {
      throw new ValidationError("Memory content cannot be empty");
    }

    const [persona] = await db
      .select({ id: personas.id })
      .from(personas)
      .where(and(eq(personas.id, params.personaId), eq(personas.ownerId, params.userId)))
      .limit(1);
    if (!persona) {
      throw new NotFoundError("Persona");
    }

    const emb = await this.ai.embedding.embed(clean);
    await this.metering.recordUsage(db, {
      userId: params.userId,
      personaId: params.personaId,
      kind: "embedding",
      quantity: emb.tokens,
      provider: this.ai.embedding.name,
      model: this.ai.embedding.model,
      costMicroUsd: emb.costMicroUsd,
    });

    // Deduplicate against existing memories on this persona
    const threshold = params.dedupeThreshold ?? 0.88;
    const existing = await db
      .select()
      .from(memories)
      .where(and(eq(memories.ownerId, params.userId), eq(memories.personaId, params.personaId)));

    for (const row of existing) {
      if (row.content.trim().toLowerCase() === clean.toLowerCase()) {
        return { memory: row, deduplicated: true };
      }
      if (Array.isArray(row.embedding) && row.embedding.length === emb.vector.length) {
        const sim = cosineSimilarity(row.embedding, emb.vector);
        if (sim >= threshold) {
          return { memory: row, deduplicated: true };
        }
      }
    }

    const score =
      params.importanceScore !== undefined
        ? Math.round(Math.min(10, Math.max(1, params.importanceScore)))
        : Math.round(Math.min(10, Math.max(1, (params.importance ?? 0.65) * 10)));

    const [created] = await db
      .insert(memories)
      .values({
        ownerId: params.userId,
        personaId: params.personaId,
        type: params.type ?? "episodic",
        category: params.category ?? "event",
        content: clean,
        embedding: emb.vector,
        importance: params.importance ?? Number((score / 10).toFixed(2)),
        importanceScore: score,
        emotionTag: params.emotionTag ?? null,
        isConsolidated: params.isConsolidated ?? false,
        pinned: params.pinned ?? false,
        source: params.source ?? "Chat • Just now",
        sourceMessageId: params.sourceMessageId ?? null,
        sourceFileId: params.sourceFileId ?? null,
      })
      .returning();

    await db.insert(activityEvents).values({
      ownerId: params.userId,
      personaId: params.personaId,
      title: "Saved new memory",
      subtitle: clean,
      done: true,
    });

    return { memory: created, deduplicated: false };
  }

  async retrieveForPrompt(
    db: AppDatabase,
    params: {
      userId: string;
      personaId: string;
      queryText: string;
      limit?: number;
    }
  ): Promise<RetrievedMemoryContext[]> {
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, params.userId))
      .limit(1);

    const disabledSet = new Set(settings?.disabledPersonaIds ?? []);
    if (disabledSet.has(params.personaId)) {
      return [];
    }

    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, params.personaId), eq(personas.ownerId, params.userId)))
      .limit(1);
    if (!persona || !persona.memoryEnabled) {
      return [];
    }

    const emb = await this.ai.embedding.embed(params.queryText);

    // Scope strictly to owner; cross-persona OFF by default unless user explicitly opted in
    const allowCrossPersona = settings?.crossPersonaMemory === true;
    const candidates = await db
      .select()
      .from(memories)
      .where(
        allowCrossPersona
          ? eq(memories.ownerId, params.userId)
          : and(eq(memories.ownerId, params.userId), eq(memories.personaId, params.personaId))
      );

    const filtered = candidates.filter((m) => !disabledSet.has(m.personaId));
    if (filtered.length === 0) return [];

    const scored = filtered
      .map((m) => {
        const cosine =
          Array.isArray(m.embedding) && m.embedding.length === emb.vector.length
            ? cosineSimilarity(m.embedding, emb.vector)
            : 0;
        const score = scoreMemoryCandidate({
          cosine,
          importance: m.importance,
          pinned: m.pinned,
          createdAt: m.createdAt,
        });
        return { item: m, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, params.limit ?? 6);

    if (scored.length > 0) {
      await db
        .update(memories)
        .set({ lastRecalledAt: new Date() })
        .where(
          inArray(
            memories.id,
            scored.map((s) => s.item.id)
          )
        );
    }

    return scored.map((s) => ({
      id: s.item.id,
      content: s.item.content,
      source: s.item.source,
      pinned: s.item.pinned,
      score: s.score,
    }));
  }

  async extractFromConversationTurn(
    db: AppDatabase,
    params: {
      userId: string;
      personaId: string;
      messageId: string;
      userContent: string;
    }
  ): Promise<{ skipped: boolean; created: number }> {
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, params.userId))
      .limit(1);

    if (settings && !settings.rememberNewConversations) {
      return { skipped: true, created: 0 };
    }
    if (settings?.disabledPersonaIds?.includes(params.personaId)) {
      return { skipped: true, created: 0 };
    }

    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, params.personaId), eq(personas.ownerId, params.userId)))
      .limit(1);

    if (!persona || !persona.memoryEnabled) {
      return { skipped: true, created: 0 };
    }

    const extracted = await this.ai.llm.extractJsonMemories({
      prompt: this.prompts.getExtractorPrompt(),
      userMessage: params.userContent,
    });

    await this.metering.recordUsage(db, {
      userId: params.userId,
      personaId: params.personaId,
      kind: "embedding",
      quantity: extracted.promptTokens + extracted.completionTokens,
      provider: this.ai.llm.name,
      model: this.ai.llm.model,
      promptTokens: extracted.promptTokens,
      completionTokens: extracted.completionTokens,
    });

    let createdCount = 0;
    const nowTime = formatUiTime(new Date());
    for (const candidate of extracted.items) {
      const res = await this.createMemory(db, {
        userId: params.userId,
        personaId: params.personaId,
        content: candidate.content,
        category: candidate.category,
        type: candidate.type,
        importance: candidate.importance,
        importanceScore: candidate.importanceScore,
        emotionTag: candidate.emotionTag,
        source: `Chat • ${nowTime}`,
        sourceMessageId: params.messageId,
      });
      if (!res.deduplicated) createdCount += 1;
    }

    return { skipped: false, created: createdCount };
  }

  async listMemories(
    db: AppDatabase,
    userId: string,
    personaId: string,
    query?: string
  ) {
    const [persona] = await db
      .select({ id: personas.id })
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) {
      throw new NotFoundError("Persona");
    }

    const baseRows = await db
      .select()
      .from(memories)
      .where(
        query?.trim()
          ? and(
              eq(memories.ownerId, userId),
              eq(memories.personaId, personaId),
              ilike(memories.content, `%${query.trim()}%`)
            )
          : and(eq(memories.ownerId, userId), eq(memories.personaId, personaId))
      )
      .orderBy(desc(memories.pinned), desc(memories.createdAt));

    return baseRows.map((m) => ({
      id: m.id,
      content: m.content,
      category: m.category as "preference" | "event" | "person" | "habit",
      type: m.type,
      importance: m.importance,
      importanceScore: m.importanceScore ?? Math.round(m.importance * 10),
      emotionTag: m.emotionTag ?? undefined,
      isConsolidated: m.isConsolidated ?? false,
      source: m.source,
      createdAt: formatRelativeMemoryDate(m.createdAt),
      pinned: m.pinned,
    }));
  }

  async consolidateMemories(db: AppDatabase, userId: string, personaId: string) {
    const [persona] = await db
      .select({ id: personas.id, name: personas.name })
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    const rows = await db
      .select()
      .from(memories)
      .where(and(eq(memories.ownerId, userId), eq(memories.personaId, personaId)))
      .orderBy(desc(memories.createdAt));

    if (rows.length < 2) {
      const [record] = await db
        .insert(memoryConsolidations)
        .values({
          ownerId: userId,
          personaId,
          summary:
            rows.length === 0
              ? "No memories yet to consolidate."
              : "1 memory stored — add more conversations to form deeper patterns.",
          mergedCount: 0,
          decayedCount: 0,
          promotedCount: 0,
        })
        .returning();
      return { consolidation: record, createdMemory: null };
    }

    // Decay stale low-importance unpinned memories
    let decayedCount = 0;
    const nowMs = Date.now();
    for (const r of rows) {
      const ageDays = (nowMs - r.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (!r.pinned && !r.isConsolidated && ageDays > 14 && r.importance < 0.5) {
        const nextImp = Math.max(0.1, Number((r.importance - 0.1).toFixed(2)));
        await db
          .update(memories)
          .set({ importance: nextImp, importanceScore: Math.max(1, Math.round(nextImp * 10)) })
          .where(eq(memories.id, r.id));
        decayedCount += 1;
      }
    }

    // Synthesize a consolidated understanding from top memories
    const sourceFacts = rows.slice(0, 12).map((r) => `[${r.type}] ${r.content}`).join("\n");
    let insightText = "";
    try {
      const out = await this.ai.llm.streamChatCompletion({
        messages: [
          {
            role: "system",
            content:
              "You are a memory consolidation engine. Synthesize 1 concise higher-level understanding sentence (max 28 words) connecting the user's preferences, emotions, or patterns. Return ONLY that sentence.",
          },
          { role: "user", content: sourceFacts },
        ],
        personaName: persona.name,
        relationship: "friend",
        catchphrase: "",
        onToken: () => {},
      });
      insightText = out.text.trim();
    } catch {
      insightText = "";
    }

    if (!insightText || insightText.length < 10) {
      const topTwo = rows.slice(0, 2).map((r) => r.content).join("; ");
      insightText = `Core understanding: ${topTwo}`.slice(0, 240);
    }

    const { memory: createdMemory } = await this.createMemory(db, {
      userId,
      personaId,
      content: insightText,
      type: "emotional",
      category: "habit",
      importance: 0.9,
      importanceScore: 9,
      emotionTag: "insight",
      isConsolidated: true,
      pinned: false,
      source: "Consolidation",
      dedupeThreshold: 0.95,
    });

    const summary = `Merged ${Math.min(rows.length, 12)} memories into 1 consolidated insight; decayed ${decayedCount} stale low-importance memories.`;
    const [record] = await db
      .insert(memoryConsolidations)
      .values({
        ownerId: userId,
        personaId,
        summary,
        mergedCount: Math.min(rows.length, 12),
        decayedCount,
        promotedCount: 1,
      })
      .returning();

    return { consolidation: record, createdMemory };
  }

  async listConsolidations(db: AppDatabase, userId: string, personaId: string) {
    return db
      .select()
      .from(memoryConsolidations)
      .where(
        and(
          eq(memoryConsolidations.ownerId, userId),
          eq(memoryConsolidations.personaId, personaId)
        )
      )
      .orderBy(desc(memoryConsolidations.createdAt))
      .limit(10);
  }

  async updateMemory(
    db: AppDatabase,
    userId: string,
    personaId: string,
    memoryId: string,
    patch: { content?: string; pinned?: boolean }
  ) {
    const [existing] = await db
      .select()
      .from(memories)
      .where(
        and(
          eq(memories.id, memoryId),
          eq(memories.personaId, personaId),
          eq(memories.ownerId, userId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Memory");
    }

    let nextEmbedding = existing.embedding;
    if (patch.content && patch.content.trim() !== existing.content) {
      const emb = await this.ai.embedding.embed(patch.content.trim());
      nextEmbedding = emb.vector;
    }

    const [updated] = await db
      .update(memories)
      .set({
        content: patch.content ? patch.content.trim() : existing.content,
        pinned: patch.pinned !== undefined ? patch.pinned : existing.pinned,
        embedding: nextEmbedding,
        updatedAt: new Date(),
      })
      .where(and(eq(memories.id, memoryId), eq(memories.ownerId, userId)))
      .returning();

    return {
      id: updated.id,
      content: updated.content,
      category: updated.category,
      source: updated.source,
      createdAt: formatRelativeMemoryDate(updated.createdAt),
      pinned: updated.pinned,
    };
  }

  async deleteMemory(
    db: AppDatabase,
    userId: string,
    personaId: string,
    memoryId: string,
    ipAddress?: string
  ): Promise<void> {
    const [deleted] = await db
      .delete(memories)
      .where(
        and(
          eq(memories.id, memoryId),
          eq(memories.personaId, personaId),
          eq(memories.ownerId, userId)
        )
      )
      .returning();

    if (!deleted) {
      throw new NotFoundError("Memory");
    }

    await recordAudit(db, {
      userId,
      action: "memory.deleted",
      resourceType: "memory",
      resourceId: memoryId,
      metadata: { personaId },
      ipAddress,
    });
  }

  async deleteAllUserMemories(
    db: AppDatabase,
    userId: string,
    confirmation: string,
    ipAddress?: string
  ): Promise<number> {
    if (confirmation !== "DELETE") {
      throw new ValidationError('Must pass confirmation: "DELETE"');
    }

    const deleted = await db
      .delete(memories)
      .where(eq(memories.ownerId, userId))
      .returning({ id: memories.id });

    await recordAudit(db, {
      userId,
      action: "memory.deleted_all",
      resourceType: "memory",
      metadata: { count: deleted.length },
      ipAddress,
    });

    return deleted.length;
  }

  async getOverview(db: AppDatabase, userId: string) {
    const ownedPersonas = await db
      .select()
      .from(personas)
      .where(eq(personas.ownerId, userId));
    const ownedMemories = await db
      .select()
      .from(memories)
      .where(eq(memories.ownerId, userId));
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    const disabledSet = new Set(settings?.disabledPersonaIds ?? []);
    const totalBytes = ownedMemories.reduce(
      (sum, m) => sum + m.content.length + 6144,
      0
    );

    const perPersona = ownedPersonas.map((p) => {
      const pMems = ownedMemories.filter((m) => m.personaId === p.id);
      return {
        personaId: p.id,
        name: p.name,
        avatarUrl: p.avatarUrl,
        memoryCount: pMems.length,
        enabled: p.memoryEnabled && !disabledSet.has(p.id),
        lastUpdated:
          pMems.length > 0
            ? formatRelativeMemoryDate(
                pMems.reduce((a, b) => (a.updatedAt > b.updatedAt ? a : b)).updatedAt
              )
            : "Never",
      };
    });

    return {
      totalMemories: ownedMemories.length,
      totalSizeMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      enabledPersonasCount: perPersona.filter((p) => p.enabled).length,
      perPersona,
    };
  }
}
