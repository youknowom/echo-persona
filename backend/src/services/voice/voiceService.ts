import { and, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  activityEvents,
  callSessions,
  messages,
  personas,
  userSettings,
  voiceClones,
} from "../../db/schema.js";
import type { AiProviders } from "../ai/providers.js";
import { MeteringService } from "../billing/meteringService.js";
import type { ObjectStorage } from "../storage/objectStorage.js";
import { validateUploadMetadata, type VirusScanner } from "../../lib/uploadSecurity.js";
import { ConsentRequiredError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { recordAudit } from "../audit/auditService.js";
import { ChatService } from "../chat/chatService.js";

export class VoiceService {
  constructor(
    private readonly ai: AiProviders,
    private readonly storage: ObjectStorage,
    private readonly scanner: VirusScanner,
    private readonly metering: MeteringService
  ) {}

  async uploadSample(
    db: AppDatabase,
    userId: string,
    personaId: string,
    params: {
      voiceName?: string;
      filename: string;
      mimeType: string;
      buffer: Buffer;
      ipAddress?: string;
    }
  ) {
    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    validateUploadMetadata({
      filename: params.filename,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      category: "audio",
    });

    const scan = await this.scanner.scan(params.buffer, params.filename);
    if (!scan.clean) {
      throw new ValidationError(`Audio upload rejected (${scan.threat})`);
    }

    const key = `users/${userId}/personas/${personaId}/voice-samples/${Date.now()}-${params.filename}`;
    await this.storage.putObject({ key, body: params.buffer, contentType: params.mimeType });

    const [row] = await db
      .insert(voiceClones)
      .values({
        ownerId: userId,
        personaId,
        voiceName: params.voiceName?.trim() || `${persona.name} Sample`,
        voiceLabel: `${persona.name} (Pending Verification)`,
        provider: this.ai.voiceClone.name,
        sampleStorageKey: key,
        consentStatus: "pending",
      })
      .returning();

    await recordAudit(db, {
      userId,
      action: "voice.sample_uploaded",
      resourceType: "voice_clone",
      resourceId: row.id,
      metadata: { personaId, sizeBytes: params.buffer.length },
      ipAddress: params.ipAddress,
    });

    return row;
  }

  async verifyConsent(
    db: AppDatabase,
    userId: string,
    personaId: string,
    params: {
      cloneId?: string;
      accepted: boolean;
      statement: string;
      method?: "explicit_checkbox" | "family_stewardship";
      ipAddress?: string;
    }
  ) {
    if (!params.accepted || params.statement.trim().length < 10) {
      throw new ValidationError(
        "Explicit consent confirmation and attestation statement are required"
      );
    }

    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    let target: typeof voiceClones.$inferSelect | undefined;
    if (params.cloneId) {
      const [found] = await db
        .select()
        .from(voiceClones)
        .where(
          and(
            eq(voiceClones.id, params.cloneId),
            eq(voiceClones.personaId, personaId),
            eq(voiceClones.ownerId, userId)
          )
        )
        .limit(1);
      target = found;
    } else {
      const [latest] = await db
        .select()
        .from(voiceClones)
        .where(and(eq(voiceClones.personaId, personaId), eq(voiceClones.ownerId, userId)))
        .orderBy(desc(voiceClones.createdAt))
        .limit(1);
      target = latest;
    }

    const evidence = {
      statement: params.statement.trim(),
      attestedAt: new Date().toISOString(),
      method:
        params.method ??
        (persona.relationship === "memorial" ? "family_stewardship" : "explicit_checkbox"),
      ipAddress: params.ipAddress,
    };

    if (!target) {
      const [created] = await db
        .insert(voiceClones)
        .values({
          ownerId: userId,
          personaId,
          voiceName: `${persona.name} Cloned Voice`,
          voiceLabel: `${persona.name} (Consent Verified)`,
          provider: this.ai.voiceClone.name,
          consentStatus: "verified",
          consentVerifiedAt: new Date(),
          consentEvidence: evidence,
        })
        .returning();
      target = created;
    } else {
      const [updated] = await db
        .update(voiceClones)
        .set({
          consentStatus: "verified",
          consentVerifiedAt: new Date(),
          consentEvidence: evidence,
        })
        .where(eq(voiceClones.id, target.id))
        .returning();
      target = updated;
    }

    await recordAudit(db, {
      userId,
      action: "voice.consent_verified",
      resourceType: "voice_clone",
      resourceId: target.id,
      metadata: { personaId, method: evidence.method },
      ipAddress: params.ipAddress,
    });

    return target;
  }

  async createClone(
    db: AppDatabase,
    userId: string,
    personaId: string,
    params: { cloneId?: string; voiceName?: string; ipAddress?: string }
  ) {
    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    const consentRequired = settings?.requireConsentCheck !== false;

    let cloneRecord: typeof voiceClones.$inferSelect | undefined;
    if (params.cloneId) {
      const [row] = await db
        .select()
        .from(voiceClones)
        .where(
          and(
            eq(voiceClones.id, params.cloneId),
            eq(voiceClones.personaId, personaId),
            eq(voiceClones.ownerId, userId)
          )
        )
        .limit(1);
      cloneRecord = row;
    } else {
      const [latest] = await db
        .select()
        .from(voiceClones)
        .where(and(eq(voiceClones.personaId, personaId), eq(voiceClones.ownerId, userId)))
        .orderBy(desc(voiceClones.createdAt))
        .limit(1);
      cloneRecord = latest;
    }

    if (consentRequired && (!cloneRecord || cloneRecord.consentStatus !== "verified")) {
      throw new ConsentRequiredError(
        "Voice cloning blocked: verified consent record required before synthesis"
      );
    }

    const sampleBuf = cloneRecord?.sampleStorageKey
      ? (await this.storage.getObject(cloneRecord.sampleStorageKey)) ?? Buffer.from("mock-wav")
      : Buffer.from("mock-wav");

    const labelName = params.voiceName?.trim() || cloneRecord?.voiceName || `${persona.name} Cloned`;
    const createdRemote = await this.ai.voiceClone.createClone({
      name: labelName,
      sampleBuffer: sampleBuf,
    });

    let finalRow: typeof voiceClones.$inferSelect;
    if (cloneRecord) {
      const [updated] = await db
        .update(voiceClones)
        .set({
          voiceName: labelName,
          voiceLabel: `${labelName} (Active)`,
          provider: this.ai.voiceClone.name,
          providerVoiceId: createdRemote.providerVoiceId,
        })
        .where(eq(voiceClones.id, cloneRecord.id))
        .returning();
      finalRow = updated;
    } else {
      const [inserted] = await db
        .insert(voiceClones)
        .values({
          ownerId: userId,
          personaId,
          voiceName: labelName,
          voiceLabel: `${labelName} (Active)`,
          provider: this.ai.voiceClone.name,
          providerVoiceId: createdRemote.providerVoiceId,
          consentStatus: "verified",
          consentVerifiedAt: new Date(),
        })
        .returning();
      finalRow = inserted;
    }

    await db.insert(activityEvents).values({
      ownerId: userId,
      personaId,
      title: `Activated voice clone (${labelName})`,
      subtitle: "Verified consent on file",
      done: true,
    });

    await recordAudit(db, {
      userId,
      action: "voice.clone_created",
      resourceType: "voice_clone",
      resourceId: finalRow.id,
      metadata: { personaId, provider: this.ai.voiceClone.name },
      ipAddress: params.ipAddress,
    });

    return finalRow;
  }

  async listClonesForUser(db: AppDatabase, userId: string, personaId?: string) {
    const rows = await db
      .select()
      .from(voiceClones)
      .where(
        personaId
          ? and(eq(voiceClones.ownerId, userId), eq(voiceClones.personaId, personaId))
          : eq(voiceClones.ownerId, userId)
      )
      .orderBy(desc(voiceClones.createdAt));

    const ownedPersonas = await db
      .select({ id: personas.id, name: personas.name })
      .from(personas)
      .where(eq(personas.ownerId, userId));
    const nameMap = new Map(ownedPersonas.map((p) => [p.id, p.name]));

    return rows.map((r) => ({
      id: r.id,
      personaId: r.personaId,
      personaName: nameMap.get(r.personaId) ?? "Persona",
      voiceName: r.voiceName,
      voiceLabel: r.voiceLabel,
      provider: r.provider,
      hasProviderVoice: Boolean(r.providerVoiceId),
      consentStatus: r.consentStatus as "pending" | "verified" | "rejected",
      consentVerifiedAt: r.consentVerifiedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async deleteClone(
    db: AppDatabase,
    userId: string,
    cloneId: string,
    ipAddress?: string
  ): Promise<void> {
    const [existing] = await db
      .select()
      .from(voiceClones)
      .where(and(eq(voiceClones.id, cloneId), eq(voiceClones.ownerId, userId)))
      .limit(1);

    if (!existing) throw new NotFoundError("Voice clone");

    if (existing.providerVoiceId) {
      await this.ai.voiceClone.deleteClone(existing.providerVoiceId);
    }
    if (existing.sampleStorageKey) {
      await this.storage.deleteObject(existing.sampleStorageKey);
    }

    await db
      .delete(voiceClones)
      .where(and(eq(voiceClones.id, cloneId), eq(voiceClones.ownerId, userId)));

    await recordAudit(db, {
      userId,
      action: "voice.clone_deleted",
      resourceType: "voice_clone",
      resourceId: cloneId,
      metadata: { personaId: existing.personaId },
      ipAddress,
    });
  }

  async previewTts(
    db: AppDatabase,
    userId: string,
    personaId: string,
    text: string
  ) {
    const [persona] = await db
      .select({ id: personas.id })
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    await this.metering.assertWithinQuota(db, userId, "voice", 1);

    const [activeClone] = await db
      .select()
      .from(voiceClones)
      .where(
        and(
          eq(voiceClones.ownerId, userId),
          eq(voiceClones.personaId, personaId),
          eq(voiceClones.consentStatus, "verified")
        )
      )
      .orderBy(desc(voiceClones.createdAt))
      .limit(1);

    const result = await this.ai.tts.synthesize({
      text,
      voiceId: activeClone?.providerVoiceId ?? null,
    });

    await this.metering.recordUsage(db, {
      userId,
      personaId,
      kind: "tts_chars",
      quantity: result.chars,
      provider: this.ai.tts.name,
    });

    return result;
  }

  async processVoiceNoteRoundTrip(
    db: AppDatabase,
    chatService: ChatService,
    params: {
      userId: string;
      personaId: string;
      audioBuffer: Buffer;
      mimeType: string;
      replyWithVoiceNote?: boolean;
    }
  ) {
    await this.metering.assertWithinQuota(db, params.userId, "voice", 1);
    validateUploadMetadata({
      filename: "voice_note.wav",
      mimeType: params.mimeType,
      sizeBytes: params.audioBuffer.length,
      category: "audio",
    });

    const audioKey = `users/${params.userId}/personas/${params.personaId}/voice-notes/${Date.now()}.wav`;
    await this.storage.putObject({
      key: audioKey,
      body: params.audioBuffer,
      contentType: params.mimeType,
    });

    const stt = await this.ai.stt.transcribe({
      audioBuffer: params.audioBuffer,
      mimeType: params.mimeType,
    });

    await this.metering.recordUsage(db, {
      userId: params.userId,
      personaId: params.personaId,
      kind: "stt_seconds",
      quantity: stt.durationSec,
      provider: this.ai.stt.name,
    });

    // Bill proportional fractional voice minute (minimum 0.25 min for short note)
    const minutesUsed = Math.max(0.25, Number((stt.durationSec / 60).toFixed(2)));
    await this.metering.recordUsage(db, {
      userId: params.userId,
      personaId: params.personaId,
      kind: "voice_minute",
      quantity: minutesUsed,
      provider: this.ai.stt.name,
    });

    const durationLabel = `0:${String(Math.min(59, Math.max(3, stt.durationSec))).padStart(2, "0")}`;
    const chatRes = await chatService.sendMessageAndStreamReply(db, {
      userId: params.userId,
      personaId: params.personaId,
      content: stt.text,
      asVoiceNote: true,
      voiceDuration: durationLabel,
      audioAssetKey: audioKey,
      transcript: stt.text,
    });

    let replyAudioUrl: string | null = null;
    if (params.replyWithVoiceNote !== false) {
      const tts = await this.previewTts(
        db,
        params.userId,
        params.personaId,
        chatRes.assistantMessage.text
      );
      const replyKey = `users/${params.userId}/personas/${params.personaId}/voice-notes/reply-${Date.now()}.wav`;
      await this.storage.putObject({
        key: replyKey,
        body: tts.audioBuffer,
        contentType: tts.mimeType,
      });
      replyAudioUrl = await this.storage.getSignedDownloadUrl({ key: replyKey });

      await db
        .update(messages)
        .set({
          audioAssetKey: replyKey,
          voiceDuration: `0:${String(Math.max(2, tts.durationSec)).padStart(2, "0")}`,
          voiceWaveform: [28, 52, 74, 48, 86, 62, 42, 78, 92, 60],
        })
        .where(
          and(
            eq(messages.id, chatRes.assistantMessage.id),
            eq(messages.ownerId, params.userId)
          )
        );
    }

    return {
      transcript: stt.text,
      ...chatRes,
      replyAudioUrl,
    };
  }

  async startCall(db: AppDatabase, userId: string, personaId: string) {
    const [persona] = await db
      .select()
      .from(personas)
      .where(and(eq(personas.id, personaId), eq(personas.ownerId, userId)))
      .limit(1);
    if (!persona) throw new NotFoundError("Persona");

    await this.metering.assertWithinQuota(db, userId, "voice", 1);

    const roomName = `echo_${personaId.slice(0, 8)}_${Date.now()}`;
    const tokenInfo = await this.ai.call.issueRoomToken({
      roomName,
      identity: userId,
      personaName: persona.name,
    });

    const [session] = await db
      .insert(callSessions)
      .values({
        ownerId: userId,
        personaId,
        roomName,
        provider: tokenInfo.provider,
        status: "active",
      })
      .returning();

    return {
      callId: session.id,
      roomName,
      ...tokenInfo,
      startedAt: session.startedAt.toISOString(),
    };
  }

  async endCall(
    db: AppDatabase,
    userId: string,
    personaId: string,
    callId: string,
    reportedSeconds?: number
  ) {
    const [session] = await db
      .select()
      .from(callSessions)
      .where(
        and(
          eq(callSessions.id, callId),
          eq(callSessions.personaId, personaId),
          eq(callSessions.ownerId, userId)
        )
      )
      .limit(1);
    if (!session) throw new NotFoundError("Call session");

    const endedAt = new Date();
    const elapsedSec = Math.max(
      1,
      reportedSeconds ?? Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000)
    );
    const billedMinutes = Math.max(1, Math.ceil(elapsedSec / 60));

    await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      await txDb
        .update(callSessions)
        .set({
          status: "ended",
          endedAt,
          durationSeconds: elapsedSec,
          minutesBilled: billedMinutes,
        })
        .where(eq(callSessions.id, session.id));

      await this.metering.recordUsage(txDb, {
        userId,
        personaId,
        kind: "voice_minute",
        quantity: billedMinutes,
        provider: session.provider,
      });
    });

    return {
      callId: session.id,
      durationSeconds: elapsedSec,
      minutesBilled: billedMinutes,
    };
  }
}
