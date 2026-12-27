import { loadEnv } from "./config/env.js";
import { buildAppContext } from "./context.js";
import { createApp } from "./app.js";

async function main() {
  const env = loadEnv();
  const ctx = await buildAppContext(env, {
    runMigrations: env.DB_MODE === "pglite",
    runWorkerInProcess: env.QUEUE_MODE === "memory",
    inMemoryStorage: env.STORAGE_MODE === "local" && env.NODE_ENV === "test",
  });

  const app = await createApp(ctx);
  await app.listen({ port: env.PORT, host: env.HOST });

  ctx.logger.info(
    {
      port: env.PORT,
      dbMode: env.DB_MODE,
      queueMode: env.QUEUE_MODE,
      storageMode: env.STORAGE_MODE,
      llmProvider: env.LLM_PROVIDER,
      billingMode: env.BILLING_MODE,
    },
    `Echo Persona API listening at http://localhost:${env.PORT}`
  );

  const shutdown = async (signal: string) => {
    ctx.logger.info({ signal }, "Graceful shutdown initiated...");
    await app.close();
    await ctx.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Failed to start Echo Persona API:", err);
  process.exit(1);
});
