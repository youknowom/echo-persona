import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { EventEmitter } from "node:events";
import type { EnvConfig } from "../../config/env.js";
import type { AppLogger } from "../../lib/logger.js";
import type { MetricsRegistry } from "../../lib/metrics.js";

export type JobMap = {
  "memory.extract": {
    userId: string;
    personaId: string;
    messageId: string;
    userContent: string;
  };
  "file.ingest": {
    userId: string;
    personaId: string;
    fileId: string;
    jobId: string;
  };
  "export.archive": {
    userId: string;
    exportJobId: string;
  };
  "proactive.tick": {
    personaId?: string;
  };
};

export type JobName = keyof JobMap;
export type JobHandlers = {
  [K in JobName]: (payload: JobMap[K]) => Promise<void>;
};

export interface RealtimeMessage {
  userId: string;
  event: string;
  data: unknown;
}

export interface QueueBus {
  enqueue<K extends JobName>(name: K, data: JobMap[K], options?: { delayMs?: number }): Promise<void>;
  registerHandlers(handlers: Partial<JobHandlers>): void;
  publishToUser(userId: string, event: string, data: unknown): Promise<void>;
  subscribeUser(userId: string, listener: (msg: RealtimeMessage) => void): () => void;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

const QUEUE_NAME = "echo-persona-jobs";
const WS_CHANNEL = "echo-persona-ws";

export async function createQueueBus(
  env: EnvConfig,
  logger: AppLogger,
  metrics: MetricsRegistry,
  options?: { runWorkerInProcess?: boolean }
): Promise<QueueBus> {
  const localEmitter = new EventEmitter();
  localEmitter.setMaxListeners(200);

  if (env.QUEUE_MODE === "memory") {
    let handlers: Partial<JobHandlers> = {};
    const pendingTimers = new Set<NodeJS.Timeout>();
    const inflight = new Set<Promise<void>>();

    const execute = async <K extends JobName>(name: K, data: JobMap[K]) => {
      const fn = handlers[name] as ((payload: JobMap[K]) => Promise<void>) | undefined;
      if (!fn) return;
      try {
        await fn(data);
        metrics.jobsProcessedTotal += 1;
      } catch (err) {
        metrics.jobsFailedTotal += 1;
        logger.error({ err, jobName: name }, "In-memory background job failed");
      }
    };

    return {
      enqueue: async (name, data, opts) => {
        const delay = opts?.delayMs ?? 0;
        if (delay > 0) {
          const timer = setTimeout(() => {
            pendingTimers.delete(timer);
            const p = execute(name, data).finally(() => inflight.delete(p));
            inflight.add(p);
          }, delay);
          pendingTimers.add(timer);
        } else {
          const p = execute(name, data).finally(() => inflight.delete(p));
          inflight.add(p);
          await p;
        }
      },
      registerHandlers: (nextHandlers) => {
        handlers = { ...handlers, ...nextHandlers };
      },
      publishToUser: async (userId, event, data) => {
        localEmitter.emit(`user:${userId}`, { userId, event, data } satisfies RealtimeMessage);
      },
      subscribeUser: (userId, listener) => {
        const key = `user:${userId}`;
        localEmitter.on(key, listener);
        return () => {
          localEmitter.off(key, listener);
        };
      },
      ping: async () => true,
      close: async () => {
        for (const t of pendingTimers) clearTimeout(t);
        pendingTimers.clear();
        await Promise.allSettled([...inflight]);
      },
    };
  }

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });
  const pubClient = new Redis(env.REDIS_URL);
  const subClient = new Redis(env.REDIS_URL);

  await subClient.subscribe(WS_CHANNEL);
  subClient.on("message", (_channel, raw) => {
    try {
      const msg = JSON.parse(raw) as RealtimeMessage;
      localEmitter.emit(`user:${msg.userId}`, msg);
    } catch (err) {
      logger.warn({ err }, "Failed to parse Redis pubsub message");
    }
  });

  const queue = new Queue(QUEUE_NAME, { connection });
  let worker: Worker | null = null;
  let registeredHandlers: Partial<JobHandlers> = {};

  if (options?.runWorkerInProcess) {
    worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        const name = job.name as JobName;
        const fn = registeredHandlers[name] as ((payload: unknown) => Promise<void>) | undefined;
        if (!fn) {
          logger.warn({ jobName: name }, "No handler registered for BullMQ job");
          return;
        }
        await fn(job.data);
        metrics.jobsProcessedTotal += 1;
      },
      { connection }
    );
    worker.on("failed", (_job, err) => {
      metrics.jobsFailedTotal += 1;
      logger.error({ err }, "BullMQ job failed");
    });
  }

  return {
    enqueue: async (name, data, opts) => {
      await queue.add(name, data, {
        delay: opts?.delayMs,
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      });
    },
    registerHandlers: (nextHandlers) => {
      registeredHandlers = { ...registeredHandlers, ...nextHandlers };
    },
    publishToUser: async (userId, event, data) => {
      const payload: RealtimeMessage = { userId, event, data };
      await pubClient.publish(WS_CHANNEL, JSON.stringify(payload));
    },
    subscribeUser: (userId, listener) => {
      const key = `user:${userId}`;
      localEmitter.on(key, listener);
      return () => {
        localEmitter.off(key, listener);
      };
    },
    ping: async () => {
      const res = await connection.ping();
      return res === "PONG";
    },
    close: async () => {
      if (worker) await worker.close();
      await queue.close();
      await subClient.quit();
      await pubClient.quit();
      await connection.quit();
    },
  };
}
