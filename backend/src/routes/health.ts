import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";

export function registerHealthRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/health",
    {
      schema: {
        tags: ["Health"],
        summary: "Liveness probe",
        response: {
          200: z.object({
            ok: z.boolean(),
            service: z.string(),
            uptimeSeconds: z.number(),
          }),
        },
      },
    },
    async () => ({
      ok: true,
      service: "echo-persona-api",
      uptimeSeconds: Math.round(process.uptime()),
    })
  );

  server.get(
    "/ready",
    {
      schema: {
        tags: ["Health"],
        summary: "Readiness probe checking Postgres, Queue/Redis, and Storage",
        response: {
          200: z.object({
            ready: z.boolean(),
            checks: z.object({
              postgres: z.boolean(),
              queue: z.boolean(),
              storage: z.boolean(),
            }),
          }),
          503: z.object({
            ready: z.boolean(),
            checks: z.object({
              postgres: z.boolean(),
              queue: z.boolean(),
              storage: z.boolean(),
            }),
          }),
        },
      },
    },
    async (_req, reply) => {
      let postgres = false;
      let queue = false;
      let storage = false;

      try {
        postgres = await ctx.dbCtx.ping();
      } catch {
        postgres = false;
      }
      try {
        queue = await ctx.queueBus.ping();
      } catch {
        queue = false;
      }
      try {
        storage = await ctx.storage.ping();
      } catch {
        storage = false;
      }

      const ready = postgres && queue && storage;
      if (!ready) reply.status(503);
      return { ready, checks: { postgres, queue, storage } };
    }
  );

  server.get(
    "/metrics",
    {
      schema: {
        tags: ["Health"],
        summary: "Internal service metrics counters",
      },
    },
    async () => ctx.metrics.snapshot()
  );
}
