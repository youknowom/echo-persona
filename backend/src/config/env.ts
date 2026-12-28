import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(0).default(4000),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),

  DB_MODE: z.enum(["postgres", "pglite"]).default("postgres"),
  DATABASE_URL: z
    .string()
    .default("postgresql://echo:echo_dev_password@localhost:5432/echo_persona"),

  QUEUE_MODE: z.enum(["redis", "memory"]).default("redis"),
  REDIS_URL: z.string().default("redis://localhost:6379"),

  JWT_ACCESS_SECRET: z.string().min(16).default("dev-access-secret-change-in-production-32chars"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-refresh-secret-change-in-production-32chars"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SECURE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true")
    .default(false),

  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_REDIRECT_URI: z
    .string()
    .default("http://localhost:4000/api/v1/auth/google/callback"),

  STORAGE_MODE: z.enum(["s3", "local"]).default("s3"),
  S3_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("echo-persona-private"),
  S3_ACCESS_KEY: z.string().default("minioadmin"),
  S3_SECRET_KEY: z.string().default("minioadmin123"),
  S3_FORCE_PATH_STYLE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true")
    .default(true),
  LOCAL_STORAGE_DIR: z.string().default("./.local-storage"),

  LLM_PROVIDER: z.enum(["mock", "openai", "gemini", "groq"]).default("mock"),
  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_LLM_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  GROQ_API_KEY: z.string().optional().default(""),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  EMBEDDING_PROVIDER: z.enum(["mock", "openai", "gemini"]).default("mock"),

  TTS_PROVIDER: z.enum(["mock", "elevenlabs"]).default("mock"),
  ELEVENLABS_API_KEY: z.string().optional().default(""),
  STT_PROVIDER: z.enum(["mock", "openai"]).default("mock"),
  VOICE_CLONE_PROVIDER: z.enum(["mock", "elevenlabs"]).default("mock"),

  CALL_PROVIDER: z.enum(["mock", "livekit"]).default("mock"),
  LIVEKIT_URL: z.string().optional().default(""),
  LIVEKIT_API_KEY: z.string().optional().default(""),
  LIVEKIT_API_SECRET: z.string().optional().default(""),

  BILLING_MODE: z.enum(["mock", "stripe"]).default("mock"),
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  STRIPE_PRO_PRICE_ID: z.string().optional().default("price_pro_monthly"),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<keyof EnvConfig, unknown>>): EnvConfig {
  return envSchema.parse({
    ...process.env,
    ...(overrides ?? {}),
  });
}
