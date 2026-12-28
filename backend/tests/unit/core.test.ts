import { describe, it, expect, vi, afterEach } from "vitest";
import { loadEnv } from "../../src/config/env.js";
import {
  EMBEDDING_DIMS,
  GeminiEmbeddingProvider,
  GeminiLlmProvider,
  GroqLlmProvider,
  ProviderRateLimitError,
  createAiProviders,
  parseExtractedMemoriesJson,
} from "../../src/services/ai/providers.js";
import {
  PLANS,
  evaluateThresholdStatus,
  getPlanLimitForMeter,
} from "../../src/config/plans.js";
import {
  cosineSimilarity,
  scoreMemoryCandidate,
} from "../../src/services/memory/memoryService.js";
import { PromptBuilder, findMixedScriptWords } from "../../src/services/ai/promptBuilder.js";
import {
  buildDefaultSoul,
  generateCharacterGreeting,
  renderSoulPrompt,
} from "../../src/services/soul/soulService.js";
import { parseWhatsAppTextToChunks } from "../../src/services/files/ingestionService.js";
import {
  DefaultVirusScanner,
  stripImageMetadata,
} from "../../src/lib/uploadSecurity.js";
import { isWithinQuietHours } from "../../src/services/lifecycle/lifecycleService.js";

describe("Billing & Plan Metering Unit Tests", () => {
  it("defines matching Free and Pro limits in central plans config", () => {
    expect(PLANS.free.limits.personasTotal).toBe(2);
    expect(PLANS.pro.limits.personasTotal).toBe(10);
    expect(getPlanLimitForMeter("pro", "messages")).toBe(2000);
    expect(getPlanLimitForMeter("free", "voice")).toBe(15);
  });

  it("flags amber at >=80% and red at 100%", () => {
    expect(evaluateThresholdStatus(50, 100)).toEqual({ percent: 50, thresholdStatus: "ok" });
    expect(evaluateThresholdStatus(80, 100)).toEqual({ percent: 80, thresholdStatus: "amber" });
    expect(evaluateThresholdStatus(100, 120)).toEqual({ percent: 83, thresholdStatus: "amber" });
    expect(evaluateThresholdStatus(100, 100)).toEqual({ percent: 100, thresholdStatus: "red" });
  });
});

describe("Memory Cosine & Ranking Unit Tests", () => {
  it("computes cosine similarity accurately", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 5);
  });

  it("weights pinned and recent important memories higher", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    const pinnedScore = scoreMemoryCandidate({
      cosine: 0.6,
      importance: 0.8,
      pinned: true,
      createdAt: now,
      now,
    });
    const unpinnedScore = scoreMemoryCandidate({
      cosine: 0.6,
      importance: 0.8,
      pinned: false,
      createdAt: now,
      now,
    });
    expect(pinnedScore).toBeGreaterThan(unpinnedScore);
  });
});

describe("PromptBuilder & Safety Guardrails Unit Tests", () => {
  it("assembles memorial prompt with strict non-impersonation and helpline guardrails", () => {
    const builder = new PromptBuilder();
    const msgs = builder.buildConversationMessages({
      persona: {
        name: "Dada Ji",
        relationship: "memorial",
        tagline: "Memorial Archive",
        catchphrase: "Sab theek ho jayega beta",
        warmth: 95,
        humor: 70,
        curiosity: 80,
        formality: 40,
        skills: ["Family stories"],
      },
      recalledMemories: [
        {
          id: "m1",
          content: "Always reminded you to call Maa",
          source: "Family Archive",
          pinned: true,
          score: 0.99,
        },
      ],
      recentMessages: [{ sender: "user", content: "Missed you today" }],
      userMessage: "Tell me a story",
    });

    expect(msgs[0].role).toBe("system");
    expect(msgs[0].content).toContain("NEVER claim to be literally alive");
    expect(msgs[0].content).toContain("KIRAN 1800-599-0019");
    expect(msgs[0].content).toContain("[PINNED] Always reminded you to call Maa");
    expect(msgs.at(-1)?.content).toBe("Tell me a story");
  });
});

describe("WhatsApp Parser, EXIF Strip, Virus Scan & Quiet Hours Unit Tests", () => {
  it("parses WhatsApp export lines into readable chunks", () => {
    const sample = [
      "24/12/2026, 2:42 pm - Messages and calls are end-to-end encrypted.",
      "24/12/2026, 2:43 pm - Aarohi: Adrak chai peene chalein?",
      "24/12/2026, 2:44 pm - Om: Haan 5 baje milte hain Marine Drive pe.",
      "24/12/2026, 2:45 pm - Aarohi: <Media omitted>",
    ].join("\n");

    const chunks = parseWhatsAppTextToChunks(sample, 200);
    expect(chunks.length).toBe(1);
    expect(chunks[0]).toContain("Aarohi: Adrak chai peene chalein?");
    expect(chunks[0]).toContain("Marine Drive");
    expect(chunks[0]).not.toContain("<Media omitted>");
  });

  it("strips PNG metadata tEXt/eXIf chunks cleanly", () => {
    const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.concat([
      Buffer.from([0, 0, 0, 1]),
      Buffer.from("IHDR"),
      Buffer.from([1]),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const textData = Buffer.from("Camera=iPhone");
    const textChunk = Buffer.concat([
      Buffer.from([0, 0, 0, textData.length]),
      Buffer.from("tEXt"),
      textData,
      Buffer.from([0, 0, 0, 0]),
    ]);
    const iend = Buffer.concat([
      Buffer.from([0, 0, 0, 0]),
      Buffer.from("IEND"),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const dirtyPng = Buffer.concat([pngSig, ihdr, textChunk, iend]);
    const stripped = stripImageMetadata(dirtyPng, "image/png");
    expect(stripped.includes("Camera=iPhone")).toBe(false);
    expect(stripped.includes("IHDR")).toBe(true);
  });

  it("flags EICAR signature via VirusScanner", async () => {
    const scanner = new DefaultVirusScanner();
    const res = await scanner.scan(
      Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"),
      "bad.txt"
    );
    expect(res.clean).toBe(false);
  });

  it("evaluates IST quiet hours accurately", () => {
    // 18:00 UTC = 23:30 IST -> inside overnight quiet hours 23..8
    expect(
      isWithinQuietHours(new Date("2026-12-27T18:00:00Z"), "Asia/Kolkata (IST, UTC+5:30)", 23, 8)
    ).toBe(true);
    // 06:00 UTC = 11:30 IST -> daytime, allowed
    expect(
      isWithinQuietHours(new Date("2026-12-27T06:00:00Z"), "Asia/Kolkata (IST, UTC+5:30)", 23, 8)
    ).toBe(false);
  });
});

function sseStream(events: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const ev of events) {
        controller.enqueue(encoder.encode(`${ev}\n\n`));
      }
      controller.close();
    },
  });
}

describe("Free LLM Providers (Gemini & Groq) Unit Tests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fails fast with missing key error when real provider selected without key", () => {
    expect(() =>
      createAiProviders(loadEnv({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: "" }))
    ).toThrow(/GEMINI_API_KEY/);

    expect(() =>
      createAiProviders(loadEnv({ LLM_PROVIDER: "groq", GROQ_API_KEY: "" }))
    ).toThrow(/GROQ_API_KEY/);

    expect(() =>
      createAiProviders(loadEnv({ LLM_PROVIDER: "openai", OPENAI_API_KEY: "" }))
    ).toThrow(/OPENAI_API_KEY/);

    expect(() =>
      createAiProviders(loadEnv({ EMBEDDING_PROVIDER: "gemini", GEMINI_API_KEY: "" }))
    ).toThrow(/GEMINI_API_KEY/);
  });

  it("parses clean distilled memories from fenced or wrapped JSON", () => {
    const fenced = '```json\n{"items":[{"content":"Behen ka birthday 14 February hai","category":"person","type":"semantic","importance":0.95}]}\n```';
    const items = parseExtractedMemoriesJson(fenced);
    expect(items).toEqual([
      {
        content: "Behen ka birthday 14 February hai",
        category: "person",
        type: "semantic",
        importance: 1,
        importanceScore: 10,
        emotionTag: "neutral",
      },
    ]);
    expect(parseExtractedMemoriesJson("not json")).toEqual([]);
  });

  it("streams Gemini SSE chunks and extracts memories cleanly", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          sseStream([
            'data: {"candidates":[{"content":{"parts":[{"text":"Arre "}]}}]}',
            'data: {"candidates":[{"content":{"parts":[{"text":"bilkul!"}]}}],"usageMetadata":{"promptTokenCount":40,"candidatesTokenCount":6}}',
          ]),
          { status: 200, headers: { "Content-Type": "text/event-stream" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: '{"items":[{"content":"Behen ka birthday 14 February hai","category":"person","type":"semantic","importance":0.9}]}',
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 18 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new GeminiLlmProvider("fake-key", "gemini-2.5-flash");
    const deltas: string[] = [];
    const res = await provider.streamChatCompletion({
      messages: [
        { role: "system", content: "You are Aarohi." },
        { role: "user", content: "Chai?" },
      ],
      personaName: "Aarohi",
      relationship: "partner",
      catchphrase: "Batao",
      onToken: (d) => {
        deltas.push(d);
      },
    });

    expect(res.text).toBe("Arre bilkul!");
    expect(deltas).toEqual(["Arre ", "bilkul!"]);
    expect(res.promptTokens).toBe(40);
    expect(res.completionTokens).toBe(6);

    const extracted = await provider.extractJsonMemories({
      prompt: "Extract facts",
      userMessage: "Meri behen ka birthday 14 February ko hota hai yaad rakhna",
    });
    expect(extracted.items[0]?.content).toBe("Behen ka birthday 14 February hai");
  });

  it("streams Groq OpenAI-compatible SSE chunks and throws typed 429 error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          sseStream([
            'data: {"choices":[{"delta":{"content":"Haan "}}]}',
            'data: {"choices":[{"delta":{"content":"yaad hai."}}],"usage":{"prompt_tokens":32,"completion_tokens":5}}',
            "data: [DONE]",
          ]),
          { status: 200, headers: { "Content-Type": "text/event-stream" } }
        )
      )
      .mockResolvedValueOnce(new Response("rate limit exceeded", { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);

    const provider = new GroqLlmProvider("fake-groq-key", "openai/gpt-oss-120b");
    const res = await provider.streamChatCompletion({
      messages: [{ role: "user", content: "Yaad hai?" }],
      personaName: "Kabir",
      relationship: "friend",
      catchphrase: "Scene solid",
      onToken: () => {},
    });
    expect(res.text).toBe("Haan yaad hai.");
    expect(res.provider).toBe("groq");

    await expect(
      provider.streamChatCompletion({
        messages: [{ role: "user", content: "Hi" }],
        personaName: "Kabir",
        relationship: "friend",
        catchphrase: "Scene solid",
        onToken: () => {},
      })
    ).rejects.toBeInstanceOf(ProviderRateLimitError);
  });

  it("normalizes Gemini embeddings to match 1536-dim DB schema", async () => {
    const values = Array.from({ length: EMBEDDING_DIMS }, (_, i) => (i === 0 ? 3 : i === 1 ? 4 : 0));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ embedding: { values } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const embedder = new GeminiEmbeddingProvider("fake-key", "gemini-embedding-001");
    const result = await embedder.embed("adrak chai");
    expect(result.vector).toHaveLength(EMBEDDING_DIMS);
    expect(result.vector[0]).toBeCloseTo(0.6, 5);
    expect(result.vector[1]).toBeCloseTo(0.8, 5);
  });

  it("flags mixed Roman+Devanagari script words inside a single token", () => {
    expect(findMixedScriptWords("chupचाप so jao")).toEqual(["chupचाप"]);
    expect(findMixedScriptWords("chup-chap so jao")).toEqual([]);
    expect(findMixedScriptWords("चुपचाप सो जाओ")).toEqual([]);
  });

  it("builds versioned Soul prompt, injects Skills before memories, and generates in-character greeting without catchphrase", () => {
    const soul = buildDefaultSoul({
      name: "Diya",
      relationship: "friend",
      petName: "Yaar",
      languageScript: "roman-hinglish",
      description: "Warm college buddy who jokes about chai",
      signaturePhrases: ["Warm Hinglish friend"],
    });
    const rendered = renderSoulPrompt(soul);
    expect(rendered).toContain("SOUL IDENTITY DOCUMENT (Diya)");
    expect(rendered).toContain('Address the user naturally as: "Yaar"');
    expect(rendered).toContain("Roman Hinglish ONLY");

    const greeting = generateCharacterGreeting(soul);
    expect(greeting).toContain("Yaar");
    expect(greeting).toContain("Diya");
    expect(greeting).not.toContain("Warm Hinglish friend");

    const builder = new PromptBuilder();
    const msgs = builder.buildConversationMessages({
      persona: {
        name: "Diya",
        relationship: "friend",
        tagline: "Friend",
        catchphrase: "Warm Hinglish friend",
        warmth: 85,
        humor: 75,
        curiosity: 80,
        formality: 20,
        skills: ["Daily check-ins", "Study buddy"],
        soulPrompt: rendered,
      },
      recalledMemories: [
        { id: "m1", content: "Loves adrak chai", source: "Chat", pinned: true, score: 0.9 },
      ],
      recentMessages: [],
      userMessage: "Hi",
    });

    const sys = msgs[0].content;
    expect(sys.indexOf("SOUL IDENTITY DOCUMENT")).toBeLessThan(sys.indexOf("ACTIVE SKILLS:"));
    expect(sys.indexOf("ACTIVE SKILLS:")).toBeLessThan(sys.indexOf("RECALLED LONG-TERM MEMORIES"));
    expect(sys).toContain("SKILL [Study Buddy]");
  });

  it("parses deep memory types with 1-10 importanceScore and emotionTag", () => {
    const raw = JSON.stringify({
      items: [
        {
          content: "Gets anxious before presentations; ginger tea helps",
          type: "emotional",
          category: "habit",
          importanceScore: 9,
          emotionTag: "anxious",
        },
      ],
    });
    const items = parseExtractedMemoriesJson(raw);
    expect(items[0]).toMatchObject({
      type: "emotional",
      importanceScore: 9,
      importance: 0.9,
      emotionTag: "anxious",
    });
  });
});
