import type { EnvConfig } from "./config/env.js";
import { createLogger, type AppLogger } from "./lib/logger.js";
import { MetricsRegistry } from "./lib/metrics.js";
import { createDatabase, type DatabaseContext } from "./db/client.js";
import { createObjectStorage, type ObjectStorage } from "./services/storage/objectStorage.js";
import { createQueueBus, type QueueBus } from "./services/queue/queueBus.js";
import { createAiProviders, type AiProviders } from "./services/ai/providers.js";
import { PromptBuilder } from "./services/ai/promptBuilder.js";
import { MeteringService } from "./services/billing/meteringService.js";
import { BillingService } from "./services/billing/stripeService.js";
import { AuthService } from "./services/auth/authService.js";
import { MemoryService } from "./services/memory/memoryService.js";
import { IngestionService } from "./services/files/ingestionService.js";
import { PersonaService } from "./services/personas/personaService.js";
import { ChatService } from "./services/chat/chatService.js";
import { VoiceService } from "./services/voice/voiceService.js";
import { LifecycleService } from "./services/lifecycle/lifecycleService.js";
import { DefaultVirusScanner, type VirusScanner } from "./lib/uploadSecurity.js";

export interface AppContext {
  env: EnvConfig;
  logger: AppLogger;
  metrics: MetricsRegistry;
  dbCtx: DatabaseContext;
  storage: ObjectStorage;
  scanner: VirusScanner;
  queueBus: QueueBus;
  ai: AiProviders;
  prompts: PromptBuilder;
  metering: MeteringService;
  billing: BillingService;
  auth: AuthService;
  memory: MemoryService;
  ingestion: IngestionService;
  personas: PersonaService;
  chat: ChatService;
  voice: VoiceService;
  lifecycle: LifecycleService;
  close: () => Promise<void>;
}

export async function buildAppContext(
  env: EnvConfig,
  options?: { runWorkerInProcess?: boolean; runMigrations?: boolean; inMemoryStorage?: boolean }
): Promise<AppContext> {
  const logger = createLogger(env);
  const metrics = new MetricsRegistry();
  const dbCtx = await createDatabase(env);

  if (options?.runMigrations) {
    await dbCtx.migrate();
  }

  const storage = createObjectStorage(env, {
    inMemory: options?.inMemoryStorage ?? env.NODE_ENV === "test",
  });
  const scanner = new DefaultVirusScanner();
  const runWorker =
    options?.runWorkerInProcess ??
    (env.QUEUE_MODE === "memory" || env.NODE_ENV !== "production");

  const queueBus = await createQueueBus(env, logger, metrics, {
    runWorkerInProcess: runWorker,
  });

  const ai = createAiProviders(env);
  const prompts = new PromptBuilder();
  const metering = new MeteringService(metrics);
  const billing = new BillingService(env, metering);
  const auth = new AuthService(env, metering);
  const memory = new MemoryService(ai, prompts, metering);
  const ingestion = new IngestionService(storage, memory);
  const personas = new PersonaService(metering, storage, scanner);
  const chat = new ChatService(ai, prompts, memory, metering, queueBus);
  const voice = new VoiceService(ai, storage, scanner, metering);
  const lifecycle = new LifecycleService(storage, ai, queueBus, metrics);

  queueBus.registerHandlers({
    "memory.extract": async (payload) => {
      await memory.extractFromConversationTurn(dbCtx.db, payload);
    },
    "file.ingest": async (payload) => {
      await ingestion.processFileJob(dbCtx.db, payload);
    },
    "export.archive": async (payload) => {
      await lifecycle.processExportJob(dbCtx.db, payload.userId, payload.exportJobId);
    },
    "proactive.tick": async (payload) => {
      await lifecycle.runProactiveSchedulerTick(dbCtx.db, payload.personaId);
    },
  });

  return {
    env,
    logger,
    metrics,
    dbCtx,
    storage,
    scanner,
    queueBus,
    ai,
    prompts,
    metering,
    billing,
    auth,
    memory,
    ingestion,
    personas,
    chat,
    voice,
    lifecycle,
    close: async () => {
      await queueBus.close();
      await dbCtx.close();
    },
  };
}
