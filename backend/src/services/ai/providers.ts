import crypto from "node:crypto";
import type { EnvConfig } from "../../config/env.js";

export class ProviderRateLimitError extends Error {
  public readonly status = 429;
  constructor(public readonly provider: string, detail?: string) {
    super(`${provider} rate limit (429)${detail ? `: ${detail}` : ""}`);
    this.name = "ProviderRateLimitError";
  }
}

export interface ChatPromptMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmStreamInput {
  messages: ChatPromptMessage[];
  personaName: string;
  relationship: "partner" | "friend" | "mentor" | "memorial";
  catchphrase: string;
  recalledMemory?: string;
  onToken: (delta: string) => void | Promise<void>;
}

export interface LlmCompletionResult {
  text: string;
  model: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  costMicroUsd: number;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  streamChatCompletion(input: LlmStreamInput): Promise<LlmCompletionResult>;
  extractJsonMemories(input: {
    prompt: string;
    userMessage: string;
  }): Promise<{
    items: Array<{
      content: string;
      category: "preference" | "event" | "person" | "habit";
      type: "episodic" | "semantic" | "emotional" | "relational" | "procedural" | "preference";
      importance: number;
      importanceScore?: number;
      emotionTag?: string;
    }>;
    promptTokens: number;
    completionTokens: number;
  }>;
}

export interface EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  embed(text: string): Promise<{ vector: number[]; tokens: number; costMicroUsd: number }>;
}

export interface TtsProvider {
  readonly name: string;
  synthesize(params: {
    text: string;
    voiceId?: string | null;
  }): Promise<{ audioBuffer: Buffer; mimeType: string; durationSec: number; chars: number }>;
}

export interface SttProvider {
  readonly name: string;
  transcribe(params: {
    audioBuffer: Buffer;
    mimeType: string;
  }): Promise<{ text: string; durationSec: number }>;
}

export interface VoiceCloneProvider {
  readonly name: string;
  createClone(params: { name: string; sampleBuffer: Buffer }): Promise<{ providerVoiceId: string }>;
  deleteClone(providerVoiceId: string): Promise<void>;
}

export interface CallProvider {
  readonly name: string;
  issueRoomToken(params: {
    roomName: string;
    identity: string;
    personaName: string;
  }): Promise<{ token: string; serverUrl: string; provider: string }>;
}

// ---------------------------------------------------------------------------
// 1. LLM Providers (Mock + OpenAI)
// ---------------------------------------------------------------------------

const CRISIS_REGEX = /\b(suicide|kill myself|end my life|self[- ]?harm|want to die)\b/i;

export class MockLlmProvider implements LlmProvider {
  public readonly name = "mock";
  public readonly model = "echo-mock-v1";

  async streamChatCompletion(input: LlmStreamInput): Promise<LlmCompletionResult> {
    const lastUser =
      [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const lower = lastUser.toLowerCase();

    let text = "";
    if (CRISIS_REGEX.test(lastUser)) {
      text =
        "I care about your safety. Please reach out to someone you trust or call KIRAN (1800-599-0019 in India) or 988 (US/Canada) right now—you don't have to carry this alone.";
    } else if (
      input.relationship === "memorial" &&
      /(are you alive|really dead|real ghost|truly back)/i.test(lastUser)
    ) {
      text = `Beta, main ${input.personaName} ka ek private memory archive hoon—real living person nahi. Par jo yaadein aur baatein humne save ki hain, woh hamesha tumhare saath hain.`;
    } else if (lower.includes("chai") || lower.includes("coffee") || lower.includes("tired")) {
      text =
        input.relationship === "memorial"
          ? "Haan beta, ek cup garam chai le lo aur thoda aaram karo. Kaam toh roz chalta rahega."
          : "Bilkul, abhi ek cup adrak chai lo aur 10 min screen se break lo. Phir fresh mind se baat karte hain.";
    } else if (input.recalledMemory) {
      text = `${input.catchphrase} Waise mujhe yaad hai: "${input.recalledMemory}" — ispar kya update hai?`;
    } else if (input.relationship === "mentor") {
      text = `Let's break this down clearly: what is the one bottleneck blocking progress on "${lastUser.slice(0, 60)}"?`;
    } else if (input.relationship === "friend") {
      text = `Arre scene solid lag raha hai! Batao aage ka plan kya hai—"${lastUser.slice(0, 50)}" pe kaam shuru?`;
    } else {
      text = `${input.catchphrase} Achha laga sunke—aur batao aaj din kaisa chal raha hai?`;
    }

    const words = text.split(" ");
    for (let i = 0; i < words.length; i += 1) {
      const prefix = i === 0 ? "" : " ";
      await input.onToken(prefix + words[i]);
    }

    const promptTokens = Math.max(20, Math.ceil(JSON.stringify(input.messages).length / 4));
    const completionTokens = Math.max(10, words.length * 2);
    return {
      text,
      model: this.model,
      provider: this.name,
      promptTokens,
      completionTokens,
      costMicroUsd: 0,
    };
  }

  async extractJsonMemories(input: { prompt: string; userMessage: string }) {
    const trimmed = input.userMessage.trim();
    const items: Array<{
      content: string;
      category: "preference" | "event" | "person" | "habit";
      type: "episodic" | "semantic" | "preference";
      importance: number;
    }> = [];

    if (trimmed.length >= 18 && !trimmed.endsWith("?")) {
      const lower = trimmed.toLowerCase();
      let category: "preference" | "event" | "person" | "habit" = "event";
      let type: "episodic" | "semantic" | "preference" = "episodic";
      let importance = 0.65;

      if (/\b(prefer|love|like|favorite|chai|coffee|pasand)\b/.test(lower)) {
        category = "preference";
        type = "preference";
        importance = 0.78;
      } else if (/\b(maa|mom|dad|sister|brother|friend|partner)\b/.test(lower)) {
        category = "person";
        type = "semantic";
        importance = 0.82;
      } else if (/\b(always|usually|every morning|every night|habit)\b/.test(lower)) {
        category = "habit";
        type = "semantic";
        importance = 0.72;
      } else if (/\b(friday|tomorrow|trip|pitch|meeting|birthday|kal)\b/.test(lower)) {
        category = "event";
        type = "episodic";
        importance = 0.85;
      }

      if (
        category !== "event" ||
        /\b(friday|tomorrow|trip|pitch|meeting|birthday|kal|going|plan|demo)\b/.test(lower) ||
        trimmed.length > 36
      ) {
        items.push({
          content: trimmed.slice(0, 280),
          category,
          type,
          importance,
        });
      }
    }

    return {
      items,
      promptTokens: Math.ceil(trimmed.length / 4),
      completionTokens: 24,
    };
  }
}

export class OpenAiLlmProvider implements LlmProvider {
  public readonly name = "openai";
  public readonly model: string;

  constructor(private readonly apiKey: string, model: string) {
    this.model = model;
  }

  async streamChatCompletion(input: LlmStreamInput): Promise<LlmCompletionResult> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: input.messages,
        stream: true,
        stream_options: { include_usage: true },
        temperature: 0.75,
      }),
    });

    if (!res.ok || !res.body) {
      const bodyText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name, bodyText.slice(0, 200));
      }
      throw new Error(`OpenAI API error: ${res.status} ${bodyText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let promptTokens = 0;
    let completionTokens = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const clean = line.trim();
        if (!clean.startsWith("data:")) continue;
        const dataStr = clean.slice(5).trim();
        if (dataStr === "[DONE]") continue;
        const chunk = JSON.parse(dataStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          await input.onToken(delta);
        }
        if (chunk.usage) {
          promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
          completionTokens = chunk.usage.completion_tokens ?? completionTokens;
        }
      }
    }

    return {
      text: fullText,
      model: this.model,
      provider: this.name,
      promptTokens: promptTokens || Math.ceil(JSON.stringify(input.messages).length / 4),
      completionTokens: completionTokens || Math.ceil(fullText.length / 4),
      costMicroUsd: Math.round((promptTokens * 0.15 + completionTokens * 0.6) / 1000),
    };
  }

  async extractJsonMemories(input: { prompt: string; userMessage: string }) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `${input.prompt}\nWrap output inside {"items": [...]}` },
          { role: "user", content: input.userMessage },
        ],
      }),
    });

    if (!res.ok) {
      return { items: [], promptTokens: 0, completionTokens: 0 };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const rawContent = json.choices?.[0]?.message?.content ?? '{"items":[]}';
    const parsed = JSON.parse(rawContent) as { items?: unknown[] };
    const safeItems = Array.isArray(parsed.items)
      ? (parsed.items as Array<{
          content: string;
          category: "preference" | "event" | "person" | "habit";
          type: "episodic" | "semantic" | "preference";
          importance: number;
        }>)
      : [];
    return {
      items: safeItems,
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
    };
  }
}

// ---------------------------------------------------------------------------
// 1b. Free-Tier LLM Providers: Google Gemini & Groq (OpenAI-compatible)
// ---------------------------------------------------------------------------

export function parseExtractedMemoriesJson(rawContent: string): Array<{
  content: string;
  category: "preference" | "event" | "person" | "habit";
  type: "episodic" | "semantic" | "emotional" | "relational" | "procedural" | "preference";
  importance: number;
  importanceScore: number;
  emotionTag: string;
}> {
  const cleaned = rawContent
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }

  const candidateArray = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? ((parsed as { items: unknown[] }).items)
      : [];

  const validCategories = new Set(["preference", "event", "person", "habit"]);
  const validTypes = new Set([
    "episodic",
    "semantic",
    "emotional",
    "relational",
    "procedural",
    "preference",
  ]);

  return candidateArray
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => {
      const content = String(item.content ?? "").trim().slice(0, 280);
      const rawCat = String(item.category ?? "event");
      const rawType = String(item.type ?? "episodic");
      const rawScore = Number(item.importanceScore);
      const rawImp = Number(item.importance);
      const importanceScore = Number.isFinite(rawScore)
        ? Math.round(Math.min(10, Math.max(1, rawScore)))
        : Number.isFinite(rawImp)
          ? Math.round(Math.min(10, Math.max(1, rawImp * 10)))
          : 7;
      const emotionTag = String(item.emotionTag ?? "neutral").trim().slice(0, 24) || "neutral";
      return {
        content,
        category: (validCategories.has(rawCat) ? rawCat : "event") as
          | "preference"
          | "event"
          | "person"
          | "habit",
        type: (validTypes.has(rawType) ? rawType : "episodic") as
          | "episodic"
          | "semantic"
          | "emotional"
          | "relational"
          | "procedural"
          | "preference",
        importance: Number((importanceScore / 10).toFixed(2)),
        importanceScore,
        emotionTag,
      };
    })
    .filter((item) => item.content.length >= 4);
}

export function buildGeminiRequestBody(messages: ChatPromptMessage[], temperature = 0.75) {
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n---\n\n");

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  return {
    ...(systemText ? { system_instruction: { parts: [{ text: systemText }] } } : {}),
    contents: contents.length > 0 ? contents : [{ role: "user", parts: [{ text: "Hello" }] }],
    generationConfig: {
      temperature,
    },
  };
}

export class GeminiLlmProvider implements LlmProvider {
  public readonly name = "gemini";
  public readonly model: string;

  constructor(private readonly apiKey: string, model: string) {
    this.model = model;
  }

  async streamChatCompletion(input: LlmStreamInput): Promise<LlmCompletionResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:streamGenerateContent?alt=sse`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify(buildGeminiRequestBody(input.messages, 0.75)),
    });

    if (!res.ok || !res.body) {
      const bodyText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name, bodyText.slice(0, 200));
      }
      throw new Error(`Gemini API error: ${res.status} ${bodyText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let promptTokens = 0;
    let completionTokens = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const clean = line.trim();
        if (!clean.startsWith("data:")) continue;
        const dataStr = clean.slice(5).trim();
        if (!dataStr || dataStr === "[DONE]") continue;

        let chunk: {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        try {
          chunk = JSON.parse(dataStr);
        } catch {
          continue;
        }

        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const part of parts) {
          if (part.text) {
            fullText += part.text;
            await input.onToken(part.text);
          }
        }
        if (chunk.usageMetadata) {
          promptTokens = chunk.usageMetadata.promptTokenCount ?? promptTokens;
          completionTokens = chunk.usageMetadata.candidatesTokenCount ?? completionTokens;
        }
      }
    }

    return {
      text: fullText,
      model: this.model,
      provider: this.name,
      promptTokens: promptTokens || Math.ceil(JSON.stringify(input.messages).length / 4),
      completionTokens: completionTokens || Math.ceil(fullText.length / 4),
      costMicroUsd: 0,
    };
  }

  async extractJsonMemories(input: { prompt: string; userMessage: string }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: `${input.prompt}\nWrap output inside {"items": [{"content": "...", "category": "preference|event|person|habit", "type": "episodic|semantic|preference", "importance": 0.8}]}.`,
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: input.userMessage }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name);
      }
      return { items: [], promptTokens: 0, completionTokens: 0 };
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const rawContent = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{"items":[]}';
    return {
      items: parseExtractedMemoriesJson(rawContent),
      promptTokens: json.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
    };
  }
}

export class GroqLlmProvider implements LlmProvider {
  public readonly name = "groq";
  public readonly model: string;

  constructor(private readonly apiKey: string, model: string) {
    this.model = model;
  }

  async streamChatCompletion(input: LlmStreamInput): Promise<LlmCompletionResult> {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: input.messages,
        stream: true,
        stream_options: { include_usage: true },
        temperature: 0.75,
      }),
    });

    if (!res.ok || !res.body) {
      const bodyText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name, bodyText.slice(0, 200));
      }
      throw new Error(`Groq API error: ${res.status} ${bodyText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let promptTokens = 0;
    let completionTokens = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const clean = line.trim();
        if (!clean.startsWith("data:")) continue;
        const dataStr = clean.slice(5).trim();
        if (dataStr === "[DONE]") continue;
        let chunk: {
          choices?: Array<{ delta?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        try {
          chunk = JSON.parse(dataStr);
        } catch {
          continue;
        }
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          fullText += delta;
          await input.onToken(delta);
        }
        if (chunk.usage) {
          promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
          completionTokens = chunk.usage.completion_tokens ?? completionTokens;
        }
      }
    }

    return {
      text: fullText,
      model: this.model,
      provider: this.name,
      promptTokens: promptTokens || Math.ceil(JSON.stringify(input.messages).length / 4),
      completionTokens: completionTokens || Math.ceil(fullText.length / 4),
      costMicroUsd: 0,
    };
  }

  async extractJsonMemories(input: { prompt: string; userMessage: string }) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: "json_object" },
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: `${input.prompt}\nWrap output inside {"items": [{"content": "...", "category": "preference|event|person|habit", "type": "episodic|semantic|preference", "importance": 0.8}]}.`,
          },
          { role: "user", content: input.userMessage },
        ],
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name);
      }
      return { items: [], promptTokens: 0, completionTokens: 0 };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const rawContent = json.choices?.[0]?.message?.content ?? '{"items":[]}';
    return {
      items: parseExtractedMemoriesJson(rawContent),
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Embedding Providers (Deterministic Feature Hash + OpenAI)
// ---------------------------------------------------------------------------

export const EMBEDDING_DIMS = 1536;

export class MockEmbeddingProvider implements EmbeddingProvider {
  public readonly name = "mock";
  public readonly model = "mock-bow-hash-1536";

  async embed(text: string): Promise<{ vector: number[]; tokens: number; costMicroUsd: number }> {
    const vec = new Array<number>(EMBEDDING_DIMS).fill(0);
    const tokens = text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      vec[0] = 1;
      return { vector: vec, tokens: 1, costMicroUsd: 0 };
    }

    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      addHashedFeature(vec, `w:${tok}`, 1.0);
      if (i + 1 < tokens.length) {
        addHashedFeature(vec, `b:${tok}_${tokens[i + 1]}`, 0.8);
      }
      if (tok.length >= 4) {
        for (let j = 0; j <= tok.length - 3; j += 1) {
          addHashedFeature(vec, `c:${tok.slice(j, j + 3)}`, 0.35);
        }
      }
    }

    let norm = 0;
    for (let i = 0; i < EMBEDDING_DIMS; i += 1) norm += vec[i] * vec[i];
    const mag = Math.sqrt(norm) || 1;
    for (let i = 0; i < EMBEDDING_DIMS; i += 1) vec[i] = Number((vec[i] / mag).toFixed(6));

    return { vector: vec, tokens: tokens.length, costMicroUsd: 0 };
  }
}

function addHashedFeature(vec: number[], token: string, weight: number) {
  const hash = crypto.createHash("sha256").update(token).digest();
  const idx = hash.readUInt16BE(0) % EMBEDDING_DIMS;
  const sign = (hash[2] & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

export class OpenAiEmbeddingProvider implements EmbeddingProvider {
  public readonly name = "openai";
  public readonly model: string;

  constructor(private readonly apiKey: string, model: string) {
    this.model = model;
  }

  async embed(text: string): Promise<{ vector: number[]; tokens: number; costMicroUsd: number }> {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, input: text }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI Embeddings error: ${res.status}`);
    }
    const json = (await res.json()) as {
      data: Array<{ embedding: number[] }>;
      usage?: { prompt_tokens?: number };
    };
    const tokens = json.usage?.prompt_tokens ?? Math.ceil(text.length / 4);
    return {
      vector: json.data[0].embedding,
      tokens,
      costMicroUsd: Math.round((tokens * 0.02) / 1000),
    };
  }
}

// ---------------------------------------------------------------------------
// 3. TTS / STT / Voice Cloning / LiveKit Call Providers
// ---------------------------------------------------------------------------

export class MockTtsProvider implements TtsProvider {
  public readonly name = "mock";

  async synthesize(params: { text: string; voiceId?: string | null }) {
    const durationSec = Math.max(1, Math.min(15, Math.ceil(params.text.length / 18)));
    const sampleRate = 8000;
    const numSamples = sampleRate * 1; // compact 1s valid PCM WAV header + silence
    const wav = Buffer.alloc(44 + numSamples * 2);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + numSamples * 2, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(sampleRate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(numSamples * 2, 40);

    return {
      audioBuffer: wav,
      mimeType: "audio/wav",
      durationSec,
      chars: params.text.length,
    };
  }
}

export class ElevenLabsTtsProvider implements TtsProvider {
  public readonly name = "elevenlabs";

  constructor(private readonly apiKey: string) {}

  async synthesize(params: { text: string; voiceId?: string | null }) {
    const voiceId = params.voiceId || "21m00Tcm4TlvDq8ikWAM";
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": this.apiKey,
      },
      body: JSON.stringify({ text: params.text }),
    });
    if (!res.ok) throw new Error(`ElevenLabs TTS failed: ${res.status}`);
    const arr = await res.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arr),
      mimeType: "audio/mpeg",
      durationSec: Math.max(1, Math.ceil(params.text.length / 15)),
      chars: params.text.length,
    };
  }
}

export class MockSttProvider implements SttProvider {
  public readonly name = "mock";

  async transcribe(params: { audioBuffer: Buffer; mimeType: string }) {
    const kb = Math.max(1, Math.round(params.audioBuffer.length / 1024));
    const durationSec = Math.max(3, Math.min(45, kb));
    return {
      text: "Hey! Just checking in—aaj shaam ko adrak chai aur walk ka plan rakhein?",
      durationSec,
    };
  }
}

export class OpenAiSttProvider implements SttProvider {
  public readonly name = "openai";

  constructor(private readonly apiKey: string) {}

  async transcribe(params: { audioBuffer: Buffer; mimeType: string }) {
    const form = new FormData();
    form.append("model", "whisper-1");
    form.append(
      "file",
      new Blob([new Uint8Array(params.audioBuffer)], { type: params.mimeType }),
      "voice_note.wav"
    );
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
    });
    if (!res.ok) throw new Error(`Whisper STT failed: ${res.status}`);
    const json = (await res.json()) as { text?: string };
    return {
      text: json.text ?? "",
      durationSec: Math.max(2, Math.round(params.audioBuffer.length / 16000)),
    };
  }
}

export class MockVoiceCloneProvider implements VoiceCloneProvider {
  public readonly name = "mock";
  public readonly deletedProviderIds: string[] = [];

  async createClone(params: { name: string; sampleBuffer: Buffer }) {
    const slug = params.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "voice";
    return {
      providerVoiceId: `mock_vc_${slug}_${crypto.randomBytes(4).toString("hex")}`,
    };
  }

  async deleteClone(providerVoiceId: string): Promise<void> {
    this.deletedProviderIds.push(providerVoiceId);
  }
}

export class ElevenLabsVoiceCloneProvider implements VoiceCloneProvider {
  public readonly name = "elevenlabs";

  constructor(private readonly apiKey: string) {}

  async createClone(params: { name: string; sampleBuffer: Buffer }) {
    const form = new FormData();
    form.append("name", params.name);
    form.append("files", new Blob([new Uint8Array(params.sampleBuffer)], { type: "audio/wav" }), "sample.wav");
    const res = await fetch("https://api.elevenlabs.io/v1/voices/add", {
      method: "POST",
      headers: { "xi-api-key": this.apiKey },
      body: form,
    });
    if (!res.ok) throw new Error(`ElevenLabs voice clone error: ${res.status}`);
    const data = (await res.json()) as { voice_id: string };
    return { providerVoiceId: data.voice_id };
  }

  async deleteClone(providerVoiceId: string): Promise<void> {
    await fetch(`https://api.elevenlabs.io/v1/voices/${providerVoiceId}`, {
      method: "DELETE",
      headers: { "xi-api-key": this.apiKey },
    });
  }
}

export class MockCallProvider implements CallProvider {
  public readonly name = "mock";

  async issueRoomToken(params: { roomName: string; identity: string; personaName: string }) {
    const tokenPayload = Buffer.from(
      JSON.stringify({
        room: params.roomName,
        sub: params.identity,
        persona: params.personaName,
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).toString("base64url");
    return {
      token: `mock_lk.${tokenPayload}.sig`,
      serverUrl: "wss://mock.livekit.local",
      provider: this.name,
    };
  }
}

export class LiveKitCallProvider implements CallProvider {
  public readonly name = "livekit";

  constructor(
    private readonly url: string,
    private readonly apiKey: string,
    private readonly apiSecret: string
  ) {}

  async issueRoomToken(params: { roomName: string; identity: string }) {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        iss: this.apiKey,
        sub: params.identity,
        nbf: now,
        exp: now + 3600,
        video: { roomJoin: true, room: params.roomName },
      })
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", this.apiSecret)
      .update(`${header}.${payload}`)
      .digest("base64url");
    return {
      token: `${header}.${payload}.${sig}`,
      serverUrl: this.url,
      provider: this.name,
    };
  }
}

export interface AiProviders {
  llm: LlmProvider;
  embedding: EmbeddingProvider;
  tts: TtsProvider;
  stt: SttProvider;
  voiceClone: VoiceCloneProvider;
  call: CallProvider;
}

export function l2Normalize(vec: number[]): number[] {
  let norm = 0;
  for (let i = 0; i < vec.length; i += 1) norm += vec[i] * vec[i];
  const mag = Math.sqrt(norm) || 1;
  return vec.map((v) => Number((v / mag).toFixed(6)));
}

export class GeminiEmbeddingProvider implements EmbeddingProvider {
  public readonly name = "gemini";
  public readonly model: string;

  constructor(private readonly apiKey: string, model: string) {
    this.model = model;
  }

  async embed(text: string): Promise<{ vector: number[]; tokens: number; costMicroUsd: number }> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:embedContent`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        content: { parts: [{ text }] },
        outputDimensionality: EMBEDDING_DIMS,
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        throw new ProviderRateLimitError(this.name);
      }
      throw new Error(`Gemini Embeddings error: ${res.status} ${await res.text().catch(() => "")}`);
    }

    const json = (await res.json()) as {
      embedding?: { values?: number[] };
    };
    const rawValues = json.embedding?.values ?? [];
    if (rawValues.length !== EMBEDDING_DIMS) {
      throw new Error(
        `Gemini Embeddings returned ${rawValues.length} dimensions, expected ${EMBEDDING_DIMS}`
      );
    }

    return {
      vector: l2Normalize(rawValues),
      tokens: Math.max(1, Math.ceil(text.length / 4)),
      costMicroUsd: 0,
    };
  }
}

export function createAiProviders(env: EnvConfig): AiProviders {
  let llm: LlmProvider;
  switch (env.LLM_PROVIDER) {
    case "gemini":
      if (!env.GEMINI_API_KEY.trim()) {
        throw new Error(
          "LLM_PROVIDER=gemini requires GEMINI_API_KEY to be set in backend/.env"
        );
      }
      llm = new GeminiLlmProvider(env.GEMINI_API_KEY.trim(), env.GEMINI_MODEL);
      break;
    case "groq":
      if (!env.GROQ_API_KEY.trim()) {
        throw new Error(
          "LLM_PROVIDER=groq requires GROQ_API_KEY to be set in backend/.env"
        );
      }
      llm = new GroqLlmProvider(env.GROQ_API_KEY.trim(), env.GROQ_MODEL);
      break;
    case "openai":
      if (!env.OPENAI_API_KEY.trim()) {
        throw new Error(
          "LLM_PROVIDER=openai requires OPENAI_API_KEY to be set in backend/.env"
        );
      }
      llm = new OpenAiLlmProvider(env.OPENAI_API_KEY.trim(), env.OPENAI_LLM_MODEL);
      break;
    default:
      llm = new MockLlmProvider();
  }

  let embedding: EmbeddingProvider;
  switch (env.EMBEDDING_PROVIDER) {
    case "gemini":
      if (!env.GEMINI_API_KEY.trim()) {
        throw new Error(
          "EMBEDDING_PROVIDER=gemini requires GEMINI_API_KEY to be set in backend/.env"
        );
      }
      embedding = new GeminiEmbeddingProvider(
        env.GEMINI_API_KEY.trim(),
        env.GEMINI_EMBEDDING_MODEL
      );
      break;
    case "openai":
      if (!env.OPENAI_API_KEY.trim()) {
        throw new Error(
          "EMBEDDING_PROVIDER=openai requires OPENAI_API_KEY to be set in backend/.env"
        );
      }
      embedding = new OpenAiEmbeddingProvider(
        env.OPENAI_API_KEY.trim(),
        env.OPENAI_EMBEDDING_MODEL
      );
      break;
    default:
      embedding = new MockEmbeddingProvider();
  }

  return {
    llm,
    embedding,
    tts:
      env.TTS_PROVIDER === "elevenlabs" && env.ELEVENLABS_API_KEY
        ? new ElevenLabsTtsProvider(env.ELEVENLABS_API_KEY)
        : new MockTtsProvider(),
    stt:
      env.STT_PROVIDER === "openai" && env.OPENAI_API_KEY
        ? new OpenAiSttProvider(env.OPENAI_API_KEY)
        : new MockSttProvider(),
    voiceClone:
      env.VOICE_CLONE_PROVIDER === "elevenlabs" && env.ELEVENLABS_API_KEY
        ? new ElevenLabsVoiceCloneProvider(env.ELEVENLABS_API_KEY)
        : new MockVoiceCloneProvider(),
    call:
      env.CALL_PROVIDER === "livekit" && env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
        ? new LiveKitCallProvider(env.LIVEKIT_URL, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET)
        : new MockCallProvider(),
  };
}
