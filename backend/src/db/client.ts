import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import * as schema from "./schema.js";
import type { EnvConfig } from "../config/env.js";

export type AppDatabase = NodePgDatabase<typeof schema>;

export interface DatabaseContext {
  db: AppDatabase;
  execRaw: (sqlText: string) => Promise<void>;
  ping: () => Promise<boolean>;
  migrate: () => Promise<void>;
  close: () => Promise<void>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR =
  [
    path.resolve(__dirname, "../../drizzle"),
    path.resolve(__dirname, "../../../drizzle"),
    path.resolve(process.cwd(), "drizzle"),
  ].find((candidate) => fs.existsSync(candidate)) ??
  path.resolve(__dirname, "../../drizzle");

export async function createDatabase(
  env: Pick<EnvConfig, "DB_MODE" | "DATABASE_URL">
): Promise<DatabaseContext> {
  if (env.DB_MODE === "pglite") {
    const client = new PGlite({ extensions: { vector } });
    // drizzle-orm/pglite returns the identical PostgreSQL query-builder API
    const db = drizzlePglite(client, { schema }) as unknown as AppDatabase;

    const execRaw = async (sqlText: string) => {
      await client.exec(sqlText);
    };

    const migrate = async () => {
      await runSqlMigrations(execRaw, async (id) => {
        const res = await client.query<{ id: string }>(
          "SELECT id FROM _echo_migrations WHERE id = $1",
          [id]
        );
        return res.rows.length > 0;
      }, async (id) => {
        await client.query("INSERT INTO _echo_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING", [id]);
      });
    };

    return {
      db,
      execRaw,
      ping: async () => {
        await client.query("SELECT 1");
        return true;
      },
      migrate,
      close: async () => {
        await client.close();
      },
    };
  }

  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  const db = drizzlePg(pool, { schema });

  const execRaw = async (sqlText: string) => {
    await pool.query(sqlText);
  };

  const migrate = async () => {
    await runSqlMigrations(
      execRaw,
      async (id) => {
        try {
          const res = await pool.query<{ id: string }>(
            "SELECT id FROM _echo_migrations WHERE id = $1",
            [id]
          );
          return res.rows.length > 0;
        } catch {
          return false;
        }
      },
      async (id) => {
        await pool.query(
          "INSERT INTO _echo_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING",
          [id]
        );
      }
    );
  };

  return {
    db,
    execRaw,
    ping: async () => {
      await pool.query("SELECT 1");
      return true;
    },
    migrate,
    close: async () => {
      await pool.end();
    },
  };
}

async function runSqlMigrations(
  execRaw: (sqlText: string) => Promise<void>,
  isApplied: (id: string) => Promise<boolean>,
  markApplied: (id: string) => Promise<void>
): Promise<void> {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migrations directory not found at ${MIGRATIONS_DIR}`);
  }
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    let applied = false;
    try {
      applied = await isApplied(file);
    } catch {
      applied = false;
    }
    if (applied) continue;

    const sqlText = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    await execRaw(sqlText);
    await markApplied(file);
  }
}
