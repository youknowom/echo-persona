import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { ForbiddenError, NotFoundError } from "../lib/errors.js";

export function registerStorageRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/storage/signed",
    {
      schema: {
        tags: ["Storage"],
        summary: "Verify HMAC token and download private object in local storage mode",
        querystring: z.object({
          mode: z.enum(["down", "up"]),
          key: z.string().min(1),
          token: z.string().min(1),
        }),
      },
    },
    async (req, reply) => {
      if (req.query.mode !== "down") {
        throw new ForbiddenError("Use PUT for signed upload");
      }
      if (!ctx.storage.verifyLocalToken?.(req.query.token, req.query.key, "down")) {
        throw new ForbiddenError("Invalid or expired signed storage URL");
      }
      const data = await ctx.storage.getObject(req.query.key);
      if (!data) throw new NotFoundError("Stored file");
      const contentType = req.query.key.endsWith(".json")
        ? "application/json"
        : req.query.key.endsWith(".wav")
        ? "audio/wav"
        : "application/octet-stream";
      reply.header("Content-Type", contentType);
      return reply.send(data);
    }
  );

  server.put(
    "/api/v1/storage/signed",
    {
      schema: {
        tags: ["Storage"],
        summary: "Verify HMAC token and store uploaded bytes in local storage mode",
        querystring: z.object({
          mode: z.enum(["up"]),
          key: z.string().min(1),
          token: z.string().min(1),
        }),
      },
    },
    async (req, reply) => {
      if (!ctx.storage.verifyLocalToken?.(req.query.token, req.query.key, "up")) {
        throw new ForbiddenError("Invalid or expired upload token");
      }
      const body = req.body as Buffer | string;
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ""), "utf8");
      await ctx.storage.putObject({
        key: req.query.key,
        body: buf,
        contentType: (req.headers["content-type"] as string) || "application/octet-stream",
      });
      return reply.status(200).send({ uploaded: true, key: req.query.key });
    }
  );
}
