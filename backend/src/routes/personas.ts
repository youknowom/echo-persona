import { and, desc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { personaSouls, personas } from "../db/schema.js";
import { authenticateRequest } from "../middleware/auth.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import {
  buildDefaultSoul,
  renderSoulPrompt,
  soulDocumentSchema,
  type SoulDocument,
} from "../services/soul/soulService.js";
import { createAvatarProvider } from "../services/ai/avatarProvider.js";
import { parseExtractedMemoriesJson } from "../services/ai/providers.js";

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
          petName: z.string().max(40).optional(),
          languageScript: z.enum(["roman-hinglish", "devanagari", "english"]).optional(),
          description: z.string().max(1200).optional(),
          voiceNoteReplies: z.boolean().optional(),
          skills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
          traits: z
            .object({
              warmth: z.number().int().min(0).max(100),
              humor: z.number().int().min(0).max(100),
              curiosity: z.number().int().min(0).max(100),
            })
            .optional(),
          soul: z.record(z.string(), z.unknown()).optional(),
          initialMemories: z
            .array(
              z.object({
                content: z.string().trim().min(1).max(280),
                type: z
                  .enum(["episodic", "semantic", "emotional", "relational", "procedural"])
                  .optional(),
                category: z.enum(["preference", "event", "person", "habit"]).optional(),
                importanceScore: z.number().int().min(1).max(10).optional(),
                emotionTag: z.string().max(24).optional(),
              })
            )
            .max(40)
            .optional(),
          requestVoiceClone: z.boolean().optional(),
          consentVerified: z.boolean().optional(),
        }),
      },
    },
    async (req, reply) => {
      const persona = await ctx.personas.createPersona(ctx.dbCtx.db, req.auth.userId, {
        ...req.body,
        soul: req.body.soul as Partial<SoulDocument> | undefined,
        ipAddress: req.ip,
      });
      return reply.status(201).send({ persona });
    }
  );

  // Import Preview for Studio Step 4 ("yeh sab seekha maine")
  server.post(
    "/api/v1/personas/import-preview",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Personas"],
        summary: "Parse chat export or pasted text into reviewable Soul hints + memories + dates",
        body: z.object({
          personaName: z.string().trim().min(1).max(80).default("Persona"),
          text: z.string().trim().min(10).max(30000),
        }),
      },
    },
    async (req) => {
      const rawText = req.body.text.slice(0, 12000);
      let memories: Array<{
        content: string;
        type: "episodic" | "semantic" | "emotional" | "relational" | "procedural" | "preference";
        category: "preference" | "event" | "person" | "habit";
        importanceScore: number;
        emotionTag: string;
      }> = [];

      try {
        const res = await ctx.ai.llm.extractJsonMemories({
          prompt: ctx.prompts.getExtractorPrompt(),
          userMessage: rawText,
        });
        memories = res.items.map((i) => ({
          content: i.content,
          type: i.type,
          category: i.category,
          importanceScore: i.importanceScore ?? Math.round((i.importance ?? 0.7) * 10),
          emotionTag: i.emotionTag ?? "warm",
        }));
      } catch {
        memories = parseExtractedMemoriesJson("[]");
      }

      if (memories.length === 0) {
        const lines = rawText
          .split(/\r?\n/)
          .map((l) => l.replace(/^\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?:\s*[ap]m)?\s*-\s*/i, "").trim())
          .filter((l) => l.length >= 16 && !l.endsWith("?") && !/media omitted/i.test(l))
          .slice(0, 6);
        memories = lines.map((line) => ({
          content: line.slice(0, 180),
          type: /chai|coffee|love|like|prefer|pasand/i.test(line)
            ? "semantic"
            : /miss|sad|happy|stressed|tired|anxious/i.test(line)
              ? "emotional"
              : "episodic",
          category: /birthday|kal|friday|date|meeting|trip/i.test(line)
            ? "event"
            : /chai|coffee|love|like|prefer/i.test(line)
              ? "preference"
              : "habit",
          importanceScore: 7,
          emotionTag: /sad|stressed|tired/i.test(line) ? "tender" : "warm",
        }));
      }

      const dateMatches =
        rawText.match(
          /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/gi
        ) ?? [];

      return {
        memories,
        importantDates: [...new Set(dateMatches)].slice(0, 8),
        soulHints: {
          suggestedPetName: /\bbabu\b/i.test(rawText)
            ? "Babu"
            : /\byaar\b/i.test(rawText)
              ? "Yaar"
              : /\bbeta\b/i.test(rawText)
                ? "Beta"
                : "",
          suggestedScript: /[\u0900-\u097F]/.test(rawText)
            ? "devanagari"
            : /\b(yaar|hai|haan|nahi|chai|tum|mera|kya|batao)\b/i.test(rawText)
              ? "roman-hinglish"
              : "english",
        },
      };
    }
  );

  // Versioned Soul endpoints
  server.get(
    "/api/v1/personas/:id/soul",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Get latest versioned Soul document for a persona",
        params: z.object({ id: z.string().uuid() }),
      },
    },
    async (req) => {
      const [persona] = await ctx.dbCtx.db
        .select()
        .from(personas)
        .where(and(eq(personas.id, req.params.id), eq(personas.ownerId, req.auth.userId)))
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      const versions = await ctx.dbCtx.db
        .select()
        .from(personaSouls)
        .where(and(eq(personaSouls.personaId, persona.id), eq(personaSouls.ownerId, req.auth.userId)))
        .orderBy(desc(personaSouls.version))
        .limit(10);

      const latest = versions[0];
      const soul = latest
        ? (latest.soulJson as SoulDocument)
        : buildDefaultSoul({
            name: persona.name,
            relationship: persona.relationship as "partner" | "friend" | "mentor" | "memorial",
            warmth: persona.warmth,
            humor: persona.humor,
            signaturePhrases: persona.catchphrase ? [persona.catchphrase] : [],
          });

      return {
        soul,
        version: latest?.version ?? 1,
        renderedPrompt: latest?.renderedPrompt ?? renderSoulPrompt(soul),
        versions: versions.map((v) => ({
          version: v.version,
          changeNote: v.changeNote,
          createdAt: v.createdAt.toISOString(),
        })),
      };
    }
  );

  server.put(
    "/api/v1/personas/:id/soul",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Save a new versioned Soul document for a persona",
        params: z.object({ id: z.string().uuid() }),
        body: z.object({
          soul: soulDocumentSchema,
          changeNote: z.string().max(140).optional(),
        }),
      },
    },
    async (req) => {
      const [persona] = await ctx.dbCtx.db
        .select()
        .from(personas)
        .where(and(eq(personas.id, req.params.id), eq(personas.ownerId, req.auth.userId)))
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      const [latest] = await ctx.dbCtx.db
        .select({ version: personaSouls.version })
        .from(personaSouls)
        .where(and(eq(personaSouls.personaId, persona.id), eq(personaSouls.ownerId, req.auth.userId)))
        .orderBy(desc(personaSouls.version))
        .limit(1);

      const nextVersion = (latest?.version ?? 0) + 1;
      const renderedPrompt = renderSoulPrompt(req.body.soul);

      const [inserted] = await ctx.dbCtx.db
        .insert(personaSouls)
        .values({
          ownerId: req.auth.userId,
          personaId: persona.id,
          version: nextVersion,
          soulJson: req.body.soul as unknown as Record<string, unknown>,
          renderedPrompt,
          changeNote: req.body.changeNote?.trim() || `Soul updated (v${nextVersion})`,
        })
        .returning();

      await ctx.dbCtx.db
        .update(personas)
        .set({
          warmth: req.body.soul.voice.warmth,
          humor: req.body.soul.voice.humor,
          formality: req.body.soul.voice.formality,
          updatedAt: new Date(),
        })
        .where(eq(personas.id, persona.id));

      return {
        soul: req.body.soul,
        version: inserted.version,
        renderedPrompt: inserted.renderedPrompt,
      };
    }
  );

  // Mock Avatar Generation Provider endpoint
  server.post(
    "/api/v1/personas/:id/avatar/generate",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Personas"],
        summary: "Generate illustrated avatar + loops via AvatarGenerationProvider (mock locally)",
        params: z.object({ id: z.string().uuid() }),
        body: z.object({ photoUrl: z.string().optional() }).optional(),
      },
    },
    async (req) => {
      const [persona] = await ctx.dbCtx.db
        .select()
        .from(personas)
        .where(and(eq(personas.id, req.params.id), eq(personas.ownerId, req.auth.userId)))
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      const avatarProvider = createAvatarProvider();
      return avatarProvider.generateFromPhoto({
        personaName: persona.name,
        photoUrl: req.body?.photoUrl ?? persona.avatarUrl,
        relationship: persona.relationship as "partner" | "friend" | "mentor" | "memorial",
      });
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
