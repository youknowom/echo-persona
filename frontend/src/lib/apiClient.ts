import type { ChatMessage, KnowledgeFile, MemoryItem, Persona, SoulDocument } from "@/types/persona";
import type { UserSettingsState } from "@/data/settingsMock";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_ECHO_API_URL?.replace(/\/+$/, "") || "http://localhost:4000";

export function resolveApiUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("/api/")) return `${API_BASE_URL}${url}`;
  return url;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId?: string;
}

export class EchoApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "EchoApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
  };
  accessToken: string;
  expiresIn: number;
  verificationToken?: string;
}

export interface VoiceCloneDto {
  id: string;
  personaId: string;
  personaName: string;
  voiceName: string;
  voiceLabel: string;
  provider: string;
  hasProviderVoice: boolean;
  consentStatus: "pending" | "verified" | "rejected";
  consentVerifiedAt: string | null;
  createdAt: string;
}

export interface MemoryOverviewDto {
  totalMemories: number;
  totalSizeMb: number;
  enabledPersonasCount: number;
  perPersona: Array<{
    personaId: string;
    name: string;
    avatarUrl: string;
    memoryCount: number;
    enabled: boolean;
    lastUpdated: string;
  }>;
}

export interface IngestionJobDto {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
  chunksTotal: number;
  chunksProcessed: number;
  memoriesCreated: number;
  errorMessage?: string | null;
}

export interface StreamSendResult {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  recalledMemories: Array<{
    id: string;
    content: string;
    source: string;
    pinned: boolean;
    score: number;
  }>;
  telemetry: {
    modelUsed: string;
    promptTokens: number;
    completionTokens: number;
    latencyMs: number;
    costMicroUsd: number;
  };
}

export interface BillingUsageMetric {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  usedBytes?: number;
  displayUsed?: string;
  percent?: number;
  thresholdStatus?: "ok" | "amber" | "red";
  caption: string;
}

export type ServerUserSettings = Omit<UserSettingsState, "billing"> & {
  billing: Omit<UserSettingsState["billing"], "metrics"> & {
    planId?: "free" | "pro";
    status?: string;
    metrics: BillingUsageMetric[];
  };
};

export class EchoApiClient {
  private accessToken: string | null = null;
  private readonly baseUrl: string;

  constructor(baseUrl = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.accessToken) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      let payload: ApiErrorPayload | null = null;
      try {
        payload = (await res.json()) as ApiErrorPayload;
      } catch {
        payload = null;
      }
      throw new EchoApiError(
        res.status,
        payload?.error?.code ?? "HTTP_ERROR",
        payload?.error?.message ?? res.statusText,
        payload?.error?.details
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return (await res.json()) as T;
    }
    return (await res.arrayBuffer()) as unknown as T;
  }

  // Auth
  async register(input: { name: string; email: string; password: string }) {
    const data = await this.request<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    this.accessToken = data.accessToken;
    return data;
  }

  async login(input: { email: string; password: string }) {
    const data = await this.request<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
    this.accessToken = data.accessToken;
    return data;
  }

  async refreshToken() {
    const data = await this.request<AuthResponse>("/api/v1/auth/refresh", {
      method: "POST",
    });
    this.accessToken = data.accessToken;
    return data;
  }

  async logout() {
    try {
      await this.request<{ ok: boolean }>("/api/v1/auth/logout", { method: "POST" });
    } finally {
      this.accessToken = null;
    }
  }

  getMe() {
    return this.request<{
      id: string;
      name: string;
      email: string;
      emailVerified: boolean;
      createdAt: string;
    }>("/api/v1/me");
  }

  getGoogleAuthStatus() {
    return this.request<{ mode: "google" | "mock"; authorizationUrl: string }>(
      "/api/v1/auth/google"
    );
  }

  // Settings & Privacy
  getSettings() {
    return this.request<ServerUserSettings>("/api/v1/me/settings");
  }

  updateGeneralSettings(patch: {
    name?: string;
    email?: string;
    language?: string;
    timezone?: string;
    defaultPersonaId?: string | null;
  }) {
    return this.request<ServerUserSettings>("/api/v1/me/settings/general", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  updateMemoryControls(patch: Partial<UserSettingsState["memoryControls"]>) {
    return this.request<ServerUserSettings>("/api/v1/me/settings/memory-controls", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  updateVoiceControls(requireConsentCheck: boolean) {
    return this.request<ServerUserSettings>("/api/v1/me/settings/voice-controls", {
      method: "PATCH",
      body: JSON.stringify({ requireConsentCheck }),
    });
  }

  updateAppearance(patch: Partial<UserSettingsState["appearance"]>) {
    return this.request<ServerUserSettings>("/api/v1/me/settings/appearance", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  updateNotifications(patch: Partial<UserSettingsState["notifications"]>) {
    return this.request<ServerUserSettings>("/api/v1/me/settings/notifications", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  updatePrivacy(dataRetention: "forever" | "1y" | "30d") {
    return this.request<ServerUserSettings>("/api/v1/me/settings/privacy", {
      method: "PATCH",
      body: JSON.stringify({ dataRetention }),
    });
  }

  revokeOtherSessions() {
    return this.request<{ ok: boolean }>("/api/v1/me/settings/sessions/revoke-others", {
      method: "POST",
    });
  }

  requestDataExport() {
    return this.request<{ id: string; status: string; downloadUrl: string | null }>(
      "/api/v1/me/export",
      { method: "POST" }
    );
  }

  getExportJob(jobId: string) {
    return this.request<{ id: string; status: string; downloadUrl: string | null }>(
      `/api/v1/me/export/${jobId}`
    );
  }

  deleteAccount(confirmation: string) {
    return this.request<{ deleted: boolean }>("/api/v1/me/delete-account", {
      method: "POST",
      body: JSON.stringify({ confirmation }),
    });
  }

  // Personas
  listPersonas() {
    return this.request<{ personas: Persona[] }>("/api/v1/personas");
  }

  createPersona(input: {
    name: string;
    relationship: Persona["relationship"];
    catchphrase?: string;
    avatarUrl?: string;
    appearance?: Persona["appearance"];
    traits?: Persona["traits"];
    requestVoiceClone?: boolean;
    consentVerified?: boolean;
  }) {
    return this.request<{ persona: Persona }>("/api/v1/personas", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updatePersona(id: string, patch: Record<string, unknown>) {
    return this.request<{ persona: Persona }>(`/api/v1/personas/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }

  deletePersona(id: string, permanent = false) {
    return this.request<{ archived: boolean; deleted: boolean }>(
      `/api/v1/personas/${id}?permanent=${permanent ? "true" : "false"}`,
      { method: "DELETE" }
    );
  }

  uploadAvatar(
    personaId: string,
    file: File,
    kind: "portrait" | "idle" | "talking" | "happy" | "listening" = "portrait"
  ) {
    const form = new FormData();
    form.append("file", file, file.name);
    return this.request<{ asset: Record<string, unknown>; signedUrl: string }>(
      `/api/v1/personas/${personaId}/avatar?kind=${kind}`,
      { method: "POST", body: form }
    );
  }

  // Chat
  getMessages(personaId: string, cursor?: string) {
    const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return this.request<{
      conversationId: string;
      hasMore: boolean;
      nextCursor: string | null;
      messages: ChatMessage[];
    }>(`/api/v1/personas/${personaId}/chat${qs}`);
  }

  sendMessage(personaId: string, input: { text: string; replyToId?: string }) {
    return this.request<StreamSendResult>(
      `/api/v1/personas/${personaId}/chat/messages`,
      { method: "POST", body: JSON.stringify(input) }
    );
  }

  async sendMessageSse(
    personaId: string,
    input: { text: string; replyToId?: string },
    handlers: {
      onToken: (delta: string, fullText: string) => void;
      onComplete: (result: StreamSendResult) => void;
    }
  ): Promise<void> {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);

    const res = await fetch(
      `${this.baseUrl}/api/v1/personas/${personaId}/chat/messages?stream=sse`,
      {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(input),
      }
    );

    if (!res.ok || !res.body) {
      let payload: ApiErrorPayload | null = null;
      try {
        payload = (await res.json()) as ApiErrorPayload;
      } catch {
        payload = null;
      }
      throw new EchoApiError(
        res.status,
        payload?.error?.code ?? "HTTP_ERROR",
        payload?.error?.message ?? res.statusText,
        payload?.error?.details
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let currentEvent = "message";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";

      for (const block of blocks) {
        const lines = block.split("\n");
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (!raw) continue;
            const parsed = JSON.parse(raw) as Record<string, unknown>;
            if (currentEvent === "token") {
              handlers.onToken(String(parsed.delta ?? ""), String(parsed.fullText ?? ""));
            } else if (currentEvent === "complete") {
              handlers.onComplete(parsed as unknown as StreamSendResult);
            } else if (currentEvent === "error") {
              throw new EchoApiError(500, "STREAM_ERROR", String(parsed.message ?? "Stream failed"));
            }
          }
        }
      }
    }
  }

  reactToMessage(personaId: string, messageId: string, emoji: string) {
    return this.request<{ message: ChatMessage }>(
      `/api/v1/personas/${personaId}/chat/messages/${messageId}/reactions`,
      { method: "POST", body: JSON.stringify({ emoji }) }
    );
  }

  uploadVoiceNote(personaId: string, audioBlob: Blob) {
    const form = new FormData();
    form.append("file", audioBlob, "voice_note.wav");
    return this.request<StreamSendResult & { transcript: string; replyAudioUrl: string | null }>(
      `/api/v1/personas/${personaId}/chat/voice-notes`,
      { method: "POST", body: form }
    );
  }

  triggerProactive(personaId: string) {
    return this.request<{ message: ChatMessage }>(
      `/api/v1/personas/${personaId}/chat/proactive`,
      { method: "POST" }
    );
  }

  // Memories
  getMemoryOverview() {
    return this.request<MemoryOverviewDto>("/api/v1/memories/overview");
  }

  listMemories(personaId: string, query?: string) {
    const qs = query ? `?q=${encodeURIComponent(query)}` : "";
    return this.request<{ memories: MemoryItem[] }>(
      `/api/v1/personas/${personaId}/memories${qs}`
    );
  }

  addMemory(personaId: string, input: { content: string; category?: MemoryItem["category"]; pinned?: boolean }) {
    return this.request<{ memory: MemoryItem; deduplicated: boolean }>(
      `/api/v1/personas/${personaId}/memories`,
      { method: "POST", body: JSON.stringify(input) }
    );
  }

  updateMemory(personaId: string, memoryId: string, patch: { content?: string; pinned?: boolean }) {
    return this.request<{ memory: MemoryItem }>(
      `/api/v1/personas/${personaId}/memories/${memoryId}`,
      { method: "PATCH", body: JSON.stringify(patch) }
    );
  }

  deleteMemory(personaId: string, memoryId: string) {
    return this.request<{ deleted: boolean }>(
      `/api/v1/personas/${personaId}/memories/${memoryId}`,
      { method: "DELETE" }
    );
  }

  deleteAllMemories(confirmation: string) {
    return this.request<{ deletedCount: number }>("/api/v1/memories/delete-all", {
      method: "POST",
      body: JSON.stringify({ confirmation }),
    });
  }

  exportPersonaMemories(personaId: string) {
    return this.request<{ exportedAt: string; personaId: string; memories: MemoryItem[] }>(
      `/api/v1/personas/${personaId}/memories/export`
    );
  }

  // Files
  listFiles(personaId: string) {
    return this.request<{ files: Array<KnowledgeFile & { parseStatus?: string; parseError?: string | null }> }>(
      `/api/v1/personas/${personaId}/files`
    );
  }

  uploadFileDirect(personaId: string, file: File) {
    const form = new FormData();
    form.append("file", file, file.name);
    return this.request<{ file: KnowledgeFile & { parseStatus?: string; parseError?: string | null }; job: IngestionJobDto }>(
      `/api/v1/personas/${personaId}/files/upload`,
      { method: "POST", body: form }
    );
  }

  getIngestionJob(personaId: string, jobId: string) {
    return this.request<{ job: IngestionJobDto }>(
      `/api/v1/personas/${personaId}/files/jobs/${jobId}`
    );
  }

  deleteFile(personaId: string, fileId: string) {
    return this.request<{ deleted: boolean }>(
      `/api/v1/personas/${personaId}/files/${fileId}`,
      { method: "DELETE" }
    );
  }

  // Voice & Consent & Calls
  listAllVoices() {
    return this.request<{ voices: VoiceCloneDto[] }>("/api/v1/voices");
  }

  uploadVoiceSample(personaId: string, blob: Blob, filename = "sample.wav", voiceName?: string) {
    const form = new FormData();
    form.append("file", blob, filename);
    const qs = voiceName ? `?voiceName=${encodeURIComponent(voiceName)}` : "";
    return this.request<{ voiceClone: { id: string; consentStatus: "pending" | "verified" | "rejected"; voiceLabel: string } }>(
      `/api/v1/personas/${personaId}/voice/sample${qs}`,
      { method: "POST", body: form }
    );
  }

  verifyVoiceConsent(
    personaId: string,
    input: { accepted: boolean; statement: string; cloneId?: string; method?: "explicit_checkbox" | "family_stewardship" }
  ) {
    return this.request<{ voiceClone: { id: string; consentStatus: "pending" | "verified" | "rejected"; voiceLabel: string } }>(
      `/api/v1/personas/${personaId}/voice/consent/verify`,
      { method: "POST", body: JSON.stringify(input) }
    );
  }

  createVoiceClone(personaId: string, input: { cloneId?: string; voiceName?: string }) {
    return this.request<{ voiceClone: { id: string; consentStatus: string; providerVoiceId: string; voiceLabel: string } }>(
      `/api/v1/personas/${personaId}/voice/clone`,
      { method: "POST", body: JSON.stringify(input) }
    );
  }

  deleteVoiceClone(cloneId: string) {
    return this.request<{ deleted: boolean }>(`/api/v1/voices/${cloneId}`, {
      method: "DELETE",
    });
  }

  previewTts(personaId: string, text: string) {
    return this.request<ArrayBuffer>(`/api/v1/personas/${personaId}/voice/tts-preview`, {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  }

  startCall(personaId: string) {
    return this.request<{ callId: string; roomName: string; token: string; serverUrl: string; provider: string }>(
      `/api/v1/personas/${personaId}/calls/start`,
      { method: "POST" }
    );
  }

  endCall(personaId: string, callId: string, durationSeconds?: number) {
    return this.request<{ callId: string; durationSeconds: number; minutesBilled: number }>(
      `/api/v1/personas/${personaId}/calls/${callId}/end`,
      { method: "POST", body: JSON.stringify({ durationSeconds }) }
    );
  }

  // Billing
  getBillingSummary() {
    return this.request<ServerUserSettings["billing"]>("/api/v1/billing/summary");
  }

  checkoutPlan(planId: "free" | "pro") {
    return this.request<{ mode: string; url?: string; planId: string }>(
      "/api/v1/billing/checkout",
      { method: "POST", body: JSON.stringify({ planId }) }
    );
  }

  getBillingPortal() {
    return this.request<{ url: string }>("/api/v1/billing/portal", { method: "POST" });
  }

  cancelSubscription() {
    return this.request<ServerUserSettings["billing"]>("/api/v1/billing/cancel", {
      method: "POST",
    });
  }

  downloadInvoice(invoiceId: string) {
    return this.request<{ invoiceId: string; date: string; amount: string; status: string; currency: string }>(
      `/api/v1/billing/invoices/${invoiceId}/download`
    );
  }

  // Soul, Import Preview, Deep Memory Consolidation & Avatar Generation
  importPreview(input: { personaName: string; text: string }) {
    return this.request<{
      memories: Array<{
        content: string;
        type: "episodic" | "semantic" | "emotional" | "relational" | "procedural" | "preference";
        category: "preference" | "event" | "person" | "habit";
        importanceScore: number;
        emotionTag: string;
      }>;
      importantDates: string[];
      soulHints: {
        suggestedPetName: string;
        suggestedScript: "roman-hinglish" | "devanagari" | "english";
      };
    }>("/api/v1/personas/import-preview", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getSoul(personaId: string) {
    return this.request<{
      soul: SoulDocument;
      version: number;
      renderedPrompt: string;
      versions: Array<{ version: number; changeNote: string; createdAt: string }>;
    }>(`/api/v1/personas/${personaId}/soul`);
  }

  saveSoul(personaId: string, soul: SoulDocument, changeNote?: string) {
    return this.request<{ soul: SoulDocument; version: number; renderedPrompt: string }>(
      `/api/v1/personas/${personaId}/soul`,
      { method: "PUT", body: JSON.stringify({ soul, changeNote }) }
    );
  }

  consolidateMemories(personaId: string) {
    return this.request<{
      consolidation: {
        id: string;
        summary: string;
        mergedCount: number;
        decayedCount: number;
        promotedCount: number;
        createdAt: string;
      };
      createdMemory: MemoryItem | null;
    }>(`/api/v1/personas/${personaId}/memories/consolidate`, {
      method: "POST",
    });
  }

  listConsolidations(personaId: string) {
    return this.request<{
      consolidations: Array<{
        id: string;
        summary: string;
        mergedCount: number;
        decayedCount: number;
        promotedCount: number;
        createdAt: string;
      }>;
    }>(`/api/v1/personas/${personaId}/memories/consolidations`);
  }

  generateAvatar(personaId: string, photoUrl?: string) {
    return this.request<{
      provider: string;
      isMock: boolean;
      portraitUrl: string;
      loops: { idle: string; talking: string; happy: string; listening: string };
      note: string;
    }>(`/api/v1/personas/${personaId}/avatar/generate`, {
      method: "POST",
      body: JSON.stringify({ photoUrl }),
    });
  }

  // Realtime WebSocket connection helper
  connectSocket(onEvent: (event: string, data: unknown) => void): WebSocket | null {
    if (!this.accessToken || typeof window === "undefined") return null;
    const wsUrl = `${this.baseUrl.replace(/^http/, "ws")}/ws?token=${encodeURIComponent(this.accessToken)}`;
    const ws = new WebSocket(wsUrl);
    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as { event: string; data: unknown };
        onEvent(parsed.event, parsed.data);
      } catch {
        // Ignore malformed frames
      }
    };
    return ws;
  }
}

export const echoApi = new EchoApiClient();
