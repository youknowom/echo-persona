import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";
import { ValidationError } from "../lib/errors.js";

export function registerVoiceRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/voices",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Voice & Consent"],
        summary: "List all cloned voices across owned personas for Settings -> Voice & Consent",
      },
    },
    async (req) => ({
      voices: await ctx.voice.listClonesForUser(ctx.dbCtx.db, req.auth.userId),
    })
  );

  server.delete(
    "/api/v1/voices/:cloneId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Voice & Consent"],
        summary: "Delete cloned voice from provider and purge local archive",
        params: z.object({ cloneId: z.string().uuid() }),
      },
    },
    async (req) => {
      await ctx.voice.deleteClone(ctx.dbCtx.db, req.auth.userId, req.params.cloneId, req.ip);
      return { deleted: true };
    }
  );

  server.post(
    "/api/v1/personas/:personaId/voice/sample",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 15, timeWindow: "1 minute" } },
      schema: {
        tags: ["Voice & Consent"],
        summary: "Upload voice sample audio (leaves consentStatus=pending)",
        params: z.object({ personaId: z.string().uuid() }),
        querystring: z.object({ voiceName: z.string().max(80).optional() }),
      },
    },
    async (req, reply) => {
      const part = await req.file();
      if (!part) throw new ValidationError("Missing audio sample file");
      const buffer = await part.toBuffer();
      const row = await ctx.voice.uploadSample(ctx.dbCtx.db, req.auth.userId, req.params.personaId, {
        voiceName: req.query.voiceName,
        filename: part.filename,
        mimeType: part.mimetype,
        buffer,
        ipAddress: req.ip,
      });
      return reply.status(201).send({ voiceClone: row });
    }
  );

  server.post(
    "/api/v1/personas/:personaId/voice/consent/verify",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Voice & Consent"],
        summary: "Verify explicit voice cloning consent and write audit log",
        params: z.object({ personaId: z.string().uuid() }),
        body: z.object({
          cloneId: z.string().uuid().optional(),
          accepted: z.boolean(),
          statement: z.string().min(10).max(500),
          method: z.enum(["explicit_checkbox", "family_stewardship"]).optional(),
        }),
      },
    },
    async (req) => ({
      voiceClone: await ctx.voice.verifyConsent(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        { ...req.body, ipAddress: req.ip }
      ),
    })
  );

  server.get(
    "/api/v1/personas/:personaId/voice/consent",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Voice & Consent"],
        summary: "Get voice clone and consent records for persona",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) => ({
      voices: await ctx.voice.listClonesForUser(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      ),
    })
  );

  server.post(
    "/api/v1/personas/:personaId/voice/clone",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Voice & Consent"],
        summary: "Create cloned voice (blocked with 403 CONSENT_REQUIRED unless consent verified)",
        params: z.object({ personaId: z.string().uuid() }),
        body: z.object({
          cloneId: z.string().uuid().optional(),
          voiceName: z.string().min(1).max(80).optional(),
        }),
      },
    },
    async (req, reply) => {
      const voiceClone = await ctx.voice.createClone(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        { ...req.body, ipAddress: req.ip }
      );
      return reply.status(201).send({ voiceClone });
    }
  );

  server.post(
    "/api/v1/personas/:personaId/voice/tts-preview",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 25, timeWindow: "1 minute" } },
      schema: {
        tags: ["Voice & Consent"],
        summary: "Generate TTS preview audio bytes",
        params: z.object({ personaId: z.string().uuid() }),
        body: z.object({ text: z.string().min(1).max(500) }),
      },
    },
    async (req, reply) => {
      const tts = await ctx.voice.previewTts(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.body.text
      );
      reply.header("Content-Type", tts.mimeType);
      reply.header("X-TTS-Duration-Seconds", String(tts.durationSec));
      return reply.send(tts.audioBuffer);
    }
  );
}
