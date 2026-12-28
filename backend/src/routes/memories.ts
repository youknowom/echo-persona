import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";

export function registerMemoryRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/memories/overview",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Global memory overview and per-persona breakdown for Settings -> Memory",
      },
    },
    async (req) => ctx.memory.getOverview(ctx.dbCtx.db, req.auth.userId)
  );

  server.post(
    "/api/v1/memories/delete-all",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Hard-delete all memories across every persona (requires DELETE confirmation)",
        body: z.object({ confirmation: z.string() }),
      },
    },
    async (req) => {
      const count = await ctx.memory.deleteAllUserMemories(
        ctx.dbCtx.db,
        req.auth.userId,
        req.body.confirmation,
        req.ip
      );
      return { deletedCount: count };
    }
  );

  server.get(
    "/api/v1/personas/:personaId/memories",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "List or search persona memories",
        params: z.object({ personaId: z.string().uuid() }),
        querystring: z.object({ q: z.string().optional() }),
      },
    },
    async (req) => ({
      memories: await ctx.memory.listMemories(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.query.q
      ),
    })
  );

  server.post(
    "/api/v1/personas/:personaId/memories",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Save a new memory item with embedding",
        params: z.object({ personaId: z.string().uuid() }),
        body: z.object({
          content: z.string().trim().min(1).max(1000),
          category: z.enum(["preference", "event", "person", "habit"]).optional(),
          type: z.enum(["episodic", "semantic", "preference"]).optional(),
          pinned: z.boolean().optional(),
          source: z.string().max(120).optional(),
        }),
      },
    },
    async (req, reply) => {
      const res = await ctx.memory.createMemory(ctx.dbCtx.db, {
        userId: req.auth.userId,
        personaId: req.params.personaId,
        content: req.body.content,
        category: req.body.category,
        type: req.body.type,
        pinned: req.body.pinned,
        source: req.body.source ?? "Memory Vault • Manual",
      });
      return reply.status(res.deduplicated ? 200 : 201).send(res);
    }
  );

  server.patch(
    "/api/v1/personas/:personaId/memories/:memoryId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Edit memory text or pin state",
        params: z.object({
          personaId: z.string().uuid(),
          memoryId: z.string().uuid(),
        }),
        body: z.object({
          content: z.string().trim().min(1).max(1000).optional(),
          pinned: z.boolean().optional(),
        }),
      },
    },
    async (req) => ({
      memory: await ctx.memory.updateMemory(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.params.memoryId,
        req.body
      ),
    })
  );

  server.delete(
    "/api/v1/personas/:personaId/memories/:memoryId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Hard-delete a single memory",
        params: z.object({
          personaId: z.string().uuid(),
          memoryId: z.string().uuid(),
        }),
      },
    },
    async (req) => {
      await ctx.memory.deleteMemory(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.params.memoryId,
        req.ip
      );
      return { deleted: true };
    }
  );

  server.post(
    "/api/v1/personas/:personaId/memories/consolidate",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Run on-demand deep memory consolidation (merge patterns + decay stale low-importance)",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) =>
      ctx.memory.consolidateMemories(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      )
  );

  server.get(
    "/api/v1/personas/:personaId/memories/consolidations",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "List recent memory consolidation summaries for a persona",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) => ({
      consolidations: await ctx.memory.listConsolidations(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      ),
    })
  );

  server.get(
    "/api/v1/personas/:personaId/memories/export",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Memory Vault"],
        summary: "Export all memories for a single persona as JSON",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) => {
      const items = await ctx.memory.listMemories(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      );
      return {
        exportedAt: new Date().toISOString(),
        personaId: req.params.personaId,
        memories: items,
      };
    }
  );
}
