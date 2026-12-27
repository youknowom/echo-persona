import { loadEnv } from "../config/env.js";
import { buildAppContext } from "../context.js";

async function main() {
  const env = loadEnv();
  const ctx = await buildAppContext(env, {
    runWorkerInProcess: true,
    runMigrations: false,
  });

  ctx.logger.info({ queueMode: env.QUEUE_MODE }, "Echo Persona worker running");

  const schedulerTimer = setInterval(() => {
    void ctx.queueBus.enqueue("proactive.tick", {});
  }, 60_000);

  const shutdown = async (signal: string) => {
    ctx.logger.info({ signal }, "Shutting down worker gracefully...");
    clearInterval(schedulerTimer);
    await ctx.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Worker startup failed:", err);
  process.exit(1);
});
