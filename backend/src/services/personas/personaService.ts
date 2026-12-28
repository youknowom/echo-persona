import { and, desc, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  activityEvents,
  conversations,
  files,
  memories,
  messages,
  personaAssets,
  personaSouls,
  personas,
  proactiveSchedules,
  usageEvents,
  userSettings,
  voiceClones,
  type AppearanceJson,
} from "../../db/schema.js";
import { PLANS, type PlanId } from "../../config/plans.js";
import { MeteringService, currentPeriodMonth } from "../billing/meteringService.js";
import type { ObjectStorage } from "../storage/objectStorage.js";
import { stripImageMetadata, validateUploadMetadata, type VirusScanner } from "../../lib/uploadSecurity.js";
import { ConsentRequiredError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { recordAudit } from "../audit/auditService.js";
import { formatRelativeMemoryDate, formatUiTime } from "../memory/memoryService.js";
import type { ChatMessageDto } from "../chat/chatService.js";
import {
  buildDefaultSoul,
  generateCharacterGreeting,
  renderSoulPrompt,
  soulDocumentSchema,
  type SoulDocument,
} from "../soul/soulService.js";

const RELATIONSHIP_DEFAULTS: Record<
  "partner" | "friend" | "mentor" | "memorial",
  { accentColor: string; bubbleGradient: string; defaultLabel: string }
> = {
  partner: {
    accentColor: "#E8A0B4",
    bubbleGradient: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
    defaultLabel: "Partner",
  },
  friend: {
    accentColor: "#FBBF24",
    bubbleGradient: "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
    defaultLabel: "Friend",
  },
  mentor: {
    accentColor: "#A78BFA",
    bubbleGradient: "linear-gradient(135deg, #5F439E 0%, #48317C 100%)",
    defaultLabel: "Mentor",
  },
  memorial: {
    accentColor: "#5EEAD4",
    bubbleGradient: "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
    defaultLabel: "Memorial",
  },
};

export function formatDateGroup(date: Date): "Today" | "Yesterday" {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const itemUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return todayUtc - itemUtc >= 86400000 ? "Yesterday" : "Today";
}

export class PersonaService {
  constructor(
    private readonly metering: MeteringService,
    private readonly storage: ObjectStorage,
    private readonly scanner: VirusScanner
  ) {}

  async listHydratedPersonas(db: AppDatabase, userId: string, includeArchived = false) {
    const personaRows = await db
      .select()
      .from(personas)
      .where(
        includeArchived
          ? eq(personas.ownerId, userId)
          : and(eq(personas.ownerId, userId), isNull(personas.archivedAt))
      )
      .orderBy(desc(personas.createdAt));

    if (personaRows.length === 0) return [];

    const snap = await this.metering.getUsageSnapshot(db, userId);
    const voiceLimit = PLANS[snap.planId].limits.voiceMinutesPerMonth;
    const period = currentPeriodMonth();

    const [convRows, msgRows, memRows, fileRows, actRows, vcRows, voiceUsageRows, soulRows] =
      await Promise.all([
        db.select().from(conversations).where(eq(conversations.ownerId, userId)),
        db
          .select()
          .from(messages)
          .where(eq(messages.ownerId, userId))
          .orderBy(messages.createdAt),
        db
          .select()
          .from(memories)
          .where(eq(memories.ownerId, userId))
          .orderBy(desc(memories.pinned), desc(memories.createdAt)),
        db
          .select()
          .from(files)
          .where(eq(files.ownerId, userId))
          .orderBy(desc(files.createdAt)),
        db
          .select()
          .from(activityEvents)
          .where(eq(activityEvents.ownerId, userId))
          .orderBy(desc(activityEvents.createdAt)),
        db
          .select()
          .from(voiceClones)
          .where(eq(voiceClones.ownerId, userId))
          .orderBy(desc(voiceClones.createdAt)),
        db
          .select()
          .from(usageEvents)
          .where(
            and(
              eq(usageEvents.ownerId, userId),
              eq(usageEvents.periodMonth, period),
              eq(usageEvents.kind, "voice_minute")
            )
          ),
        db
          .select()
          .from(personaSouls)
          .where(eq(personaSouls.ownerId, userId))
          .orderBy(desc(personaSouls.version)),
      ]);

    return personaRows.map((p) => {
      const conv = convRows.find((c) => c.personaId === p.id);
      const pMsgs: ChatMessageDto[] = msgRows
        .filter((m) => m.personaId === p.id)
        .map((m) => ({
          id: m.id,
          sender: m.sender as "user" | "persona",
          text: m.content,
          timestamp: formatUiTime(m.createdAt),
          dateGroup: formatDateGroup(m.createdAt),
          ...(m.isProactive ? { isProactive: true } : {}),
          ...(m.recalledMemory ? { recalledMemory: m.recalledMemory } : {}),
          ...(m.recalledSource ? { recalledSource: m.recalledSource } : {}),
          ...(m.reactions.length > 0 ? { reactions: m.reactions } : {}),
          ...(m.replyToSnapshot ? { replyTo: m.replyToSnapshot } : {}),
          ...(m.type === "voice"
            ? {
                voiceNote: {
                  duration: m.voiceDuration ?? "0:08",
                  waveform: m.voiceWaveform ?? [30, 52, 70, 44, 80, 56, 38, 62],
                },
              }
            : {}),
        }));

      const verifiedClone = vcRows.find(
        (v) => v.personaId === p.id && v.consentStatus === "verified" && v.providerVoiceId
      );
      const minutesUsed = Math.round(
        voiceUsageRows
          .filter((u) => u.personaId === p.id)
          .reduce((acc, u) => acc + u.quantity, 0)
      );

      const latestSoulRow = soulRows.find((s) => s.personaId === p.id);
      const soulDoc = latestSoulRow
        ? (latestSoulRow.soulJson as SoulDocument)
        : buildDefaultSoul({
            name: p.name,
            relationship: p.relationship as "partner" | "friend" | "mentor" | "memorial",
            warmth: p.warmth,
            humor: p.humor,
            signaturePhrases: p.catchphrase ? [p.catchphrase] : [],
          });

      return {
        id: p.id,
        name: p.name,
        tagline: p.tagline,
        relationship: p.relationship as "partner" | "friend" | "mentor" | "memorial",
        accentColor: p.accentColor,
        bubbleGradient: p.bubbleGradient,
        avatarUrl: p.avatarUrl,
        appearance: p.appearance,
        unreadCount: conv?.unreadCount ?? 0,
        voiceCloned: Boolean(verifiedClone),
        voiceLabel: verifiedClone?.voiceLabel ?? "Studio Voice (Default)",
        voiceMinutesUsed: minutesUsed,
        voiceMinutesLimit: voiceLimit,
        voiceNoteReplies: p.voiceNoteReplies ?? true,
        soul: soulDoc,
        soulVersion: latestSoulRow?.version ?? 1,
        ...(verifiedClone?.consentVerifiedAt
          ? {
              consentVerifiedAt: verifiedClone.consentVerifiedAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
            }
          : {}),
        proactiveEnabled: p.proactiveEnabled,
        memoryEnabled: p.memoryEnabled,
        catchphrase: p.catchphrase,
        skills: p.skills,
        traits: {
          warmth: p.warmth,
          humor: p.humor,
          curiosity: p.curiosity,
        },
        memories: memRows
          .filter((m) => m.personaId === p.id)
          .map((m) => ({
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
          })),
        files: fileRows
          .filter((f) => f.personaId === p.id)
          .map((f) => ({
            id: f.id,
            name: f.name,
            type: f.uiType as "chat_export" | "audio" | "document" | "note",
            size: f.sizeLabel,
            uploadedAt: f.createdAt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            parseStatus: f.parseStatus,
          })),
        activities: actRows
          .filter((a) => a.personaId === p.id)
          .slice(0, 20)
          .map((a) => ({
            id: a.id,
            title: a.title,
            subtitle: a.subtitle,
            time: formatUiTime(a.createdAt),
            group: formatDateGroup(a.createdAt),
            done: a.done,
          })),
        messages: pMsgs,
      };
    });
  }

  async createPersona(
    db: AppDatabase,
    userId: string,
    input: {
      name: string;
      relationship: "partner" | "friend" | "mentor" | "memorial";
      tagline?: string;
      avatarUrl?: string;
      appearance?: AppearanceJson;
      catchphrase?: string;
      skills?: string[];
      traits?: { warmth: number; humor: number; curiosity: number };
      soul?: Partial<SoulDocument>;
      petName?: string;
      languageScript?: "roman-hinglish" | "devanagari" | "english";
      description?: string;
      voiceNoteReplies?: boolean;
      initialMemories?: Array<{
        content: string;
        type?: "episodic" | "semantic" | "emotional" | "relational" | "procedural";
        category?: "preference" | "event" | "person" | "habit";
        importanceScore?: number;
        emotionTag?: string;
      }>;
      requestVoiceClone?: boolean;
      consentVerified?: boolean;
      ipAddress?: string;
    }
  ) {
    const cleanName = input.name.trim();
    if (cleanName.length < 2) {
      throw new ValidationError("Persona name must be at least 2 characters");
    }

    // Hard consent rule for Studio voice clone creation
    if (input.requestVoiceClone && !input.consentVerified) {
      throw new ConsentRequiredError(
        "Voice clone creation requires explicit verified consent confirmation"
      );
    }

    await this.metering.assertWithinQuota(db, userId, "personas", 1);

    const defaults = RELATIONSHIP_DEFAULTS[input.relationship];
    const catchphrase = input.catchphrase?.trim() || "";
    const baseSoul = buildDefaultSoul({
      name: cleanName,
      relationship: input.relationship,
      petName: input.soul?.identity?.petName ?? input.petName,
      ageVibe: input.soul?.identity?.ageVibe,
      languageScript: input.soul?.identity?.languageScript ?? input.languageScript,
      emojiLevel: input.soul?.identity?.emojiLevel,
      messageLength: input.soul?.identity?.messageLength,
      doubleTextHabit: input.soul?.identity?.doubleTextHabit,
      description: input.soul?.identity?.description ?? input.description,
      warmth: input.soul?.voice?.warmth ?? input.traits?.warmth ?? 85,
      humor: input.soul?.voice?.humor ?? input.traits?.humor ?? 72,
      teasing: input.soul?.voice?.teasing,
      formality: input.soul?.voice?.formality,
      signaturePhrases:
        input.soul?.voice?.signaturePhrases ?? (catchphrase ? [catchphrase] : []),
      sharedHistory: input.soul?.bond?.sharedHistory,
      importantDates: input.soul?.bond?.importantDates,
    });
    const parsedSoul = soulDocumentSchema.parse(baseSoul);
    const renderedSoul = renderSoulPrompt(parsedSoul);
    const greeting = generateCharacterGreeting(parsedSoul);

    const appearance: AppearanceJson = input.appearance ?? {
      skinTone: "#E6B89C",
      hairColor: "#23191E",
      hairStyle: "long-wavy",
      outfitColor: "#9F1239",
      eyeColor: "#1F1619",
      accessory: "none",
    };

    const createdId = await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      const [p] = await txDb
        .insert(personas)
        .values({
          ownerId: userId,
          name: cleanName,
          tagline: input.tagline?.trim() || `${defaults.defaultLabel} • Private Companion`,
          relationship: input.relationship,
          accentColor: defaults.accentColor,
          bubbleGradient: defaults.bubbleGradient,
          avatarUrl: input.avatarUrl ?? "/avatar/portrait.png",
          appearance,
          catchphrase,
          skills: input.skills ?? ["Active listening", "Remembering milestones"],
          warmth: parsedSoul.voice.warmth,
          humor: parsedSoul.voice.humor,
          curiosity: input.traits?.curiosity ?? 88,
          formality: parsedSoul.voice.formality,
          proactiveEnabled: input.relationship !== "memorial",
          memoryEnabled: true,
          voiceNoteReplies: input.voiceNoteReplies ?? true,
        })
        .returning();

      await txDb.insert(personaSouls).values({
        ownerId: userId,
        personaId: p.id,
        version: 1,
        soulJson: parsedSoul as unknown as Record<string, unknown>,
        renderedPrompt: renderedSoul,
        changeNote: "Initial Soul created in Studio",
      });

      if (input.initialMemories && input.initialMemories.length > 0) {
        for (const mem of input.initialMemories.slice(0, 40)) {
          const cleanMem = mem.content.trim();
          if (!cleanMem) continue;
          const score = Math.round(Math.min(10, Math.max(1, mem.importanceScore ?? 7)));
          await txDb.insert(memories).values({
            ownerId: userId,
            personaId: p.id,
            type: mem.type ?? "episodic",
            category: mem.category ?? "event",
            content: cleanMem.slice(0, 280),
            importance: Number((score / 10).toFixed(2)),
            importanceScore: score,
            emotionTag: mem.emotionTag ?? "warm",
            source: "Studio Import",
          });
        }
      }

      const [conv] = await txDb
        .insert(conversations)
        .values({
          ownerId: userId,
          personaId: p.id,
          unreadCount: 0,
          lastMessageAt: new Date(),
        })
        .returning();

      await txDb.insert(messages).values({
        conversationId: conv.id,
        ownerId: userId,
        personaId: p.id,
        sender: "persona",
        type: "text",
        content: greeting,
      });

      await txDb.insert(proactiveSchedules).values({
        ownerId: userId,
        personaId: p.id,
        enabled: input.relationship !== "memorial",
      });

      await txDb.insert(activityEvents).values({
        ownerId: userId,
        personaId: p.id,
        title: `Created ${cleanName}`,
        subtitle: `${defaults.defaultLabel} persona initialized`,
        done: true,
      });

      if (input.requestVoiceClone && input.consentVerified) {
        await txDb.insert(voiceClones).values({
          ownerId: userId,
          personaId: p.id,
          voiceName: `${cleanName} Voice`,
          voiceLabel: `${cleanName} (Consent Verified)`,
          provider: "mock",
          providerVoiceId: `mock_vc_${p.id.slice(0, 8)}`,
          consentStatus: "verified",
          consentVerifiedAt: new Date(),
          consentEvidence: {
            statement: "Persona Studio explicit voice cloning consent attested",
            attestedAt: new Date().toISOString(),
            method:
              input.relationship === "memorial"
                ? "family_stewardship"
                : "explicit_checkbox",
            ipAddress: input.ipAddress,
          },
        });
      }

      return p.id;
    });

    await recordAudit(db, {
      userId,
      action: "persona.created",
      resourceType: "persona",
      resourceId: createdId,
      metadata: { relationship: input.relationship, voiceCloned: Boolean(input.requestVoiceClone) },
      ipAddress: input.ipAddress,
    });

    const list = await this.listHydratedPersonas(db, userId);
    return list.find((p) => p.id === createdId)!;
  }

  async getPersona(db: AppDatabase, userId: string, personaId: string) {
    const list = await this.listHydratedPersonas(db, userId, true);
    const match = list.find((p) => p.id === personaId);
    if (!match) throw new NotFoundError("Persona");
    return match;
  }

  async updatePersona(
    db: AppDatabase,
    userId: string,
    personaId: string,
    patch: {
      name?: string;
      tagline?: string;
      catchphrase?: string;
      accentColor?: string;
      bubbleGradient?: string;
      skills?: string[];
      warmth?: number;
      humor?: number;
      curiosity?: number;
      formality?: number;
      memoryEnabled?: boolean;
      proactiveEnabled?: boolean;
      systemPromptOverride?: string | null;
    }
  ) {
    const [existing] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Persona");

    await db
      .update(personas)
      .set({
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.tagline !== undefined ? { tagline: patch.tagline.trim() } : {}),
        ...(patch.catchphrase !== undefined ? { catchphrase: patch.catchphrase.trim() } : {}),
        ...(patch.accentColor !== undefined ? { accentColor: patch.accentColor } : {}),
        ...(patch.bubbleGradient !== undefined ? { bubbleGradient: patch.bubbleGradient } : {}),
        ...(patch.skills !== undefined ? { skills: patch.skills } : {}),
        ...(patch.warmth !== undefined ? { warmth: patch.warmth } : {}),
        ...(patch.humor !== undefined ? { humor: patch.humor } : {}),
        ...(patch.curiosity !== undefined ? { curiosity: patch.curiosity } : {}),
        ...(patch.formality !== undefined ? { formality: patch.formality } : {}),
        ...(patch.memoryEnabled !== undefined ? { memoryEnabled: patch.memoryEnabled } : {}),
        ...(patch.proactiveEnabled !== undefined
          ? { proactiveEnabled: patch.proactiveEnabled }
          : {}),
        ...(patch.systemPromptOverride !== undefined
          ? { systemPromptOverride: patch.systemPromptOverride }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)));

    if (patch.memoryEnabled !== undefined) {
      const [settings] = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);
      if (settings) {
        const nextDisabled = patch.memoryEnabled
          ? settings.disabledPersonaIds.filter((id) => id !== personaId)
          : Array.from(new Set([...settings.disabledPersonaIds, personaId]));
        await db
          .update(userSettings)
          .set({ disabledPersonaIds: nextDisabled, updatedAt: new Date() })
          .where(eq(userSettings.userId, userId));
      }
    }

    if (patch.proactiveEnabled !== undefined) {
      await db
        .update(proactiveSchedules)
        .set({ enabled: patch.proactiveEnabled })
        .where(
          and(
            eq(proactiveSchedules.personaId, personaId),
            eq(proactiveSchedules.ownerId, userId)
          )
        );
    }

    return this.getPersona(db, userId, personaId);
  }

  async deleteOrArchivePersona(
    db: AppDatabase,
    userId: string,
    personaId: string,
    permanent: boolean,
    ipAddress?: string
  ) {
    const [existing] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Persona");

    if (!permanent) {
      await db
        .update(personas)
        .set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)));
      await recordAudit(db, {
        userId,
        action: "persona.archived",
        resourceType: "persona",
        resourceId: personaId,
        ipAddress,
      });
      return { archived: true, deleted: false };
    }

    await this.storage.deletePrefix(`users/${userId}/personas/${personaId}/`);
    await db
      .delete(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)));

    await recordAudit(db, {
      userId,
      action: "persona.deleted_permanent",
      resourceType: "persona",
      resourceId: personaId,
      ipAddress,
    });
    return { archived: false, deleted: true };
  }

  async uploadAvatarAsset(
    db: AppDatabase,
    userId: string,
    personaId: string,
    params: {
      kind: "portrait" | "idle" | "talking" | "happy" | "listening";
      filename: string;
      mimeType: string;
      buffer: Buffer;
    }
  ) {
    const [existing] = await db
      .select({ id: personas.id })
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Persona");

    const isImage = params.kind === "portrait" || params.mimeType.startsWith("image/");
    if (isImage) {
      validateUploadMetadata({
        filename: params.filename,
        mimeType: params.mimeType,
        sizeBytes: params.buffer.length,
        category: "image",
      });
    } else if (params.mimeType !== "video/mp4" && params.mimeType !== "video/webm") {
      throw new ValidationError("Avatar animation loops must be image, MP4, or WebM");
    }

    const scan = await this.scanner.scan(params.buffer, params.filename);
    if (!scan.clean) {
      throw new ValidationError(`Upload blocked by virus scan (${scan.threat})`);
    }

    const cleanBuffer = isImage
      ? stripImageMetadata(params.buffer, params.mimeType)
      : params.buffer;

    const ext = params.filename.split(".").pop()?.toLowerCase() || "bin";
    const key = `users/${userId}/personas/${personaId}/assets/${params.kind}-${Date.now()}.${ext}`;
    await this.storage.putObject({
      key,
      body: cleanBuffer,
      contentType: params.mimeType,
    });

    const [asset] = await db
      .insert(personaAssets)
      .values({
        ownerId: userId,
        personaId,
        kind: params.kind,
        storageKey: key,
        mimeType: params.mimeType,
        sizeBytes: cleanBuffer.length,
      })
      .returning();

    const signedUrl = await this.storage.getSignedDownloadUrl({ key });
    if (params.kind === "portrait") {
      await db
        .update(personas)
        .set({ avatarUrl: signedUrl, updatedAt: new Date() })
        .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)));
    }

    return { asset, signedUrl };
  }
}

export type PlanHelper = PlanId;
