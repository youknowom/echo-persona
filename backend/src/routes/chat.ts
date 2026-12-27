import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";
import { ValidationError } from "../lib/errors.js";

export function registerChatRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/conversations",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Chat"],
        summary: "List owned conversations with unread counts",
      },
    },
    async (req) => ({
      conversations: await ctx.chat.listConversations(ctx.dbCtx.db, req.auth.userId),
    })
  );

  server.get(
    "/api/v1/personas/:personaId/chat",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Chat"],
        summary: "Fetch cursor-paginated chat thread and mark messages read",
        params: z.object({ personaId: z.string().uuid() }),
        querystring: z.object({
          cursor: z.string().uuid().optional(),
          limit: z.coerce.number().int().min(1).max(100).optional(),
        }),
      },
    },
    async (req) =>
      ctx.chat.getMessages(ctx.dbCtx.db, req.auth.userId, req.params.personaId, {
        cursor: req.query.cursor,
        limit: req.query.limit,
      })
  );

  server.post(
    "/api/v1/personas/:personaId/chat/messages",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 40, timeWindow: "1 minute" } },
      schema: {
        tags: ["Chat"],
        summary: "Send message and generate reply (JSON or SSE streaming via ?stream=sse)",
        params: z.object({ personaId: z.string().uuid() }),
        querystring: z.object({
          stream: z.enum(["sse", "json"]).optional(),
        }),
        body: z.object({
          text: z.string().max(4000).default(""),
          asVoiceNote: z.boolean().optional(),
          voiceDuration: z.string().max(16).optional(),
          voiceWaveform: z.array(z.number().min(0).max(100)).max(64).optional(),
          replyToId: z.string().uuid().optional(),
        }),
      },
    },
    async (req, reply) => {
      if (req.query.stream === "sse") {
        reply.raw.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        });

        const sendEvent = (event: string, data: unknown) => {
          reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          const result = await ctx.chat.sendMessageAndStreamReply(ctx.dbCtx.db, {
            userId: req.auth.userId,
            personaId: req.params.personaId,
            content: req.body.text,
            asVoiceNote: req.body.asVoiceNote,
            voiceDuration: req.body.voiceDuration,
            voiceWaveform: req.body.voiceWaveform,
            replyToId: req.body.replyToId,
            onToken: (delta, fullText) => {
              sendEvent("token", { delta, fullText });
            },
          });
          sendEvent("complete", result);
        } catch (err) {
          sendEvent("error", {
            message: err instanceof Error ? err.message : "Streaming failed",
          });
        } finally {
          reply.raw.end();
        }
        return reply;
      }

      return ctx.chat.sendMessageAndStreamReply(ctx.dbCtx.db, {
        userId: req.auth.userId,
        personaId: req.params.personaId,
        content: req.body.text,
        asVoiceNote: req.body.asVoiceNote,
        voiceDuration: req.body.voiceDuration,
        voiceWaveform: req.body.voiceWaveform,
        replyToId: req.body.replyToId,
      });
    }
  );

  server.post(
    "/api/v1/personas/:personaId/chat/messages/:messageId/reactions",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Chat"],
        summary: "Toggle reaction emoji on a message",
        params: z.object({
          personaId: z.string().uuid(),
          messageId: z.string().uuid(),
        }),
        body: z.object({
          emoji: z.string().min(1).max(16),
        }),
      },
    },
    async (req) => ({
      message: await ctx.chat.reactToMessage(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.params.messageId,
        req.body.emoji
      ),
    })
  );

  server.post(
    "/api/v1/personas/:personaId/chat/voice-notes",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Chat"],
        summary: "Upload voice note -> STT -> persona reply -> optional TTS audio note",
        params: z.object({ personaId: z.string().uuid() }),
        querystring: z.object({
          replyAudio: z.enum(["true", "false"]).optional(),
        }),
      },
    },
    async (req) => {
      const part = await req.file();
      if (!part) throw new ValidationError("Missing audio file for voice note");
      const buffer = await part.toBuffer();
      return ctx.voice.processVoiceNoteRoundTrip(ctx.dbCtx.db, ctx.chat, {
        userId: req.auth.userId,
        personaId: req.params.personaId,
        audioBuffer: buffer,
        mimeType: part.mimetype,
        replyWithVoiceNote: req.query.replyAudio !== "false",
      });
    }
  );

  server.post(
    "/api/v1/personas/:personaId/chat/proactive",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Chat"],
        summary: "Trigger proactive check-in message recalling pinned/top memory",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) => ({
      message: await ctx.chat.sendManualProactiveFollowUp(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      ),
    })
  );
}
