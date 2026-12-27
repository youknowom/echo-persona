import crypto from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import { ZodError } from "zod";
import type { AppContext } from "./context.js";
import { AppError } from "./lib/errors.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerPersonaRoutes } from "./routes/personas.js";
import { registerChatRoutes } from "./routes/chat.js";
import { registerMemoryRoutes } from "./routes/memories.js";
import { registerFileRoutes } from "./routes/files.js";
import { registerVoiceRoutes } from "./routes/voice.js";
import { registerCallRoutes } from "./routes/calls.js";
import { registerBillingRoutes } from "./routes/billing.js";
import { registerStorageRoutes } from "./routes/storage.js";
import { registerWebSocketRoutes } from "./routes/ws.js";

export async function createApp(ctx: AppContext): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    genReqId: (req) => (req.headers["x-request-id"] as string) || crypto.randomUUID(),
    bodyLimit: 26 * 1024 * 1024,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Support binary buffers on signed object uploads
  app.addContentTypeParser(
    [
      "application/octet-stream",
      "text/plain",
      "application/pdf",
      "application/zip",
      "audio/wav",
      "audio/mpeg",
      "image/png",
      "image/jpeg",
      "image/webp",
    ],
    { parseAs: "buffer" },
    (_req, body, done) => {
      done(null, body);
    }
  );

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: ctx.env.FRONTEND_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "Stripe-Signature"],
  });

  await app.register(cookie);

  await app.register(jwt, {
    secret: ctx.env.JWT_ACCESS_SECRET,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024,
      files: 1,
    },
  });

  await app.register(rateLimit, {
    global: true,
    max: ctx.env.NODE_ENV === "test" ? 10000 : 120,
    timeWindow: "1 minute",
    keyGenerator: (req) => req.auth?.userId ?? req.ip,
  });

  await app.register(websocket);

  if (ctx.env.NODE_ENV !== "production") {
    await app.register(swagger, {
      openapi: {
        info: {
          title: "Echo Persona API",
          description: "Private Personal AI Companion & Living Memory Archive API",
          version: "1.0.0",
        },
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
      transform: jsonSchemaTransform,
    });

    await app.register(swaggerUi, {
      routePrefix: "/docs",
    });
  }

  app.addHook("onRequest", async (req, reply) => {
    ctx.metrics.httpRequestsTotal += 1;
    reply.header("x-request-id", req.id);
    if (ctx.env.NODE_ENV !== "test") {
      ctx.logger.info({ reqId: req.id, method: req.method, url: req.url }, "Incoming request");
    }
  });

  app.setErrorHandler((err, req, reply) => {
    ctx.metrics.httpErrorsTotal += 1;

    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
        requestId: req.id,
      });
    }

    if (err instanceof ZodError || (err as { validation?: unknown }).validation) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: err instanceof Error ? err.message : "Invalid request parameters",
        },
        requestId: req.id,
      });
    }

    const statusCode =
      (err as { statusCode?: number }).statusCode &&
      (err as { statusCode: number }).statusCode >= 400
        ? (err as { statusCode: number }).statusCode
        : 500;

    if (statusCode >= 500) {
      ctx.logger.error({ err, reqId: req.id }, "Unhandled server error");
    }

    return reply.status(statusCode).send({
      error: {
        code: statusCode === 429 ? "RATE_LIMITED" : "INTERNAL_ERROR",
        message: statusCode >= 500 ? "Internal server error" : (err as Error).message,
      },
      requestId: req.id,
    });
  });

  registerHealthRoutes(app, ctx);
  registerAuthRoutes(app, ctx);
  registerSettingsRoutes(app, ctx);
  registerPersonaRoutes(app, ctx);
  registerChatRoutes(app, ctx);
  registerMemoryRoutes(app, ctx);
  registerFileRoutes(app, ctx);
  registerVoiceRoutes(app, ctx);
  registerCallRoutes(app, ctx);
  registerBillingRoutes(app, ctx);
  registerStorageRoutes(app, ctx);
  registerWebSocketRoutes(app, ctx);

  return app;
}
