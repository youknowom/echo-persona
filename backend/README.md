# Echo Persona Backend

Production-grade Node.js + TypeScript (strict) backend for **Echo Persona** — private personal AI companion & living memory archive.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the complete system design, ER mapping, realtime protocol, AI pipeline, and privacy guarantees.

---

## Stack

- **API & WebSocket**: Fastify 5 + `fastify-type-provider-zod` + `@fastify/websocket` + OpenAPI `/docs`
- **Database**: PostgreSQL 16 + `pgvector` (`HNSW` cosine index) via Drizzle ORM (`drizzle-orm/node-postgres`) + checked-in SQL migrations (`drizzle/0000_init.sql`)
- **Queues & Cache**: Redis 7 + BullMQ (`src/workers/runner.ts`)
- **Object Storage**: S3 / MinIO (`@aws-sdk/client-s3`) with private buckets & signed URLs
- **Security**: `@node-rs/argon2` (`argon2id`), 15-min JWT access tokens, rotating httpOnly `echo_refresh` cookies, strict owner-scoped queries, EXIF stripping, upload MIME/size/virus scan validation, audit logging
- **Billing**: Central `Free`/`Pro` limits (`src/config/plans.ts`) + Stripe Checkout/Portal/Webhook (`STRIPE_SIGNATURE` verification) + mock billing mode

---

## Quick Start (Docker Compose — Production-Like Stack)

```bash
cd backend
cp .env.example .env
docker compose up --build
```

This brings up:
- **API**: `http://localhost:4000` (Swagger OpenAPI docs at `http://localhost:4000/docs`)
- **Worker**: BullMQ background worker (`memory.extract`, `file.ingest`, `export.archive`, `proactive.tick`)
- **PostgreSQL 16 + pgvector**: port `5432` (runs migrations + idempotent seed on startup)
- **Redis 7**: port `6379`
- **MinIO (S3)**: API port `9000`, Console `http://localhost:9001` (`minioadmin` / `minioadmin123`, bucket `echo-persona-private`)

Seed demo credentials created automatically:
- Email: `om@echopersona.app`
- Password: `EchoDemo123!`
- Seeded personas: `Aarohi` (Partner), `Kabir` (Friend), `Dada Ji` (Memorial Archive)

---

## Running Locally Without Docker (Zero-Dependency Mode)

When PostgreSQL/Redis/Docker aren't running locally, you can run the full API + in-process PostgreSQL (`PGlite` + `pgvector`) + in-memory queue & storage:

```powershell
cd backend
$env:DB_MODE="pglite"
$env:QUEUE_MODE="memory"
$env:STORAGE_MODE="local"
pnpm install
pnpm run dev
```

On another shell:
```powershell
pnpm test        # Runs unit + full integration suite (Postgres/pgvector, WebSocket, IDOR, 403 consent, 402 quota)
pnpm run typecheck
pnpm run lint
pnpm run build
```

---

## Environment Variables (`.env.example`)

| Variable | Default / Options | Notes |
| :--- | :--- | :--- |
| `PORT` | `4000` | HTTP + WebSocket port |
| `FRONTEND_ORIGIN` | `http://localhost:3000` | Allowed CORS origin(s) |
| `DB_MODE` | `postgres` \| `pglite` | `postgres` for Docker/prod; `pglite` for zero-dep dev/tests |
| `DATABASE_URL` | `postgresql://echo:...@postgres:5432/echo_persona` | PostgreSQL connection string |
| `QUEUE_MODE` | `redis` \| `memory` | `redis` for BullMQ; `memory` for tests/standalone |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection URL |
| `STORAGE_MODE` | `s3` \| `local` | `s3` for MinIO/AWS; `local` for local signed URL dev |
| `S3_*` | `http://localhost:9000`, bucket `echo-persona-private` | S3/MinIO credentials & endpoint |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | `...` | Replace with strong 32+ char secrets in production |
| `GOOGLE_CLIENT_ID` / `_SECRET` | empty = mock dev mode | Real Google OAuth when configured |
| `LLM_PROVIDER` / `EMBEDDING_PROVIDER` | `mock` \| `openai` | Uses `OPENAI_API_KEY` when `openai` |
| `TTS_PROVIDER` / `VOICE_CLONE_PROVIDER` | `mock` \| `elevenlabs` | Uses `ELEVENLABS_API_KEY` when `elevenlabs` |
| `STT_PROVIDER` | `mock` \| `openai` | Uses Whisper via `OPENAI_API_KEY` |
| `CALL_PROVIDER` | `mock` \| `livekit` | Issues HS256 LiveKit room tokens when configured |
| `BILLING_MODE` | `mock` \| `stripe` | Uses `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID` |

---

## Swapping AI Providers

All providers live behind narrow interfaces in `src/services/ai/providers.ts`:
- Set `LLM_PROVIDER=openai`, `EMBEDDING_PROVIDER=openai`, `STT_PROVIDER=openai`, and `OPENAI_API_KEY=...` to enable live GPT streaming + `text-embedding-3-small` + Whisper transcription.
- Set `TTS_PROVIDER=elevenlabs`, `VOICE_CLONE_PROVIDER=elevenlabs`, and `ELEVENLABS_API_KEY=...` for live voice synthesis & cloning.
- Set `CALL_PROVIDER=livekit` + `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` for live WebRTC room tokens.

With zero API keys configured, `mock` providers supply deterministic Hinglish-aware replies, vector embeddings, silent WAV TTS, mock STT, and call room tokens.

---

## How Billing Mock Mode Works

- Plan limits (`Free`: 150 msgs, 15 voice min, 2 personas, 10 MB memory, 5 files; `Pro`: 2000 msgs, 120 voice min, 10 personas, 50 MB memory, 25 files) are defined centrally in `src/config/plans.ts`.
- With `BILLING_MODE=mock`, `POST /api/v1/billing/checkout` immediately updates the user's subscription tier and creates a `$18.00 Paid` invoice row.
- `POST /api/v1/billing/webhook` accepts Stripe event JSON (`checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted`) and verifies `Stripe-Signature` with Stripe SDK when `BILLING_MODE=stripe`.
- All meters return `thresholdStatus: "ok" | "amber" | "red"` (`>=80%` amber, `100%` red) and quota-exceeded actions return HTTP `402 QUOTA_EXCEEDED`.

---

## API Overview (`/api/v1` & `/ws`)

- **Health & Docs**: `GET /health`, `GET /ready`, `GET /metrics`, `GET /docs`
- **Auth**: `POST /api/v1/auth/{register,login,google/callback,refresh,logout,verify-email,forgot-password,reset-password}`, `GET /api/v1/auth/google`, `GET /api/v1/me`
- **Settings & Privacy**: `GET /api/v1/me/settings`, `PATCH /api/v1/me/settings/{general,memory-controls,voice-controls,appearance,notifications,privacy}`, `POST /api/v1/me/export`, `GET /api/v1/me/export/:jobId`, `POST /api/v1/me/delete-account`
- **Personas**: `GET|POST /api/v1/personas`, `GET|PATCH|DELETE /api/v1/personas/:id`, `POST /api/v1/personas/:id/avatar`
- **Chat & Realtime**: `GET /api/v1/conversations`, `GET /api/v1/personas/:id/chat`, `POST /api/v1/personas/:id/chat/messages` (`?stream=sse`), `POST .../reactions`, `POST .../voice-notes`, `POST .../proactive`, `WS /ws`
- **Memory Vault**: `GET /api/v1/memories/overview`, `POST /api/v1/memories/delete-all`, `GET|POST /api/v1/personas/:id/memories`, `PATCH|DELETE .../:memoryId`, `GET .../export`
- **Files & Ingestion**: `GET /api/v1/personas/:id/files`, `POST .../upload-url`, `POST .../:fileId/complete`, `POST .../upload`, `GET .../jobs/:jobId`, `DELETE .../:fileId`
- **Voice, Consent & Calls**: `GET /api/v1/voices`, `DELETE /api/v1/voices/:cloneId`, `POST /api/v1/personas/:id/voice/{sample,consent/verify,clone,tts-preview}`, `GET .../consent`, `POST /api/v1/personas/:id/calls/{start,:callId/end}`
- **Billing**: `GET /api/v1/billing/summary`, `POST /api/v1/billing/{checkout,portal,cancel,webhook}`, `GET /api/v1/billing/invoices/:id/download`
