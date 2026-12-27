import JSZip from "jszip";
import pdfParse from "pdf-parse";
import { and, eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import { activityEvents, files, ingestionJobs } from "../../db/schema.js";
import type { ObjectStorage } from "../storage/objectStorage.js";
import { MemoryService } from "../memory/memoryService.js";

const WHATSAPP_LINE_REGEX =
  /^(?:\[?\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?\]?\s*[-–]?\s*)([^:]{1,60}):\s+(.+)$/;

export function parseWhatsAppTextToChunks(rawText: string, maxChunkChars = 420): string[] {
  const lines = rawText.split(/\r?\n/);
  const entries: string[] = [];
  let currentEntry = "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.includes("Messages and calls are end-to-end encrypted")) continue;

    const match = WHATSAPP_LINE_REGEX.exec(trimmed);
    if (match) {
      if (currentEntry) entries.push(currentEntry);
      const speaker = match[1].trim();
      const body = match[2].trim();
      if (body && body !== "<Media omitted>") {
        currentEntry = `${speaker}: ${body}`;
      } else {
        currentEntry = "";
      }
    } else if (currentEntry) {
      currentEntry += ` ${trimmed}`;
    } else {
      entries.push(trimmed);
    }
  }
  if (currentEntry) entries.push(currentEntry);

  return groupStringsIntoChunks(entries, maxChunkChars);
}

export function groupStringsIntoChunks(items: string[], maxChunkChars = 420): string[] {
  const chunks: string[] = [];
  let acc = "";

  for (const item of items) {
    const clean = item.trim();
    if (!clean || clean.length < 8) continue;
    if (acc && acc.length + clean.length + 1 > maxChunkChars) {
      chunks.push(acc);
      acc = clean;
    } else {
      acc = acc ? `${acc} | ${clean}` : clean;
    }
  }
  if (acc) chunks.push(acc);
  return chunks;
}

export class IngestionService {
  constructor(
    private readonly storage: ObjectStorage,
    private readonly memoryService: MemoryService
  ) {}

  async processFileJob(
    db: AppDatabase,
    params: {
      userId: string;
      personaId: string;
      fileId: string;
      jobId: string;
    }
  ): Promise<{ chunksTotal: number; memoriesCreated: number }> {
    const [fileRow] = await db
      .select()
      .from(files)
      .where(
        and(
          eq(files.id, params.fileId),
          eq(files.personaId, params.personaId),
          eq(files.ownerId, params.userId)
        )
      )
      .limit(1);

    if (!fileRow) {
      return { chunksTotal: 0, memoriesCreated: 0 };
    }

    await db
      .update(files)
      .set({ parseStatus: "processing" })
      .where(eq(files.id, fileRow.id));

    await db
      .update(ingestionJobs)
      .set({ status: "processing", startedAt: new Date() })
      .where(eq(ingestionJobs.id, params.jobId));

    try {
      const buf = await this.storage.getObject(fileRow.storageKey);
      if (!buf) {
        throw new Error("Uploaded file object could not be found in storage");
      }

      let chunks: string[] = [];

      if (fileRow.kind === "audio" || fileRow.kind === "image") {
        // Audio/image metadata indexed directly as lightweight provenance note
        chunks = [`Uploaded ${fileRow.kind} archive: ${fileRow.name} (${fileRow.sizeLabel})`];
      } else if (
        fileRow.mimeType === "application/zip" ||
        fileRow.mimeType === "application/x-zip-compressed" ||
        fileRow.name.toLowerCase().endsWith(".zip")
      ) {
        const zip = await JSZip.loadAsync(buf);
        const txtEntry = Object.values(zip.files).find(
          (entry) => !entry.dir && entry.name.toLowerCase().endsWith(".txt")
        );
        if (!txtEntry) {
          throw new Error("ZIP archive does not contain a readable .txt chat export");
        }
        const raw = await txtEntry.async("string");
        chunks = parseWhatsAppTextToChunks(raw);
      } else if (
        fileRow.kind === "pdf" ||
        fileRow.mimeType === "application/pdf" ||
        fileRow.name.toLowerCase().endsWith(".pdf")
      ) {
        const parsed = await pdfParse(buf);
        const paragraphs = parsed.text
          .split(/\n{2,}/)
          .map((p) => p.replace(/\s+/g, " ").trim())
          .filter(Boolean);
        chunks = groupStringsIntoChunks(paragraphs);
      } else {
        const text = buf.toString("utf8");
        if (fileRow.kind === "whatsapp_export" || WHATSAPP_LINE_REGEX.test(text)) {
          chunks = parseWhatsAppTextToChunks(text);
        } else {
          const paragraphs = text
            .split(/\r?\n\r?\n|\r?\n/)
            .map((p) => p.trim())
            .filter(Boolean);
          chunks = groupStringsIntoChunks(paragraphs);
        }
      }

      if (chunks.length === 0) {
        throw new Error("No extractable memory content found in file");
      }

      await db
        .update(ingestionJobs)
        .set({ chunksTotal: chunks.length })
        .where(eq(ingestionJobs.id, params.jobId));

      let memoriesCreated = 0;
      const topChunks = chunks.slice(0, 25);

      for (let i = 0; i < topChunks.length; i += 1) {
        const res = await this.memoryService.createMemory(db, {
          userId: params.userId,
          personaId: params.personaId,
          content: topChunks[i],
          category: fileRow.kind === "whatsapp_export" ? "habit" : "event",
          type: "semantic",
          importance: 0.7,
          source: fileRow.name,
          sourceFileId: fileRow.id,
        });
        if (!res.deduplicated) memoriesCreated += 1;

        await db
          .update(ingestionJobs)
          .set({ chunksProcessed: i + 1, memoriesCreated })
          .where(eq(ingestionJobs.id, params.jobId));
      }

      await db
        .update(files)
        .set({ parseStatus: "completed", parseError: null })
        .where(eq(files.id, fileRow.id));

      await db
        .update(ingestionJobs)
        .set({
          status: "completed",
          chunksProcessed: topChunks.length,
          memoriesCreated,
          completedAt: new Date(),
        })
        .where(eq(ingestionJobs.id, params.jobId));

      await db.insert(activityEvents).values({
        ownerId: params.userId,
        personaId: params.personaId,
        title: `Indexed ${fileRow.name}`,
        subtitle: `Extracted ${memoriesCreated} memories (${fileRow.sizeLabel})`,
        done: true,
      });

      return { chunksTotal: chunks.length, memoriesCreated };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to parse file";
      await db
        .update(files)
        .set({ parseStatus: "failed", parseError: msg })
        .where(eq(files.id, fileRow.id));

      await db
        .update(ingestionJobs)
        .set({
          status: "failed",
          errorMessage: msg,
          completedAt: new Date(),
        })
        .where(eq(ingestionJobs.id, params.jobId));

      return { chunksTotal: 0, memoriesCreated: 0 };
    }
  }
}
