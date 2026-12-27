import { loadEnv } from "../config/env.js";
import { createDatabase } from "./client.js";
import { createLogger } from "../lib/logger.js";

async function main() {
  const env = loadEnv();
  const logger = createLogger(env);
  const dbCtx = await createDatabase(env);
  try {
    logger.info({ dbMode: env.DB_MODE }, "Running database migrations...");
    await dbCtx.migrate();
    logger.info("Migrations completed successfully.");
  } finally {
    await dbCtx.close();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
