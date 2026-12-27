import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";
import { ValidationError } from "../lib/errors.js";

const appearanceSchema = z.object({
  skinTone: z.string(),
  hairColor: z.string(),
  hairStyle: z.enum(["long-wavy", "short-tousled", "bob", "silver-classic"]),
  outfitColor: z.string(),
  eyeColor: z.string(),
  accessory: z.enum(["none", "glasses", "earrings"]).optional(),
});

export function registerPersonaRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/personas",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "List all owned personas with hydrated messages, memories, files, and activities",
        querystring: z.object({
          includeArchived: z.enum(["true", "false"]).optional(),
        }),
      },
    },
    async (req) => ({
      personas: await ctx.personas.listHydratedPersonas(
        ctx.dbCtx.db,
        req.auth.userId,
        req.query.includeArchived === "true"
      ),
    })
  );

  server.post(
    "/api/v1/personas",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Create a new persona (Persona Studio) with consent verification and quota enforcement",
        body: z.object({
          name: z.string().trim().min(2, "Persona name must be at least 2 characters").max(80),
          relationship: z.enum(["partner", "friend", "mentor", "memorial"]),
          tagline: z.string().max(140).optional(),
          avatarUrl: z.string().optional(),
          appearance: appearanceSchema.optional(),
          catchphrase: z.string().max(240).optional(),
          skills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
          traits: z
            .object({
              warmth: z.number().int().min(0).max(100),
              humor: z.number().int().min(0).max(100),
              curiosity: z.number().int().min(0).max(100),
            })
            .optional(),
          requestVoiceClone: z.boolean().optional(),
          consentVerified: z.boolean().optional(),
        }),
      },
    },
    async (req, reply) => {
      const persona = await ctx.personas.createPersona(ctx.dbCtx.db, req.auth.userId, {
        ...req.body,
        ipAddress: req.ip,
      });
      return reply.status(201).send({ persona });
    }
  );

  server.get(
    "/api/v1/personas/:id",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Get single hydrated persona",
        params: z.object({ id: z.string().uuid() }),
      },
    },
    async (req) => ({
      persona: await ctx.personas.getPersona(ctx.dbCtx.db, req.auth.userId, req.params.id),
    })
  );

  server.patch(
    "/api/v1/personas/:id",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Update persona traits, skills, catchphrase, or toggles",
        params: z.object({ id: z.string().uuid() }),
        body: z.object({
          name: z.string().trim().min(2).max(80).optional(),
          tagline: z.string().max(140).optional(),
          catchphrase: z.string().max(240).optional(),
          accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          bubbleGradient: z.string().max(200).optional(),
          skills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
          warmth: z.number().int().min(0).max(100).optional(),
          humor: z.number().int().min(0).max(100).optional(),
          curiosity: z.number().int().min(0).max(100).optional(),
          formality: z.number().int().min(0).max(100).optional(),
          memoryEnabled: z.boolean().optional(),
          proactiveEnabled: z.boolean().optional(),
          systemPromptOverride: z.string().max(2000).nullable().optional(),
        }),
      },
    },
    async (req) => ({
      persona: await ctx.personas.updatePersona(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.id,
        req.body
      ),
    })
  );

  server.delete(
    "/api/v1/personas/:id",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Archive (soft) or permanently delete persona",
        params: z.object({ id: z.string().uuid() }),
        querystring: z.object({
          permanent: z.enum(["true", "false"]).optional(),
        }),
      },
    },
    async (req) =>
      ctx.personas.deleteOrArchivePersona(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.id,
        req.query.permanent === "true",
        req.ip
      )
  );

  server.post(
    "/api/v1/personas/:id/avatar",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Personas"],
        summary: "Upload portrait or animated avatar loop (EXIF stripped + scanned)",
        params: z.object({ id: z.string().uuid() }),
        querystring: z.object({
          kind: z.enum(["portrait", "idle", "talking", "happy", "listening"]).optional(),
        }),
      },
    },
    async (req) => {
      const part = await req.file();
      if (!part) throw new ValidationError("Missing file upload");
      const buffer = await part.toBuffer();
      return ctx.personas.uploadAvatarAsset(ctx.dbCtx.db, req.auth.userId, req.params.id, {
        kind: req.query.kind ?? "portrait",
        filename: part.filename,
        mimeType: part.mimetype,
        buffer,
      });
    }
  );
}
