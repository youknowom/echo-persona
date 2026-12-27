# Echo Persona — Backend Architecture

> Private personal AI companion & living memory archive. Built with Fastify, TypeScript (strict), PostgreSQL 16 + `pgvector`, Drizzle ORM, Redis + BullMQ, WebSocket, S3/MinIO object storage, and Stripe-ready billing.

---

## 1. Product Summary

Echo Persona enables users to create private virtual personas—**Virtual Partner**, **Friend**, **Mentor**, or **Memorial Archive**—shaped by uploaded memories (WhatsApp exports, PDFs, journals), personality sliders (`warmth`, `humor`, `curiosity`), catchphrases, skills, living visual avatars, and optional cloned voices.

Unlike stateless chat wrappers, Echo Persona centers around **three core pillars**:
1. **Living Presence & Multimodal Conversation**: Text streaming over WebSocket (with SSE fallback), voice notes (audio upload -> STT -> LLM reply -> optional TTS voice note), and live call signaling with voice-minute metering.
2. **Episodic Memory Vault & Source Provenance**: Long-term memories extracted from chats and ingested documents, embedded into `pgvector`, weighted by recency + importance + pinning, retrieved per turn, and surfaced in-thread via *"Recalled 1 memory"* pills with exact source attribution. Users can view, pin, edit, delete individual memories, or wipe everything.
3. **Consent, Ownership & Emotional Guardrails**: Private memories are strictly owner-scoped, never shared across personas unless explicitly enabled (`crossPersonaMemory = false` by default), never used to train external models, and voice cloning is cryptographically/audit-blocked until explicit consent verification completes. Memorial personas enforce non-deceptive grief-safe rules and crisis resource triggers.

---

## 2. Frontend Contract & Data Model Mapping

Every field displayed in the existing frontend (`src/types/persona.ts`, `src/data/settingsMock.ts`, `SettingsModal.tsx`, `CreatePersonaModal.tsx`, `RightProfilePanel.tsx`, `ChatWorkspace.tsx`, `VoiceCallModal.tsx`) is served directly from `/api/v1`.

### 2.1 Entities & Soft vs. Hard Deletion Policy

| Table | Purpose | Deletion Policy |
| :--- | :--- | :--- |
| `users` | Account identity (`id`, `name`, `email`, `password_hash`, `email_verified_at`) | **Hard delete** on account delete (cascades/purges all owned objects) |
| `sessions` | Refresh token hashes (rotating), device UA, IP, expiry, `revoked_at` | **Revoke + Hard prune** |
| `oauth_accounts` | Google OAuth provider linking (`provider`, `provider_account_id`) | **Hard delete** on unlink/account delete |
| `email_tokens` | Hashed verification & password reset tokens | **Hard delete** / single-use expiry |
| `user_settings` | General, memory controls, voice consent policy, appearance, notifications, privacy retention | **Cascade hard delete** |
| `personas` | Owner-scoped companion config, personality traits (`warmth`, `humor`, `curiosity`), skills, catchphrase | **Soft delete** (`archived_at`) via archive; **Hard delete** on permanent removal/account delete |
| `persona_assets` | Signed storage keys for portrait + animated loops (`idle`, `talking`, `happy`, `listening`) | **Hard delete** + S3 object purge |
| `conversations` | Thread container per `(owner_id, persona_id)` + `unread_count` + `last_message_at` | **Hard delete** on retention expiry or account delete |
| `messages` | Text/voice/file messages, reactions, `reply_to`, `recalled_memory_ids`, `read_at`, AI token/cost telemetry | **Hard delete** on retention/account purge |
| `memories` | `episodic` / `semantic` / `preference`, UI category (`preference`/`event`/`person`/`habit`), `vector(1536)` embedding, `importance`, `pinned`, `source` | **Hard delete** immediately on user delete (privacy-critical) |
| `voice_clones` | Provider voice ID, sample object key, consent status (`pending`/`verified`/`rejected`), consent evidence JSON | **Hard delete** + upstream voice-provider delete + S3 purge |
| `files` | Uploaded archives/PDFs/notes/audio metadata (`storage_key`, `size_bytes`, `parse_status`, `parse_error`) | **Hard delete** + S3 purge |
| `ingestion_jobs` | Async BullMQ job progress (`chunks_total`, `chunks_processed`, `memories_created`) | **Cascade hard delete** |
| `activity_events` | Today/Yesterday timeline rows for the right Profile Panel (`title`, `subtitle`, `done`, `created_at`) | **Cascade hard delete** |
| `call_sessions` | Voice call metadata (`room_name`, `provider`, `started_at`, `ended_at`, `duration_seconds`, `minutes_billed`) | Retained for billing integrity until account delete |
| `usage_events` | Granular ledger (`message`, `voice_minute`, `tts_chars`, `stt_seconds`, `embedding`, `storage`, `cost_micro_usd`) | Anonymized/purged on account delete |
| `subscriptions` | Plan (`free`/`pro`), Stripe IDs, period bounds, `cancel_at_period_end`, masked card (`brand`, `last4`, `expiry`) | Retained/cancelled on Stripe + purged on account delete |
| `invoices` | Billing history (`date`, `amount`, `status: Paid|Failed`, invoice download key/url) | Retained/anonymized |
| `proactive_schedules` | Per-persona schedule (`enabled`, `quiet_hours_start/end`, `max_per_day`, `next_run_at`) | **Cascade hard delete** |
| `export_jobs` | Async GDPR data archive generation + expiring signed download URL | **Hard purge** after 7 days / account delete |
| `audit_log` | Immutable trace of consent verification, voice clone creation/deletion, exports, billing changes, deletions | Preserved (without sensitive content) for compliance |

### 2.2 Schema Relationship Diagram (Text)

```text
users (1) ──< (N) sessions
  ├──< (N) oauth_accounts
  ├─── (1) user_settings ───> (0..1) personas [default_persona_id]
  ├─── (1) subscriptions ──< (N) invoices
  ├──< (N) usage_events
  ├──< (N) export_jobs
  ├──< (N) audit_log
  └──< (N) personas
             ├──< (N) persona_assets
             ├─── (1) proactive_schedules
             ├──< (N) voice_clones ───> (0..1) persona_assets / files [sample]
             ├──< (N) files ──< (N) ingestion_jobs ──< (N) memories [source_file_id]
             ├──< (N) activity_events
             ├──< (N) call_sessions
             └─── (1) conversations ──< (N) messages ──> (N) memories [source_message_id / recalled]
```

### 2.3 Frontend Shape Compatibility Notes
- `ChatMessage.text`, `ChatMessage.timestamp` (`"2:42 PM"`), `ChatMessage.dateGroup` (`"Today" | "Yesterday" | "Dec 24"`), `ChatMessage.recalledMemory`, `ChatMessage.recalledSource`, and `ChatMessage.voiceNote` (`duration`, `waveform`, plus `audioUrl`) are serialized cleanly from `messages` + joined `memories`/`files` so the existing UI requires zero visual changes.
- `UserSettingsState.billing.metrics` returns the exact 5 ordered UI meters: `messages`, `voice`, `personas`, `memory`, `files` with `used`, `limit`, `unit`, `percent`, `thresholdStatus` (`ok | amber | red`), and `caption`.
- Frontend UI field `traits: { warmth, humor, curiosity }` maps alongside `formality` in DB (`traits` JSONB + typed columns) cleanly without breaking Persona Studio sliders.

---

## 3. API Surface (`/api/v1` + OpenAPI `/docs` + WebSocket `/ws`)

All protected routes require `Authorization: Bearer <accessJwt>` and resolve `req.auth.userId`. Every resource query enforces `WHERE owner_id = $userId`.

### 3.1 REST Endpoints (`/api/v1`)
- **Health & Meta**:
  - `GET /health` (liveness)
  - `GET /ready` (checks PostgreSQL, Redis, Object Storage)
  - `GET /metrics` (internal JSON counters for requests, AI calls, tokens, jobs, WS connections)
  - `GET /docs` (OpenAPI 3.1 Swagger UI generated from Zod route schemas in dev/test)
- **Auth (`/api/v1/auth`)**:
  - `POST /register` (email, password, name -> argon2id hash, creates default settings + Free sub + tokens, sets httpOnly refresh cookie)
  - `POST /login` (email, password -> access JWT + rotating httpOnly refresh cookie + session row)
  - `GET /google` & `POST /google/callback` (Google OAuth code/ID token flow + mock dev flow when configured)
  - `POST /refresh` (rotates refresh cookie token, revokes reused tokens cleanly)
  - `POST /logout` (revokes current session + clears cookie)
  - `POST /verify-email` (verifies token)
  - `POST /forgot-password` & `POST /reset-password`
  - `GET /me` (authenticated user profile + summary)
- **Me & Settings (`/api/v1/me/settings`)**:
  - `GET /` (full `UserSettingsState`)
  - `PATCH /profile` (`name`, `email`, `language`, `timezone`, `defaultPersonaId`)
  - `PATCH /general`, `PATCH /appearance`, `PATCH /notifications`, `PATCH /privacy`
  - `PATCH /memory-controls` (`rememberNewConversations`, `proactiveFollowUps`, `crossPersonaMemory`, `disabledPersonaIds`)
  - `PATCH /voice-controls` (`requireConsentCheck`)
  - `POST /export` (enqueues/runs async GDPR archive export -> status + signed URL)
  - `GET /export/:jobId` (check export status + download signed archive)
  - `POST /delete-account` (requires `{ confirmation: "DELETE" }` -> purges all user files, vector memories, clones, conversations, settings, sessions, user row)
- **Personas (`/api/v1/personas`)**:
  - `GET /` (list active owned personas with last message, memory/file counts, voice status, activities)
  - `POST /` (Persona Studio create: strict Zod validation — `name` >= 2 chars, valid `relationship`; if `voiceSampleAttached` / cloning requested, blocks with `403` unless verified consent exists; creates persona + default conversation + proactive schedule + transactional persona quota check)
  - `GET /:id`, `PATCH /:id`, `DELETE /:id` (soft archive `?archive=true` or hard delete `?permanent=true`)
  - `POST /:id/memory-toggle`, `POST /:id/proactive-toggle`
  - `POST /:id/avatar` (signed upload URL or multipart asset attachment for `portrait` or animated state loops `idle|talking|happy|listening`, with EXIF strip + virus scan hook)
- **Chat (`/api/v1/personas/:personaId/chat`)**:
  - `GET /` (cursor-paginated message history + conversation metadata + clears unread counter on open)
  - `POST /messages` (sends text message -> usage quota check -> persists user message -> emits/streams AI reply over WS or returns message + AI reply metadata; supports `replyToId`, `asVoiceNote`)
  - `GET /messages/stream` (SSE fallback for streaming LLM tokens if WebSocket unavailable)
  - `POST /messages/:messageId/reactions` (toggle emoji reaction)
  - `POST /voice-notes` (upload audio -> Whisper STT interface -> store transcript + audio asset -> stream AI reply -> optional TTS voice-note reply)
  - `POST /proactive` (manual trigger for testing/demo or scheduler preview)
- **Memory Vault (`/api/v1/personas/:personaId/memories` & `/api/v1/memories`)**:
  - `GET /api/v1/memories/overview` (global counts, total size MB, per-persona memory status & counts)
  - `POST /api/v1/memories/delete-all` (requires `{ confirmation: "DELETE" }` -> wipes all user memories + audit log)
  - `GET /api/v1/personas/:personaId/memories` (list + semantic/text search `?q=`)
  - `POST /api/v1/personas/:personaId/memories` (manual create -> embed -> store)
  - `PATCH /api/v1/personas/:personaId/memories/:memoryId` (edit content/re-embed or toggle `pinned`)
  - `DELETE /api/v1/personas/:personaId/memories/:memoryId` (hard delete + audit)
  - `GET /api/v1/personas/:personaId/memories/export` (JSON export)
- **Files & Ingestion (`/api/v1/personas/:personaId/files`)**:
  - `GET /` (list files + active job statuses)
  - `POST /upload-url` (validates filename, MIME allowlist, max file size, file count quota -> returns signed URL + file row `pending`)
  - `POST /:fileId/complete` (or direct multipart `POST /upload` in dev/test -> validates magic bytes / EXIF strip / virus scan hook -> enqueues ingestion job)
  - `GET /jobs/:jobId` (parse progress / chunk count / failures reported cleanly)
  - `DELETE /:fileId` (hard delete from S3 + DB + optional derived memories cleanup)
- **Voice & Consent (`/api/v1/personas/:personaId/voice`)**:
  - `POST /sample` (upload audio sample, store encrypted/private key)
  - `POST /consent/verify` (records explicit consent attestation or family stewardship record + transitions `consentStatus` to `'verified'` + writes `audit_log`)
  - `GET /consent` (current consent & clone record)
  - `POST /clone` (**HARD GUARD**: returns `403 CONSENT_REQUIRED` unless a `verified` consent record exists for the sample! Calls Voice Cloning provider -> creates clone)
  - `GET /clones` (also global `GET /api/v1/voices` for Settings Voice & Consent screen)
  - `DELETE /clones/:cloneId` (provider revoke/delete + hard DB purge + sample asset delete + `audit_log`)
  - `POST /tts-preview` (synthesizes sample phrase via TTS provider + records `tts_chars` usage)
- **Voice Calls (`/api/v1/personas/:personaId/calls`)**:
  - `POST /start` (creates `call_sessions`, checks `voice` quota, issues LiveKit-ready or mock room token)
  - `POST /:callId/heartbeat` & `POST /:callId/end` (records duration + transactional `voice_minute` usage increment)
- **Billing & Usage (`/api/v1/billing`)**:
  - `GET /summary` (current plan, renewal/cancel state, masked card, invoices, exact 5 usage bars with amber >=80% and red >=100% status)
  - `POST /checkout` (Stripe Checkout session or mock immediate plan upgrade to `Pro`)
  - `POST /portal` (Stripe Customer Portal URL)
  - `POST /cancel` (sets `cancelAtPeriodEnd` + audit log)
  - `POST /webhook` (Stripe webhook handler verifying `Stripe-Signature`, updates subscriptions & invoices idempotently; includes dev mock signature mode)
  - `GET /invoices` & `GET /invoices/:invoiceId/download`

---

## 4. Realtime Design (WebSocket `/ws` + SSE Fallback)

- Endpoint: `GET /ws?token=<accessJwt>` upgraded via `@fastify/websocket`.
- Authenticates user on handshake; joins in-memory/Redis PubSub channel `user:<userId>`.
- Events (Client -> Server):
  - `chat:send` `{ personaId, clientMessageId, content, replyToId }`
  - `typing:start` / `typing:stop` `{ personaId }`
  - `call:signal` `{ callId, personaId, type: 'offer'|'answer'|'ice'|'hangup', payload }`
- Events (Server -> Client):
  - `chat:thinking` `{ personaId }`
  - `chat:token` `{ personaId, messageId, delta, fullText }`
  - `chat:complete` `{ personaId, message, recalledMemories, usage }`
  - `chat:proactive` `{ personaId, message }`
  - `avatar:state` `{ personaId, state: 'idle'|'thinking'|'talking'|'listening'|'happy' }`
  - `usage:warning` `{ meterId, percent, status: 'amber'|'red' }`
  - `error` `{ code, message }` (e.g. `402_QUOTA_EXCEEDED`)
- REST fallback: `POST /api/v1/personas/:personaId/chat/messages?stream=sse` streams identical `data: {...}` SSE events for clients behind restrictive proxies.

---

## 5. AI, Memory & Voice Pipelines

### 5.1 Provider Abstractions
- `LlmProvider`: `streamChatCompletion(input)` and `completeJson<T>(input)`. Implementations: `MockLlmProvider` (Hinglish-aware, persona-relationship-aware deterministic replies + JSON memory extraction with zero API keys) and `OpenAiLlmProvider` (configurable via `LLM_PROVIDER=openai`, `OPENAI_API_KEY`, `LLM_MODEL`).
- `EmbeddingProvider`: `embed(text)` returning `number[1536]`. Implementations: `MockEmbeddingProvider` (deterministic unit-normalized seeded hash vector capturing token n-grams so semantic cosine similarity works predictably in tests!) and `OpenAiEmbeddingProvider`.
- `TtsProvider`: `synthesize({ text, voiceId })` returning WAV audio bytes + character count. `MockTtsProvider` generates a valid tiny silent/soft-tone WAV buffer cleanly.
- `SttProvider`: `transcribe({ audioBuffer, mimeType })` returning `{ text, durationSeconds }`. `MockSttProvider` returns realistic Hinglish transcripts.
- `VoiceCloneProvider`: `createClone({ name, sampleBuffer })` and `deleteClone(providerVoiceId)`.
- Every provider invocation runs through `MeteringService.trackAiCall(...)` recording tokens/characters/seconds, provider, model, and estimated `costMicroUsd` in `usage_events`.

### 5.2 Prompt Assembly (`backend/prompts/*.md`)
Versioned Markdown prompt templates loaded cleanly from `backend/prompts/`:
1. `partner.md`, `friend.md`, `mentor.md`, `memorial.md` (relationship rule blocks; `memorial.md` strictly forbids impersonation claims of being biologically alive/the literal deceased soul, enforces gentle grief-safe tone, and injects helpline resources on self-harm detection).
2. Personality modifiers computed from `(warmth, humor, curiosity, catchphrase, skills)`.
3. Retrieved Memory block: Top-$K$ (`k=6`) memories scored by:
   $$\text{score} = (\text{cosineSimilarity} \times 0.65) + (\text{importance} \times 0.2) + (\text{recencyDecay} \times 0.15) + (\text{pinned} ? 0.35 : 0)$$
   Strict owner+persona scoping; only queries other personas if `user_settings.cross_persona_memory === true`.
4. Recent conversation window (`last 14 messages`).

### 5.3 Memory Extraction & Ingestion Workers (BullMQ)
- **Chat Memory Extraction Job**: Debounced after persona replies. Skips immediately if `!userSettings.rememberNewConversations` or `!persona.memoryEnabled` or `!disabledPersonaIds` check fails. Extracts structured candidate facts `(content, category, type, importance)` -> embeds -> checks nearest existing memories (`cosine >= 0.88` dedupes/merges instead of duplicating) -> stores with `sourceMessageId`.
- **File Ingestion Job**: Supports WhatsApp `.txt` (and `.zip` chat exports via `jszip`/`yauzl-promise`), PDF (`pdf-parse`), Markdown/Journal `.txt/.md`. Parses turns/paragraphs into overlapping chunks -> embeds -> extracts top memories with `sourceFileId` + `source = file.name` -> creates an `ActivityEvent` (`"Indexed N lines from <filename>"`). Honest failure handling updates `files.parseStatus = 'failed'` + `parseError`.

---

## 6. Billing, Plans & Transactional Metering

Single source of truth: `backend/src/config/plans.ts`.

| Meter | Free Plan | Pro Plan (`$18/mo`) | Enforcement |
| :--- | :--- | :--- | :--- |
| `messages` | `150` / month | `2,000` / month | Hard `402 QUOTA_EXCEEDED` at 100% on Free (Pro allows amber warning at >=80% and clean 402 at 100%) |
| `voice` | `15` min / month | `120` min / month | Checked on voice-note/call start & end |
| `personas` | `2` | `10` | Checked in DB transaction when creating persona |
| `memory` | `10` MB | `50` MB | Measured by stored memory content + vector footprint (`usedMb`) |
| `files` | `5` | `25` | Checked before signing file upload |

All usage increments and monthly counter checks happen inside database transactions alongside the causing action (`db.transaction(...)`).

---

## 7. Security & Privacy Architecture

- **Owner Isolation (IDOR protection)**: Every domain repository method takes `ownerId` as first mandatory argument and filters every `SELECT`/`UPDATE`/`DELETE` with `and(eq(table.id, id), eq(table.ownerId, ownerId))`.
- **Auth Hygiene**: Passwords hashed with `argon2id` (`@node-rs/argon2` or `argon2`). Access tokens short-lived (`15m` JWT), refresh tokens opaque random strings stored hashed (`SHA-256`) in `sessions` with `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookies and automatic reuse detection/revocation.
- **Upload Safety**: Strict MIME & extension allowlist (`audio/wav`, `audio/mpeg`, `image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `text/plain`, `application/zip`), size limits (`25 MB` files, `10 MB` images/audio), magic-byte validation, EXIF metadata stripping on images via `sharp` (or pure Buffer JPEG/PNG segment sanitizer fallback), and pluggable `VirusScanner` hook before persistence.
- **Network & Headers**: Strict CORS restricted to `FRONTEND_ORIGIN`, `@fastify/helmet`, strict per-IP & per-user Redis rate limiters (tighter on `/auth/*`, uploads, and AI endpoints), `pino` JSON logs with `x-request-id` and redaction of passwords/tokens/cookies.

---

## 8. Build Order (Phased)

1. **Phase 1**: Project skeleton (`backend/`), strict `tsconfig.json`, `docker-compose.yml`, `Dockerfile`s, `.env.example`, centralized config (`env.ts`, `plans.ts`), Drizzle PostgreSQL + `pgvector` schema & migrations, DB/Redis/S3 abstractions, Auth (register, login, Google OAuth, refresh rotation, logout, verify/reset) + Settings APIs.
2. **Phase 2**: Personas CRUD, archive, personality sliders, avatar/loop asset upload + EXIF/scanner/S3 signed URLs.
3. **Phase 3**: Conversations, cursor pagination, REST send + SSE fallback + WebSocket `/ws` streaming, versioned prompt templates (`prompts/*.md`), Mock & OpenAI LLM providers, reactions, safety guardrails.
4. **Phase 4**: Embedding provider, semantic retrieval scoring, Memory Vault CRUD + search + export + wipe, async memory extraction & dedupe worker.
5. **Phase 5**: Voice pipeline (STT/TTS providers), Voice Consent verification workflow, Voice Clone CRUD (strict `403` consent gate), Call signaling + LiveKit/mock tokens & voice-minute metering.
6. **Phase 6**: File signed-upload + WhatsApp `.txt`/`.zip`, PDF, Journal parsing & BullMQ ingestion pipeline with progress/failure reporting.
7. **Phase 7**: Billing & metering enforcement (`Free`/`Pro` limits matching UI bars), Stripe Checkout/Portal/Webhook + mock mode, invoices.
8. **Phase 8**: Proactive follow-up scheduler (respecting timezone & quiet hours), GDPR export & typed-confirm `delete-account`, demo seed script, comprehensive Vitest unit + integration + IDOR + consent + E2E flow tests, thin typed frontend API client layer (`frontend/src/lib/apiClient.ts` without modifying frontend UI), `backend/README.md`.
