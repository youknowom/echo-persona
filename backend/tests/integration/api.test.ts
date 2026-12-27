import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { loadEnv } from "../../src/config/env.js";
import { buildAppContext, type AppContext } from "../../src/context.js";
import { createApp } from "../../src/app.js";
import { seedDemoArchive } from "../../src/db/seed.js";

function extractRefreshCookie(setCookieHeader: string | string[] | undefined): string {
  const arr = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
    ? [setCookieHeader]
    : [];
  const row = arr.find((c) => c.startsWith("echo_refresh="));
  return row ? row.split(";")[0] : "";
}

function buildMultipart(params: {
  fieldName?: string;
  filename: string;
  mimeType: string;
  content: Buffer;
}): { boundary: string; payload: Buffer } {
  const boundary = `----EchoBoundary${Date.now()}`;
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${params.fieldName ?? "file"}"; filename="${params.filename}"\r\nContent-Type: ${params.mimeType}\r\n\r\n`
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { boundary, payload: Buffer.concat([head, params.content, tail]) };
}

describe("Echo Persona Backend Integration Suite (Postgres + pgvector + Mock AI)", () => {
  let ctx: AppContext;
  let app: FastifyInstance;
  let baseUrl: string;

  let userAToken = "";
  let userARefresh = "";
  let userBToken = "";
  let userBPersonaId = "";
  let userAPersonaId = "";
  let userAMsgId = "";
  let userAMemId = "";
  let userACloneId = "";
  let exportJobId = "";
  let exportDownloadPath = "";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      DB_MODE: "pglite",
      QUEUE_MODE: "memory",
      STORAGE_MODE: "local",
      LLM_PROVIDER: "mock",
      EMBEDDING_PROVIDER: "mock",
      TTS_PROVIDER: "mock",
      STT_PROVIDER: "mock",
      VOICE_CLONE_PROVIDER: "mock",
      CALL_PROVIDER: "mock",
      BILLING_MODE: "mock",
      PORT: 0,
    });
    ctx = await buildAppContext(env, {
      runMigrations: true,
      runWorkerInProcess: true,
      inMemoryStorage: true,
    });
    app = await createApp(ctx);
    const address = await app.listen({ port: 0, host: "127.0.0.1" });
    baseUrl = address;
  });

  afterAll(async () => {
    if (app) await app.close();
    if (ctx) await ctx.close();
  });

  it("1. Health, OpenAPI /docs, and Idempotent Demo Seed", async () => {
    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().ok).toBe(true);

    const ready = await app.inject({ method: "GET", url: "/ready" });
    expect(ready.statusCode).toBe(200);
    expect(ready.json().ready).toBe(true);

    const docs = await app.inject({ method: "GET", url: "/docs/json" });
    expect(docs.statusCode).toBe(200);
    expect(docs.json().openapi).toBeDefined();

    const s1 = await seedDemoArchive(ctx);
    expect(s1.alreadySeeded).toBe(false);
    const s2 = await seedDemoArchive(ctx);
    expect(s2.alreadySeeded).toBe(true);
  });

  it("2. Auth flow: register, verify email, login, refresh rotation + reuse revoke, logout, Google mock OAuth", async () => {
    const regA = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Alice User",
        email: "alice@example.com",
        password: "StrongPassword123!",
      },
    });
    expect(regA.statusCode).toBe(201);
    const regBody = regA.json();
    expect(regBody.accessToken).toBeTruthy();
    expect(regBody.user.emailVerified).toBe(false);
    userAToken = regBody.accessToken;
    userARefresh = extractRefreshCookie(regA.headers["set-cookie"]);
    expect(userARefresh).toContain("echo_refresh=");

    const verifyRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/verify-email",
      payload: { token: regBody.verificationToken },
    });
    expect(verifyRes.statusCode).toBe(200);

    // Refresh rotates cookie
    const refreshRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: userARefresh },
    });
    expect(refreshRes.statusCode).toBe(200);
    const rotatedCookie = extractRefreshCookie(refreshRes.headers["set-cookie"]);
    expect(rotatedCookie).not.toBe(userARefresh);
    userAToken = refreshRes.json().accessToken;

    // Reusing old refresh token triggers reuse protection (401 + session revocation)
    const reuseRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: userARefresh },
    });
    expect(reuseRes.statusCode).toBe(401);

    // Re-login cleanly
    const loginA = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "alice@example.com", password: "StrongPassword123!" },
    });
    expect(loginA.statusCode).toBe(200);
    userAToken = loginA.json().accessToken;
    userARefresh = extractRefreshCookie(loginA.headers["set-cookie"]);

    // Register User B via Google mock OAuth
    const regB = await app.inject({
      method: "POST",
      url: "/api/v1/auth/google/callback",
      payload: {
        mockProfile: {
          sub: "google-sub-user-b",
          email: "bob@example.com",
          name: "Bob User",
        },
      },
    });
    expect(regB.statusCode).toBe(200);
    userBToken = regB.json().accessToken;
  });

  it("3. Persona Studio validation, Free plan limit (402), and Consent Guard (403)", async () => {
    // Reject missing/short name
    const badName = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { name: "A", relationship: "partner" },
    });
    expect(badName.statusCode).toBe(400);

    // Reject voice clone in studio when consentVerified !== true
    const consentBlocked = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: {
        name: "Aarohi Companion",
        relationship: "partner",
        requestVoiceClone: true,
        consentVerified: false,
      },
    });
    expect(consentBlocked.statusCode).toBe(403);
    expect(consentBlocked.json().error.code).toBe("CONSENT_REQUIRED");

    // Create 2 personas (Free limit = 2)
    const p1 = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: {
        name: "Aarohi Companion",
        relationship: "partner",
        catchphrase: "Chai piya?",
      },
    });
    expect(p1.statusCode).toBe(201);
    userAPersonaId = p1.json().persona.id;

    const p2 = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { name: "Meera Mentor", relationship: "mentor" },
    });
    expect(p2.statusCode).toBe(201);

    // 3rd persona on Free hits 402 QUOTA_EXCEEDED
    const p3Blocked = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { name: "Dada Ji", relationship: "memorial" },
    });
    expect(p3Blocked.statusCode).toBe(402);
    expect(p3Blocked.json().error.code).toBe("QUOTA_EXCEEDED");

    // Create User B's persona for IDOR tests
    const pB = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userBToken}` },
      payload: { name: "Bob Friend", relationship: "friend" },
    });
    expect(pB.statusCode).toBe(201);
    userBPersonaId = pB.json().persona.id;
  });

  it("4. WebSocket & SSE streaming chat + automatic memory extraction + recall provenance", async () => {
    // Send over WebSocket /ws
    const wsUrl = baseUrl.replace("http://", "ws://") + `/ws?token=${userAToken}`;
    const events: Array<{ event: string; data: Record<string, unknown> }> = [];

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error("WebSocket timeout"));
      }, 8000);

      ws.onmessage = (ev: MessageEvent) => {
        const msg = JSON.parse(String(ev.data)) as { event: string; data: Record<string, unknown> };
        events.push(msg);
        if (msg.event === "connected") {
          ws.send(
            JSON.stringify({
              event: "chat:send",
              data: {
                personaId: userAPersonaId,
                text: "My product pitch demo is scheduled on Friday at 3 PM and I love adrak chai.",
              },
            })
          );
        }
        if (msg.event === "chat:complete") {
          clearTimeout(timer);
          ws.close();
          resolve();
        }
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error("WebSocket error"));
      };
    });

    expect(events.some((e) => e.event === "chat:token")).toBe(true);
    expect(events.some((e) => e.event === "avatar:state")).toBe(true);
    const completeEvt = events.find((e) => e.event === "chat:complete");
    expect(completeEvt).toBeDefined();

    // Extracted memory appears in Memory Vault
    const vaultRes = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userAPersonaId}/memories`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(vaultRes.statusCode).toBe(200);
    const memList = vaultRes.json().memories as Array<{ id: string; content: string }>;
    expect(memList.length).toBeGreaterThanOrEqual(1);
    expect(memList[0].content).toContain("Friday at 3 PM");
    userAMemId = memList[0].id;

    // Subsequent SSE chat turn recalls the stored memory
    const sseRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/chat/messages?stream=sse`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { text: "Hey, any reminder about my Friday product pitch demo?" },
    });
    expect(sseRes.statusCode).toBe(200);
    expect(sseRes.body).toContain("event: token");
    expect(sseRes.body).toContain("event: complete");
    expect(sseRes.body).toContain("recalledMemories");

    const hist = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userAPersonaId}/chat`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(hist.statusCode).toBe(200);
    userAMsgId = hist.json().messages[0].id;

    // Reaction toggle works
    const reactRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/chat/messages/${userAMsgId}/reactions`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { emoji: "❤️" },
    });
    expect(reactRes.statusCode).toBe(200);
    expect(reactRes.json().message.reactions).toContain("❤️");
  });

  it("5. Voice Consent Gate (403 -> verify -> clone -> delete) + Voice Note round-trip + Call metering", async () => {
    // Upload voice sample
    const mp = buildMultipart({
      filename: "sample.wav",
      mimeType: "audio/wav",
      content: Buffer.from("RIFF0000WAVEfmt "),
    });
    const sampleRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/voice/sample`,
      headers: {
        authorization: `Bearer ${userAToken}`,
        "content-type": `multipart/form-data; boundary=${mp.boundary}`,
      },
      payload: mp.payload,
    });
    expect(sampleRes.statusCode).toBe(201);
    userACloneId = sampleRes.json().voiceClone.id;
    expect(sampleRes.json().voiceClone.consentStatus).toBe("pending");

    // Attempt clone BEFORE consent verification -> MUST return 403 CONSENT_REQUIRED
    const blockedClone = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/voice/clone`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { cloneId: userACloneId, voiceName: "Aarohi Cloned" },
    });
    expect(blockedClone.statusCode).toBe(403);
    expect(blockedClone.json().error.code).toBe("CONSENT_REQUIRED");

    // Verify consent
    const verifyConsent = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/voice/consent/verify`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: {
        cloneId: userACloneId,
        accepted: true,
        statement: "I explicitly confirm voice cloning permission for private archive use.",
      },
    });
    expect(verifyConsent.statusCode).toBe(200);
    expect(verifyConsent.json().voiceClone.consentStatus).toBe("verified");

    // Now clone succeeds!
    const createdClone = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/voice/clone`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { cloneId: userACloneId, voiceName: "Aarohi Cloned" },
    });
    expect(createdClone.statusCode).toBe(201);
    expect(createdClone.json().voiceClone.providerVoiceId).toContain("mock_vc_");

    // Voice note upload -> STT -> reply -> TTS audio URL
    const vn = buildMultipart({
      filename: "note.wav",
      mimeType: "audio/wav",
      content: Buffer.alloc(4096, 1),
    });
    const vnRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/chat/voice-notes`,
      headers: {
        authorization: `Bearer ${userAToken}`,
        "content-type": `multipart/form-data; boundary=${vn.boundary}`,
      },
      payload: vn.payload,
    });
    expect(vnRes.statusCode).toBe(200);
    expect(vnRes.json().transcript).toBeTruthy();
    expect(vnRes.json().replyAudioUrl).toContain("/api/v1/storage/signed");

    // Start & End call session meters voice minutes
    const callStart = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/calls/start`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(callStart.statusCode).toBe(201);
    const callId = callStart.json().callId;

    const callEnd = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/calls/${callId}/end`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { durationSeconds: 95 },
    });
    expect(callEnd.statusCode).toBe(200);
    expect(callEnd.json().minutesBilled).toBe(2);

    // Delete clone revokes upstream + removes DB row
    const delClone = await app.inject({
      method: "DELETE",
      url: `/api/v1/voices/${userACloneId}`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(delClone.statusCode).toBe(200);
  });

  it("6. WhatsApp file ingestion (signed URL + direct) & IDOR isolation tests", async () => {
    // Signed upload URL flow
    const whatsappContent = [
      "25/12/2026, 9:00 pm - Aarohi: Tomorrow morning 7am coffee walk at Bandstand!",
      "25/12/2026, 9:01 pm - Om: Done! Bringing croissants.",
    ].join("\n");

    const signedInit = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/files/upload-url`,
      headers: { authorization: `Bearer ${userAToken}` },
      payload: {
        filename: "whatsapp_bandstand.txt",
        mimeType: "text/plain",
        sizeBytes: Buffer.byteLength(whatsappContent),
      },
    });
    expect(signedInit.statusCode).toBe(201);
    const { file, uploadUrl } = signedInit.json();

    const putRes = await app.inject({
      method: "PUT",
      url: uploadUrl,
      headers: { "content-type": "text/plain" },
      payload: whatsappContent,
    });
    expect(putRes.statusCode).toBe(200);

    const completeRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/files/${file.id}/complete`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.json().job.status).toBe("completed");
    expect(completeRes.json().job.memoriesCreated).toBeGreaterThanOrEqual(1);

    // STRICT IDOR CHECKS: User B tries reading/modifying User A resources -> 404 everywhere
    const idorPersona = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userAPersonaId}`,
      headers: { authorization: `Bearer ${userBToken}` },
    });
    expect(idorPersona.statusCode).toBe(404);

    const idorChat = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userAPersonaId}/chat`,
      headers: { authorization: `Bearer ${userBToken}` },
    });
    expect(idorChat.statusCode).toBe(404);

    const idorMemPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/personas/${userAPersonaId}/memories/${userAMemId}`,
      headers: { authorization: `Bearer ${userBToken}` },
      payload: { content: "Hacked!" },
    });
    expect(idorMemPatch.statusCode).toBe(404);

    const idorMemDelete = await app.inject({
      method: "DELETE",
      url: `/api/v1/personas/${userAPersonaId}/memories/${userAMemId}`,
      headers: { authorization: `Bearer ${userBToken}` },
    });
    expect(idorMemDelete.statusCode).toBe(404);

    const idorFiles = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userAPersonaId}/files`,
      headers: { authorization: `Bearer ${userBToken}` },
    });
    expect(idorFiles.statusCode).toBe(404);

    // Ensure User B cannot access User B's persona as User A either
    const idorReverse = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${userBPersonaId}`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(idorReverse.statusCode).toBe(404);
  });

  it("7. Billing usage bars move, Stripe webhook upgrades Free -> Pro, proactive runs, export downloads & delete account purges", async () => {
    const beforeBill = await app.inject({
      method: "GET",
      url: "/api/v1/billing/summary",
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(beforeBill.statusCode).toBe(200);
    const metersBefore = beforeBill.json().metrics as Array<{ id: string; used: number }>;
    expect(metersBefore.find((m) => m.id === "messages")?.used).toBeGreaterThanOrEqual(4);
    expect(metersBefore.find((m) => m.id === "voice")?.used).toBeGreaterThanOrEqual(2);
    expect(metersBefore.find((m) => m.id === "personas")?.used).toBe(2);
    expect(metersBefore.find((m) => m.id === "files")?.used).toBe(1);

    // Fetch User A id via /me
    const meRes = await app.inject({
      method: "GET",
      url: "/api/v1/me",
      headers: { authorization: `Bearer ${userAToken}` },
    });
    const userAId = meRes.json().id;

    // Billing webhook upgrades Alice to Pro
    const whRes = await app.inject({
      method: "POST",
      url: "/api/v1/billing/webhook",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test_123",
            amount_paid: 1800,
            metadata: { userId: userAId, planId: "pro" },
          },
        },
      }),
    });
    expect(whRes.statusCode).toBe(200);

    // Now Alice (Pro) CAN create a 3rd persona
    const p3 = await app.inject({
      method: "POST",
      url: "/api/v1/personas",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { name: "Dada Ji Memorial", relationship: "memorial" },
    });
    expect(p3.statusCode).toBe(201);

    // Trigger manual proactive check-in
    const proRes = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${userAPersonaId}/chat/proactive`,
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(proRes.statusCode).toBe(200);
    expect(proRes.json().message.isProactive).toBe(true);

    // GDPR Export -> download signed JSON archive
    const expRes = await app.inject({
      method: "POST",
      url: "/api/v1/me/export",
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(expRes.statusCode).toBe(200);
    exportJobId = expRes.json().id;
    exportDownloadPath = expRes.json().downloadUrl;
    expect(expRes.json().status).toBe("completed");
    expect(exportDownloadPath).toContain("/api/v1/storage/signed");

    const archiveRes = await app.inject({
      method: "GET",
      url: exportDownloadPath,
    });
    expect(archiveRes.statusCode).toBe(200);
    const archiveJson = archiveRes.json();
    expect(archiveJson.user.email).toBe("alice@example.com");
    expect(archiveJson.personas.length).toBe(3);
    expect(archiveJson.memories.length).toBeGreaterThanOrEqual(1);

    // Wrong confirmation blocked on delete-account
    const badDel = await app.inject({
      method: "POST",
      url: "/api/v1/me/delete-account",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { confirmation: "NO" },
    });
    expect(badDel.statusCode).toBe(400);

    // Valid delete-account purges everything
    const delRes = await app.inject({
      method: "POST",
      url: "/api/v1/me/delete-account",
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { confirmation: "DELETE" },
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().deleted).toBe(true);

    // After deletion, Alice's JWT returns 401 and archive URL returns 404
    const afterMe = await app.inject({
      method: "GET",
      url: "/api/v1/me",
      headers: { authorization: `Bearer ${userAToken}` },
    });
    expect(afterMe.statusCode).toBe(401);

    const afterArchive = await app.inject({
      method: "GET",
      url: exportDownloadPath,
    });
    expect(afterArchive.statusCode).toBe(404);
    expect(exportJobId).toBeTruthy();
  });

  it("8. Memory privacy controls (remember=false & crossPersona=false isolation), EICAR upload rejection & forgot/reset password", async () => {
    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Priya Security",
        email: "priya@example.com",
        password: "InitialPassword123!",
      },
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().accessToken as string;

    // Create 2 personas
    const p1 = (
      await app.inject({
        method: "POST",
        url: "/api/v1/personas",
        headers: { authorization: `Bearer ${token}` },
        payload: { name: "Persona One", relationship: "partner" },
      })
    ).json().persona.id as string;
    const p2 = (
      await app.inject({
        method: "POST",
        url: "/api/v1/personas",
        headers: { authorization: `Bearer ${token}` },
        payload: { name: "Persona Two", relationship: "friend" },
      })
    ).json().persona.id as string;

    // Store unique memory in Persona One
    await app.inject({
      method: "POST",
      url: `/api/v1/personas/${p1}/memories`,
      headers: { authorization: `Bearer ${token}` },
      payload: { content: "Secret mango milkshake preference on Sundays", pinned: true },
    });

    // crossPersonaMemory is OFF by default -> Persona Two must NOT recall Persona One memory
    const p2ChatIsolated = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${p2}/chat/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { text: "What drink do I like on Sundays?" },
    });
    expect(p2ChatIsolated.statusCode).toBe(200);
    expect(p2ChatIsolated.json().recalledMemories.length).toBe(0);

    // Disable rememberNewConversations -> sending memorable statement does NOT save to vault
    await app.inject({
      method: "PATCH",
      url: "/api/v1/me/settings/memory-controls",
      headers: { authorization: `Bearer ${token}` },
      payload: { rememberNewConversations: false },
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/personas/${p2}/chat/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { text: "I love blue cycling helmets for morning rides." },
    });
    const p2Mems = await app.inject({
      method: "GET",
      url: `/api/v1/personas/${p2}/memories`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(p2Mems.json().memories.length).toBe(0);

    // Enable crossPersonaMemory -> Persona Two CAN now recall Persona One memory when toggled ON
    await app.inject({
      method: "PATCH",
      url: "/api/v1/me/settings/memory-controls",
      headers: { authorization: `Bearer ${token}` },
      payload: { crossPersonaMemory: true },
    });
    const p2ChatShared = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${p2}/chat/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { text: "Do you remember my Sunday mango milkshake preference?" },
    });
    expect(p2ChatShared.statusCode).toBe(200);
    expect(p2ChatShared.json().recalledMemories.length).toBeGreaterThanOrEqual(1);
    expect(p2ChatShared.json().recalledMemories[0].content).toContain("mango milkshake");

    // EICAR virus payload rejected on direct upload
    const badMp = buildMultipart({
      filename: "eicar.txt",
      mimeType: "text/plain",
      content: Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"),
    });
    const scanRejected = await app.inject({
      method: "POST",
      url: `/api/v1/personas/${p1}/files/upload`,
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": `multipart/form-data; boundary=${badMp.boundary}`,
      },
      payload: badMp.payload,
    });
    expect(scanRejected.statusCode).toBe(400);

    // Forgot + Reset password works
    const forgot = await app.inject({
      method: "POST",
      url: "/api/v1/auth/forgot-password",
      payload: { email: "priya@example.com" },
    });
    expect(forgot.statusCode).toBe(200);
    const reset = await app.inject({
      method: "POST",
      url: "/api/v1/auth/reset-password",
      payload: {
        token: forgot.json().resetToken,
        newPassword: "UpdatedPassword456!",
      },
    });
    expect(reset.statusCode).toBe(200);

    const newLogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "priya@example.com", password: "UpdatedPassword456!" },
    });
    expect(newLogin.statusCode).toBe(200);
  });
});
