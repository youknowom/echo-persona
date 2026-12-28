import { and, desc, eq, isNull, lt } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  activityEvents,
  conversations,
  memories,
  messages,
  personaSouls,
  personas,
} from "../../db/schema.js";
import { ProviderRateLimitError, type AiProviders } from "../ai/providers.js";
import type { PromptBuilder } from "../ai/promptBuilder.js";
import { MeteringService } from "../billing/meteringService.js";
import { MemoryService, formatUiTime } from "../memory/memoryService.js";
import type { QueueBus } from "../queue/queueBus.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import { formatDateGroup } from "../personas/personaService.js";

export interface ChatMessageDto {
  id: string;
  sender: "user" | "persona";
  text: string;
  timestamp: string;
  dateGroup?: "Today" | "Yesterday";
  isProactive?: boolean;
  recalledMemory?: string;
  recalledSource?: string;
  recalledCount?: number;
  recalledMemories?: Array<{
    id: string;
    content: string;
    source: string;
  }>;
  reactions?: string[];
  replyTo?: {
    id: string;
    sender: "user" | "persona";
    text: string;
  };
  voiceNote?: {
    duration: string;
    waveform: number[];
  };
}

export class ChatService {
  constructor(
    private readonly ai: AiProviders,
    private readonly prompts: PromptBuilder,
    private readonly memoryService: MemoryService,
    private readonly metering: MeteringService,
    private readonly queueBus: QueueBus
  ) {}

  private async ensureConversation(db: AppDatabase, userId: string, personaId: string) {
    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    const [existing] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.ownerId, userId), eq(conversations.personaId, personaId)))
      .limit(1);
    if (existing) return { persona, conversation: existing };

    const [created] = await db
      .insert(conversations)
      .values({ ownerId: userId, personaId, unreadCount: 0 })
      .returning();
    return { persona, conversation: created };
  }

  async listConversations(db: AppDatabase, userId: string) {
    const rows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.ownerId, userId))
      .orderBy(desc(conversations.lastMessageAt));
    return rows;
  }

  async getMessages(
    db: AppDatabase,
    userId: string,
    personaId: string,
    params?: { cursor?: string; limit?: number }
  ) {
    const { conversation } = await this.ensureConversation(db, userId, personaId);
    const limit = Math.min(100, Math.max(1, params?.limit ?? 40));

    // Mark unread cleared and persona messages read when thread opened
    await db
      .update(conversations)
      .set({ unreadCount: 0 })
      .where(eq(conversations.id, conversation.id));
    await db
      .update(messages)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(messages.conversationId, conversation.id),
          eq(messages.ownerId, userId),
          isNull(messages.readAt)
        )
      );

    let cursorDate: Date | null = null;
    if (params?.cursor) {
      const [cursorMsg] = await db
        .select({ createdAt: messages.createdAt })
        .from(messages)
        .where(and(eq(messages.id, params.cursor), eq(messages.ownerId, userId)))
        .limit(1);
      cursorDate = cursorMsg?.createdAt ?? null;
    }

    const rawRows = await db
      .select()
      .from(messages)
      .where(
        cursorDate
          ? and(
              eq(messages.conversationId, conversation.id),
              eq(messages.ownerId, userId),
              lt(messages.createdAt, cursorDate)
            )
          : and(
              eq(messages.conversationId, conversation.id),
              eq(messages.ownerId, userId)
            )
      )
      .orderBy(desc(messages.createdAt))
      .limit(limit + 1);

    const hasMore = rawRows.length > limit;
    const pageRows = rawRows.slice(0, limit).reverse();

    return {
      conversationId: conversation.id,
      hasMore,
      nextCursor: hasMore ? pageRows[0]?.id ?? null : null,
      messages: pageRows.map((m) => this.serializeMessage(m)),
    };
  }

  public serializeMessage(m: typeof messages.$inferSelect): ChatMessageDto {
    return {
      id: m.id,
      sender: m.sender as "user" | "persona",
      text: m.content,
      timestamp: formatUiTime(m.createdAt),
      dateGroup: formatDateGroup(m.createdAt),
      ...(m.isProactive ? { isProactive: true } : {}),
      ...(m.recalledMemory ? { recalledMemory: m.recalledMemory } : {}),
      ...(m.recalledSource ? { recalledSource: m.recalledSource } : {}),
      ...(m.recalledMemoryIds && m.recalledMemoryIds.length > 0
        ? { recalledCount: m.recalledMemoryIds.length }
        : m.recalledMemory
          ? { recalledCount: 1 }
          : {}),
      ...(m.reactions.length > 0 ? { reactions: m.reactions } : {}),
      ...(m.replyToSnapshot ? { replyTo: m.replyToSnapshot } : {}),
      ...(m.type === "voice"
        ? {
            voiceNote: {
              duration: m.voiceDuration ?? "0:08",
              waveform: m.voiceWaveform ?? [30, 58, 42, 82, 64, 48, 74, 52],
            },
          }
        : {}),
    };
  }

  async sendMessageAndStreamReply(
    db: AppDatabase,
    params: {
      userId: string;
      personaId: string;
      content: string;
      asVoiceNote?: boolean;
      voiceDuration?: string;
      voiceWaveform?: number[];
      audioAssetKey?: string | null;
      transcript?: string | null;
      replyToId?: string;
      onToken?: (delta: string, fullText: string) => void | Promise<void>;
    }
  ) {
    const cleanContent = params.content.trim();
    if (!cleanContent && !params.asVoiceNote) {
      throw new ValidationError("Message text cannot be empty");
    }

    const { persona, conversation } = await this.ensureConversation(
      db,
      params.userId,
      params.personaId
    );

    // Transactional quota enforcement + persistence of user message & usage increment
    const { userMsg, quotaMeter } = await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      const quota = await this.metering.assertWithinQuota(
        txDb,
        params.userId,
        "messages",
        1
      );

      let replySnapshot = null;
      if (params.replyToId) {
        const [refMsg] = await txDb
          .select()
          .from(messages)
          .where(
            and(
              eq(messages.id, params.replyToId),
              eq(messages.ownerId, params.userId),
              eq(messages.personaId, params.personaId)
            )
          )
          .limit(1);
        if (refMsg) {
          replySnapshot = {
            id: refMsg.id,
            sender: refMsg.sender as "user" | "persona",
            text: refMsg.content || refMsg.transcript || "Voice note",
          };
        }
      }

      const [inserted] = await txDb
        .insert(messages)
        .values({
          conversationId: conversation.id,
          ownerId: params.userId,
          personaId: params.personaId,
          sender: "user",
          type: params.asVoiceNote ? "voice" : "text",
          content: params.asVoiceNote ? params.transcript ?? cleanContent : cleanContent,
          audioAssetKey: params.audioAssetKey ?? null,
          transcript: params.transcript ?? null,
          voiceDuration: params.asVoiceNote ? params.voiceDuration ?? "0:08" : null,
          voiceWaveform: params.asVoiceNote
            ? params.voiceWaveform ?? [30, 58, 42, 82, 64, 48, 74, 52]
            : null,
          replyToMessageId: params.replyToId ?? null,
          replyToSnapshot: replySnapshot,
          readAt: new Date(),
        })
        .returning();

      await txDb
        .update(conversations)
        .set({ lastMessageAt: new Date(), unreadCount: 0 })
        .where(eq(conversations.id, conversation.id));

      await this.metering.recordUsage(txDb, {
        userId: params.userId,
        personaId: params.personaId,
        kind: "message",
        quantity: 1,
        provider: "core",
      });

      return { userMsg: inserted, quotaMeter: quota.meter };
    });

    if (quotaMeter.percent + 1 >= 80) {
      await this.queueBus.publishToUser(params.userId, "usage:warning", {
        meterId: "messages",
        percent: Math.min(100, quotaMeter.percent + 1),
        status: quotaMeter.percent + 1 >= 100 ? "red" : "amber",
      });
    }

    // Retrieve top memories (owner+persona scoped; cross-persona OFF by default)
    const userQueryText = params.transcript || cleanContent || "voice note check-in";
    const recalled = await this.memoryService.retrieveForPrompt(db, {
      userId: params.userId,
      personaId: params.personaId,
      queryText: userQueryText,
      limit: 6,
    });

    const recentRows = await db
      .select({ sender: messages.sender, content: messages.content })
      .from(messages)
      .where(eq(messages.conversationId, conversation.id))
      .orderBy(desc(messages.createdAt))
      .limit(15);

    const recentWindow = recentRows
      .reverse()
      .filter((r) => r.content.trim().length > 0)
      .slice(0, -1)
      .map((r) => ({
        sender: r.sender as "user" | "persona",
        content: r.content,
      }));

    const [latestSoul] = await db
      .select()
      .from(personaSouls)
      .where(and(eq(personaSouls.ownerId, params.userId), eq(personaSouls.personaId, params.personaId)))
      .orderBy(desc(personaSouls.version))
      .limit(1);

    const promptMessages = this.prompts.buildConversationMessages({
      persona: {
        name: persona.name,
        relationship: persona.relationship as "partner" | "friend" | "mentor" | "memorial",
        tagline: persona.tagline,
        catchphrase: persona.catchphrase,
        warmth: persona.warmth,
        humor: persona.humor,
        curiosity: persona.curiosity,
        formality: persona.formality,
        skills: persona.skills,
        soulPrompt: latestSoul?.renderedPrompt ?? null,
        systemPromptOverride: persona.systemPromptOverride,
      },
      recalledMemories: recalled,
      recentMessages: recentWindow,
      userMessage: userQueryText,
    });

    await this.queueBus.publishToUser(params.userId, "avatar:state", {
      personaId: params.personaId,
      state: "thinking",
    });

    const startedMs = Date.now();
    let fullReply = "";
    let modelUsed = this.ai.llm.model;
    let promptTokens = 0;
    let completionTokens = 0;
    let costMicroUsd = 0;

    // Retry with backoff + graceful honest failure fallback
    let attemptError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        fullReply = "";
        await this.queueBus.publishToUser(params.userId, "avatar:state", {
          personaId: params.personaId,
          state: "talking",
        });

        const topRecalled = recalled[0];
        const res = await this.ai.llm.streamChatCompletion({
          messages: promptMessages,
          personaName: persona.name,
          relationship: persona.relationship as "partner" | "friend" | "mentor" | "memorial",
          catchphrase: persona.catchphrase,
          recalledMemory: topRecalled?.content,
          onToken: async (delta) => {
            fullReply += delta;
            if (params.onToken) await params.onToken(delta, fullReply);
            await this.queueBus.publishToUser(params.userId, "chat:token", {
              personaId: params.personaId,
              delta,
              fullText: fullReply,
            });
          },
        });
        modelUsed = res.model;
        promptTokens = res.promptTokens;
        completionTokens = res.completionTokens;
        costMicroUsd = res.costMicroUsd;
        attemptError = null;
        break;
      } catch (err) {
        attemptError = err;
        const backoffMs = err instanceof ProviderRateLimitError ? 1000 : 150 * (attempt + 1);
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, backoffMs));
        }
      }
    }

    if (attemptError) {
      if (attemptError instanceof ProviderRateLimitError) {
        fullReply = "thoda ruk jao, free limit hit hua — please try again in a moment.";
        modelUsed = "rate-limit-429";
      } else {
        fullReply =
          "Sorry, I had trouble generating a reply right now. Please try sending that again in a moment.";
        modelUsed = "fallback-error";
      }
    }

    const latencyMs = Date.now() - startedMs;
    const primaryRecalled = recalled[0];

    const [assistantMsg] = await db
      .insert(messages)
      .values({
        conversationId: conversation.id,
        ownerId: params.userId,
        personaId: params.personaId,
        sender: "persona",
        type: "text",
        content: fullReply,
        recalledMemoryIds: recalled.map((r) => r.id),
        recalledMemory: primaryRecalled?.content ?? null,
        recalledSource: primaryRecalled?.source ?? null,
        modelUsed,
        promptTokens,
        completionTokens,
        latencyMs,
        costMicroUsd,
        readAt: new Date(),
      })
      .returning();

    await this.metering.recordUsage(db, {
      userId: params.userId,
      personaId: params.personaId,
      kind: "message",
      quantity: 1,
      provider: this.ai.llm.name,
      model: modelUsed,
      costMicroUsd,
      promptTokens,
      completionTokens,
    });

    const userDto = this.serializeMessage(userMsg);
    const assistantDto: ChatMessageDto = {
      ...this.serializeMessage(assistantMsg),
      ...(recalled.length > 0
        ? {
            recalledCount: recalled.length,
            recalledMemories: recalled.map((r) => ({
              id: r.id,
              content: r.content,
              source: r.source,
            })),
          }
        : {}),
    };

    await this.queueBus.publishToUser(params.userId, "chat:complete", {
      personaId: params.personaId,
      message: assistantDto,
      recalledMemories: recalled,
      telemetry: { modelUsed, promptTokens, completionTokens, latencyMs, costMicroUsd },
    });

    await this.queueBus.publishToUser(params.userId, "avatar:state", {
      personaId: params.personaId,
      state: "idle",
    });

    // Enqueue memory extraction worker for the user message
    if (userQueryText.length >= 10) {
      await this.queueBus.enqueue("memory.extract", {
        userId: params.userId,
        personaId: params.personaId,
        messageId: userMsg.id,
        userContent: userQueryText,
      });
    }

    return {
      userMessage: userDto,
      assistantMessage: assistantDto,
      recalledMemories: recalled,
      telemetry: { modelUsed, promptTokens, completionTokens, latencyMs, costMicroUsd },
    };
  }

  async reactToMessage(
    db: AppDatabase,
    userId: string,
    personaId: string,
    messageId: string,
    emoji: string
  ) {
    const [msg] = await db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.id, messageId),
          eq(messages.personaId, personaId),
          eq(messages.ownerId, userId)
        )
      )
      .limit(1);

    if (!msg) throw new NotFoundError("Message");

    const current = msg.reactions ?? [];
    const next = current.includes(emoji)
      ? current.filter((e) => e !== emoji)
      : [...current, emoji];

    const [updated] = await db
      .update(messages)
      .set({ reactions: next })
      .where(and(eq(messages.id, messageId), eq(messages.ownerId, userId)))
      .returning();

    return this.serializeMessage(updated);
  }

  async sendManualProactiveFollowUp(db: AppDatabase, userId: string, personaId: string) {
    const { persona, conversation } = await this.ensureConversation(db, userId, personaId);
    const [pinnedOrTop] = await db
      .select()
      .from(memories)
      .where(and(eq(memories.ownerId, userId), eq(memories.personaId, personaId)))
      .orderBy(desc(memories.pinned), desc(memories.createdAt))
      .limit(1);

    const text = pinnedOrTop
      ? persona.relationship === "memorial"
        ? `Beta, mujhe yaad aaya: "${pinnedOrTop.content}" — sab theek chal raha hai na?`
        : `Hey—just checking in! Earlier you mentioned "${pinnedOrTop.content}". Kaisa chal raha hai abhi?`
      : `${persona.catchphrase} Just checking how your day is going.`;

    const [msg] = await db
      .insert(messages)
      .values({
        conversationId: conversation.id,
        ownerId: userId,
        personaId,
        sender: "persona",
        type: "text",
        content: text,
        isProactive: true,
        recalledMemoryIds: pinnedOrTop ? [pinnedOrTop.id] : [],
        recalledMemory: pinnedOrTop?.content ?? null,
        recalledSource: pinnedOrTop?.source ?? null,
      })
      .returning();

    await db.insert(activityEvents).values({
      ownerId: userId,
      personaId,
      title: "Sent proactive follow-up",
      subtitle: pinnedOrTop ? `Recalled: ${pinnedOrTop.content}` : "Ambient check-in",
      done: true,
    });

    const dto = this.serializeMessage(msg);
    await this.queueBus.publishToUser(userId, "chat:proactive", {
      personaId,
      message: dto,
    });
    return dto;
  }
}
