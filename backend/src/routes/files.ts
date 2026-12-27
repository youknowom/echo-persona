import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import type { AppContext } from "../context.js";
import { files, ingestionJobs, personas } from "../db/schema.js";
import { authenticateRequest } from "../middleware/auth.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import {
  stripImageMetadata,
  validateUploadMetadata,
} from "../lib/uploadSecurity.js";

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function inferKinds(filename: string, mimeType: string) {
  const lower = filename.toLowerCase();
  if (mimeType.startsWith("audio/") || lower.endsWith(".wav") || lower.endsWith(".mp3")) {
    return { kind: "audio", uiType: "audio" };
  }
  if (mimeType.startsWith("image/")) {
    return { kind: "image", uiType: "document" };
  }
  if (
    lower.includes("whatsapp") ||
    lower.endsWith(".zip") ||
    mimeType === "application/zip"
  ) {
    return { kind: "whatsapp_export", uiType: "chat_export" };
  }
  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    return { kind: "pdf", uiType: "document" };
  }
  return { kind: "journal", uiType: "note" };
}

export function registerFileRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/personas/:personaId/files",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Files & Ingestion"],
        summary: "List files uploaded to a persona",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req) => {
      const [persona] = await ctx.dbCtx.db
        .select({ id: personas.id })
        .from(personas)
        .where(
          and(
            eq(personas.id, req.params.personaId),
            eq(personas.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      const rows = await ctx.dbCtx.db
        .select()
        .from(files)
        .where(
          and(
            eq(files.personaId, req.params.personaId),
            eq(files.ownerId, req.auth.userId)
          )
        )
        .orderBy(desc(files.createdAt));

      return { files: rows };
    }
  );

  // Flow A: Signed upload URL + /complete callback
  server.post(
    "/api/v1/personas/:personaId/files/upload-url",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Files & Ingestion"],
        summary: "Request a signed S3/object upload URL for a WhatsApp export, PDF, or journal",
        params: z.object({ personaId: z.string().uuid() }),
        body: z.object({
          filename: z.string().min(1).max(200),
          mimeType: z.string().min(3).max(120),
          sizeBytes: z.number().int().positive(),
        }),
      },
    },
    async (req, reply) => {
      const [persona] = await ctx.dbCtx.db
        .select({ id: personas.id })
        .from(personas)
        .where(
          and(
            eq(personas.id, req.params.personaId),
            eq(personas.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      await ctx.metering.assertWithinQuota(ctx.dbCtx.db, req.auth.userId, "files", 1);
      validateUploadMetadata({
        filename: req.body.filename,
        mimeType: req.body.mimeType,
        sizeBytes: req.body.sizeBytes,
        category: "document",
      });

      const { kind, uiType } = inferKinds(req.body.filename, req.body.mimeType);
      const safeName = req.body.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storageKey = `users/${req.auth.userId}/personas/${req.params.personaId}/files/${Date.now()}-${safeName}`;

      const [fileRow] = await ctx.dbCtx.db
        .insert(files)
        .values({
          ownerId: req.auth.userId,
          personaId: req.params.personaId,
          name: req.body.filename,
          kind,
          uiType,
          storageKey,
          mimeType: req.body.mimeType,
          sizeBytes: req.body.sizeBytes,
          sizeLabel: formatFileSize(req.body.sizeBytes),
          parseStatus: "pending",
        })
        .returning();

      const uploadUrl = await ctx.storage.getSignedUploadUrl({
        key: storageKey,
        contentType: req.body.mimeType,
      });

      return reply.status(201).send({ file: fileRow, uploadUrl });
    }
  );

  server.post(
    "/api/v1/personas/:personaId/files/:fileId/complete",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Files & Ingestion"],
        summary: "Finalize signed upload, scan file, and enqueue ingestion job",
        params: z.object({
          personaId: z.string().uuid(),
          fileId: z.string().uuid(),
        }),
      },
    },
    async (req) => {
      const [fileRow] = await ctx.dbCtx.db
        .select()
        .from(files)
        .where(
          and(
            eq(files.id, req.params.fileId),
            eq(files.personaId, req.params.personaId),
            eq(files.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!fileRow) throw new NotFoundError("File");

      const obj = await ctx.storage.getObject(fileRow.storageKey);
      if (!obj) throw new ValidationError("File has not been uploaded to storage yet");

      const scan = await ctx.scanner.scan(obj, fileRow.name);
      if (!scan.clean) {
        await ctx.storage.deleteObject(fileRow.storageKey);
        await ctx.dbCtx.db
          .update(files)
          .set({ parseStatus: "failed", parseError: `Blocked by scanner (${scan.threat})` })
          .where(eq(files.id, fileRow.id));
        throw new ValidationError(`File rejected by virus scanner (${scan.threat})`);
      }

      const [job] = await ctx.dbCtx.db
        .insert(ingestionJobs)
        .values({
          ownerId: req.auth.userId,
          personaId: req.params.personaId,
          fileId: fileRow.id,
          status: "queued",
        })
        .returning();

      await ctx.queueBus.enqueue("file.ingest", {
        userId: req.auth.userId,
        personaId: req.params.personaId,
        fileId: fileRow.id,
        jobId: job.id,
      });

      const [updatedJob] = await ctx.dbCtx.db
        .select()
        .from(ingestionJobs)
        .where(eq(ingestionJobs.id, job.id))
        .limit(1);

      return { fileId: fileRow.id, job: updatedJob };
    }
  );

  // Flow B: Direct multipart upload convenience endpoint
  server.post(
    "/api/v1/personas/:personaId/files/upload",
    {
      preHandler: [authenticateRequest],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Files & Ingestion"],
        summary: "Direct multipart upload + scan + memory ingestion",
        params: z.object({ personaId: z.string().uuid() }),
      },
    },
    async (req, reply) => {
      const [persona] = await ctx.dbCtx.db
        .select({ id: personas.id })
        .from(personas)
        .where(
          and(
            eq(personas.id, req.params.personaId),
            eq(personas.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!persona) throw new NotFoundError("Persona");

      await ctx.metering.assertWithinQuota(ctx.dbCtx.db, req.auth.userId, "files", 1);

      const part = await req.file();
      if (!part) throw new ValidationError("Missing file payload");
      let buf = await part.toBuffer();

      validateUploadMetadata({
        filename: part.filename,
        mimeType: part.mimetype,
        sizeBytes: buf.length,
        category: "document",
      });

      const scan = await ctx.scanner.scan(buf, part.filename);
      if (!scan.clean) {
        throw new ValidationError(`File rejected by virus scanner (${scan.threat})`);
      }

      if (part.mimetype.startsWith("image/")) {
        buf = stripImageMetadata(buf, part.mimetype);
      }

      const { kind, uiType } = inferKinds(part.filename, part.mimetype);
      const safeName = part.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storageKey = `users/${req.auth.userId}/personas/${req.params.personaId}/files/${Date.now()}-${safeName}`;

      await ctx.storage.putObject({
        key: storageKey,
        body: buf,
        contentType: part.mimetype,
      });

      const [fileRow] = await ctx.dbCtx.db
        .insert(files)
        .values({
          ownerId: req.auth.userId,
          personaId: req.params.personaId,
          name: part.filename,
          kind,
          uiType,
          storageKey,
          mimeType: part.mimetype,
          sizeBytes: buf.length,
          sizeLabel: formatFileSize(buf.length),
          parseStatus: "pending",
        })
        .returning();

      const [job] = await ctx.dbCtx.db
        .insert(ingestionJobs)
        .values({
          ownerId: req.auth.userId,
          personaId: req.params.personaId,
          fileId: fileRow.id,
          status: "queued",
        })
        .returning();

      await ctx.queueBus.enqueue("file.ingest", {
        userId: req.auth.userId,
        personaId: req.params.personaId,
        fileId: fileRow.id,
        jobId: job.id,
      });

      const [freshFile] = await ctx.dbCtx.db
        .select()
        .from(files)
        .where(eq(files.id, fileRow.id))
        .limit(1);
      const [freshJob] = await ctx.dbCtx.db
        .select()
        .from(ingestionJobs)
        .where(eq(ingestionJobs.id, job.id))
        .limit(1);

      return reply.status(201).send({ file: freshFile, job: freshJob });
    }
  );

  server.get(
    "/api/v1/personas/:personaId/files/jobs/:jobId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Files & Ingestion"],
        summary: "Inspect file ingestion job status and chunk counts",
        params: z.object({
          personaId: z.string().uuid(),
          jobId: z.string().uuid(),
        }),
      },
    },
    async (req) => {
      const [job] = await ctx.dbCtx.db
        .select()
        .from(ingestionJobs)
        .where(
          and(
            eq(ingestionJobs.id, req.params.jobId),
            eq(ingestionJobs.personaId, req.params.personaId),
            eq(ingestionJobs.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!job) throw new NotFoundError("Ingestion job");
      return { job };
    }
  );

  server.delete(
    "/api/v1/personas/:personaId/files/:fileId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Files & Ingestion"],
        summary: "Hard-delete uploaded file from object storage and database",
        params: z.object({
          personaId: z.string().uuid(),
          fileId: z.string().uuid(),
        }),
      },
    },
    async (req) => {
      const [existing] = await ctx.dbCtx.db
        .select()
        .from(files)
        .where(
          and(
            eq(files.id, req.params.fileId),
            eq(files.personaId, req.params.personaId),
            eq(files.ownerId, req.auth.userId)
          )
        )
        .limit(1);
      if (!existing) throw new NotFoundError("File");

      await ctx.storage.deleteObject(existing.storageKey);
      await ctx.dbCtx.db
        .delete(files)
        .where(and(eq(files.id, existing.id), eq(files.ownerId, req.auth.userId)));

      return { deleted: true };
    }
  );
}
