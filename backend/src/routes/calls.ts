import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";

export function registerCallRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.post(
    "/api/v1/personas/:personaId/calls/start",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Calls"],
        summary: "Start voice call session and issue LiveKit/mock room token",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req, reply) => {
      const session = await ctx.voice.startCall(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId
      );
      return reply.status(201).send(session);
    }
  );

  server.post(
    "/api/v1/personas/:personaId/calls/:callId/end",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Calls"],
        summary: "End call session and commit voice-minute metering",
        params: z.object({
          personaId: z.string().uuid(),
          callId: z.string().uuid(),
        }),
        body: z
          .object({
            durationSeconds: z.number().int().positive().max(14400).optional(),
          })
          .optional(),
      },
    },
    async (req) =>
      ctx.voice.endCall(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.personaId,
        req.params.callId,
        req.body?.durationSeconds
      )
  );
}
