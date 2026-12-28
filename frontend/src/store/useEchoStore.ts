"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AvatarState,
  ChatMessage,
  MemoryItem,
  Persona,
  RelationshipType,
} from "@/types/persona";
import type { SettingsSection, UserSettingsState } from "@/data/settingsMock";
import {
  EchoApiError,
  echoApi,
  resolveApiUrl,
  type IngestionJobDto,
  type MemoryOverviewDto,
  type ServerUserSettings,
  type VoiceCloneDto,
} from "@/lib/apiClient";

export type RailSection =
  | "chat"
  | "search"
  | "memories"
  | "followups"
  | "personas"
  | "files";

export type InspectorTab = "activity" | "soul" | "voice" | "memory" | "files";

export type MobileScreen = "list" | "chat" | "memories" | "calls" | "profile";

export interface ToastItem {
  id: string;
  message: string;
  variant?: "default" | "error" | "success";
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export interface UpgradePromptState {
  message: string;
  meter?: string;
  limit?: number;
}

export interface ActiveCallSession {
  callId: string;
  roomName: string;
  provider: string;
  serverUrl: string;
  personaId: string;
}

function dedupeMessages(messages: ChatMessage[]): ChatMessage[] {
  const seen = new Set<string>();
  const result: ChatMessage[] = [];
  for (const m of messages) {
    if (seen.has(m.id)) {
      const idx = result.findIndex((r) => r.id === m.id);
      if (idx !== -1) result[idx] = m;
      continue;
    }
    seen.add(m.id);
    result.push(m);
  }
  return result;
}

function normalizePersona(p: Persona): Persona {
  return {
    ...p,
    avatarUrl: resolveApiUrl(p.avatarUrl),
    messages: dedupeMessages(p.messages ?? []),
    memories: p.memories ?? [],
    files: p.files ?? [],
    activities: p.activities ?? [],
    skills: p.skills ?? [],
  };
}

interface EchoStoreState {
  // Auth
  authStatus: "loading" | "authenticated" | "unauthenticated";
  authUser: AuthUser | null;
  authError: string | null;

  // Data (100% from backend API, zero seed fallback)
  personas: Persona[];
  personasLoading: boolean;
  personasError: string | null;
  activePersonaId: string;

  userSettings: ServerUserSettings | null;
  settingsLoading: boolean;
  settingsError: string | null;

  voices: VoiceCloneDto[];
  memoryOverview: MemoryOverviewDto | null;
  chatPagination: Record<string, { hasMore: boolean; nextCursor: string | null }>;
  fileJobs: Record<string, IngestionJobDto>;
  activeCall: ActiveCallSession | null;
  upgradePrompt: UpgradePromptState | null;
  socket: WebSocket | null;

  // UI state
  avatarState: AvatarState;
  railSection: RailSection;
  inspectorTab: InspectorTab;
  mobileScreen: MobileScreen;
  mobileFilter: "all" | RelationshipType;
  personaPanelOpen: boolean;
  inspectorOpen: boolean;
  studioOpen: boolean;
  settingsOpen: boolean;
  settingsSection: SettingsSection;
  shortcutsOpen: boolean;
  callStatus: "none" | "active" | "minimized";
  searchQuery: string;
  searchFocused: boolean;
  isTyping: boolean;
  streamingMessageId: string | null;
  activePlayingVoiceId: string | null;
  pendingMemoryPrompt: string | null;
  toasts: ToastItem[];

  // Auth actions
  bootstrapSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  clearAuthError: () => void;

  // UI actions
  setActivePersona: (id: string) => void;
  setAvatarState: (state: AvatarState) => void;
  setRailSection: (section: RailSection) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setMobileScreen: (screen: MobileScreen) => void;
  setMobileFilter: (filter: "all" | RelationshipType) => void;
  togglePersonaPanel: () => void;
  setPersonaPanelOpen: (open: boolean) => void;
  toggleInspector: () => void;
  setInspectorOpen: (open: boolean) => void;
  setStudioOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean, section?: SettingsSection) => void;
  setSettingsSection: (section: SettingsSection) => void;
  setShortcutsOpen: (open: boolean) => void;
  setCallStatus: (status: "none" | "active" | "minimized") => void;
  setSearchQuery: (q: string) => void;
  setSearchFocused: (focused: boolean) => void;
  setActivePlayingVoiceId: (id: string | null) => void;
  setUpgradePrompt: (prompt: UpgradePromptState | null) => void;
  addToast: (message: string, variant?: ToastItem["variant"]) => void;
  dismissToast: (id: string) => void;

  // Data loading
  loadAllData: () => Promise<void>;
  loadPersonas: () => Promise<void>;
  loadSettings: () => Promise<void>;
  loadVoices: () => Promise<void>;
  loadMemoryOverview: () => Promise<void>;
  loadChatHistory: (personaId: string, loadMore?: boolean) => Promise<void>;

  // Chat & Persona actions
  sendMessage: (
    text: string,
    options?: {
      replyTo?: ChatMessage["replyTo"];
    }
  ) => Promise<void>;
  sendVoiceNoteBlob: (blob: Blob) => Promise<void>;
  triggerProactiveFollowUp: () => Promise<void>;
  reactToMessage: (messageId: string, emoji: string) => Promise<void>;
  confirmSavePendingMemory: () => Promise<void>;
  dismissPendingMemory: () => void;

  // Memory & Files actions
  addMemory: (content: string, category: MemoryItem["category"]) => Promise<void>;
  updateMemory: (memoryId: string, content: string) => Promise<void>;
  togglePinMemory: (memoryId: string) => Promise<void>;
  deleteMemory: (memoryId: string) => Promise<void>;
  refreshPersonaMemories: (personaId: string) => Promise<void>;
  clearAllMemories: (confirmation: string) => Promise<{ ok: boolean; error?: string }>;
  exportPersonaMemories: (personaId: string) => Promise<void>;

  uploadFile: (personaId: string, file: File) => Promise<{ ok: boolean; error?: string }>;
  deleteFile: (personaId: string, fileId: string) => Promise<void>;
  addSkill: (skill: string) => Promise<void>;
  toggleProactive: () => Promise<void>;
  togglePersonaMemory: () => Promise<void>;

  createPersona: (input: {
    name: string;
    relationship: RelationshipType;
    catchphrase?: string;
    petName?: string;
    languageScript?: "roman-hinglish" | "devanagari" | "english";
    description?: string;
    skills?: string[];
    voiceNoteReplies?: boolean;
    initialMemories?: Array<{
      content: string;
      type?: "episodic" | "semantic" | "emotional" | "relational" | "procedural";
      category?: "preference" | "event" | "person" | "habit";
      importanceScore?: number;
      emotionTag?: string;
    }>;
    avatarUrl?: string;
    appearance?: Persona["appearance"];
    traits?: Persona["traits"];
    requestVoiceClone?: boolean;
    consentVerified?: boolean;
  }) => Promise<{ ok: boolean; error?: string; code?: string }>;
  updatePersonaAvatar: (personaId: string, file: File) => Promise<{ ok: boolean; error?: string }>;
  deletePersona: (personaId: string, permanent?: boolean) => Promise<void>;

  // Voice & Consent & Calls
  uploadVoiceSample: (
    personaId: string,
    blob: Blob,
    filename?: string
  ) => Promise<{ ok: boolean; cloneId?: string; error?: string }>;
  verifyVoiceConsent: (
    personaId: string,
    accepted: boolean,
    statement: string,
    cloneId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  createVoiceClone: (
    personaId: string,
    cloneId?: string,
    voiceName?: string
  ) => Promise<{ ok: boolean; error?: string; code?: string }>;
  deleteClonedVoice: (cloneId?: string) => Promise<void>;
  deleteVoiceForPersona: (personaId: string) => Promise<void>;
  previewPersonaTts: (personaId: string, text: string) => Promise<void>;
  startVoiceCall: (personaId?: string) => Promise<void>;
  endVoiceCall: (durationSeconds?: number) => Promise<void>;

  // Settings & Billing
  updateGeneralSettings: (patch: {
    name?: string;
    email?: string;
    language?: string;
    timezone?: string;
    defaultPersonaId?: string | null;
  }) => Promise<void>;
  updateMemoryControls: (patch: Partial<UserSettingsState["memoryControls"]>) => Promise<void>;
  updateVoiceControls: (requireConsentCheck: boolean) => Promise<void>;
  updateAppearance: (patch: Partial<UserSettingsState["appearance"]>) => Promise<void>;
  updateNotifications: (patch: Partial<UserSettingsState["notifications"]>) => Promise<void>;
  updatePrivacy: (dataRetention: "forever" | "1y" | "30d") => Promise<void>;
  setThemeAccentColor: (color: string) => Promise<void>;
  checkoutPlan: (planId: "free" | "pro") => Promise<void>;
  cancelSubscription: () => Promise<void>;
  exportUserData: () => Promise<void>;
  deleteUserAccount: (confirmation: string) => Promise<{ ok: boolean; error?: string }>;
}

const STREAM_TEMP_ID_PREFIX = "streaming-";
let bootstrapInFlight: Promise<void> | null = null;

function handleApiFailure(
  err: unknown,
  addToast: (msg: string, variant?: ToastItem["variant"]) => void,
  setUpgradePrompt: (p: UpgradePromptState | null) => void,
  fallbackMessage: string
): { message: string; code?: string } {
  if (err instanceof EchoApiError) {
    if (err.status === 402 || err.code === "QUOTA_EXCEEDED") {
      setUpgradePrompt({
        message: err.message,
        meter: typeof err.details?.meter === "string" ? err.details.meter : undefined,
        limit: typeof err.details?.limit === "number" ? err.details.limit : undefined,
      });
      return { message: err.message, code: err.code };
    }
    addToast(err.message, "error");
    return { message: err.message, code: err.code };
  }
  const msg = err instanceof Error ? err.message : fallbackMessage;
  addToast(msg, "error");
  return { message: msg };
}

export const useEchoStore = create<EchoStoreState>()(
  persist(
    (set, get) => {
      const connectRealtime = () => {
        const prev = get().socket;
        if (prev) {
          prev.close();
          set({ socket: null });
        }

        const ws = echoApi.connectSocket((event, rawData) => {
          const data = (rawData ?? {}) as Record<string, unknown>;
          if (event === "avatar:state") {
            const state = data.state as AvatarState | undefined;
            if (state && data.personaId === get().activePersonaId) {
              set({ avatarState: state });
            }
          } else if (event === "chat:token") {
            const personaId = String(data.personaId ?? "");
            const fullText = String(data.fullText ?? "");
            const tempId = `${STREAM_TEMP_ID_PREFIX}${personaId}`;

            set((s) => ({
              isTyping: false,
              streamingMessageId: tempId,
              personas: s.personas.map((p) => {
                if (p.id !== personaId) return p;
                const hasTemp = p.messages.some((m) => m.id === tempId);
                const nextMessages: ChatMessage[] = hasTemp
                  ? p.messages.map((m) => (m.id === tempId ? { ...m, text: fullText } : m))
                  : [
                      ...p.messages,
                      {
                        id: tempId,
                        sender: "persona",
                        text: fullText,
                        timestamp: new Date().toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                        }),
                        dateGroup: "Today",
                      },
                    ];
                return { ...p, messages: dedupeMessages(nextMessages) };
              }),
            }));
          } else if (event === "chat:complete") {
            const personaId = String(data.personaId ?? "");
            const serverMsg = data.message as ChatMessage | undefined;
            const recalledMemories = Array.isArray(data.recalledMemories)
              ? (data.recalledMemories as Array<{ id: string; content: string; source: string }>)
              : undefined;
            const tempId = `${STREAM_TEMP_ID_PREFIX}${personaId}`;
            if (serverMsg) {
              const mergedMsg: ChatMessage = {
                ...serverMsg,
                ...(recalledMemories && recalledMemories.length > 0
                  ? {
                      recalledCount: recalledMemories.length,
                      recalledMemories,
                      recalledMemory: serverMsg.recalledMemory ?? recalledMemories[0].content,
                      recalledSource: serverMsg.recalledSource ?? recalledMemories[0].source,
                    }
                  : {}),
              };
              set((s) => ({
                isTyping: false,
                streamingMessageId: null,
                avatarState: "idle",
                personas: s.personas.map((p) => {
                  if (p.id !== personaId) return p;
                  const filtered = p.messages.filter((m) => m.id !== tempId);
                  return {
                    ...p,
                    messages: dedupeMessages([...filtered, mergedMsg]),
                  };
                }),
              }));
              // Refetch memory vault & billing so extracted memories and usage move without reload
              setTimeout(() => {
                void get().refreshPersonaMemories(personaId);
                void get().loadSettings();
              }, 350);
            }
          } else if (event === "chat:proactive") {
            const personaId = String(data.personaId ?? "");
            const msg = data.message as ChatMessage | undefined;
            if (msg) {
              set((s) => ({
                personas: s.personas.map((p) =>
                  p.id === personaId
                    ? { ...p, messages: dedupeMessages([...p.messages, msg]) }
                    : p
                ),
              }));
            }
          } else if (event === "usage:warning") {
            const status = String(data.status ?? "amber");
            const percent = Number(data.percent ?? 80);
            get().addToast(
              `Usage warning: ${String(data.meterId ?? "plan")} is at ${percent}% (${status.toUpperCase()})`,
              status === "red" ? "error" : "default"
            );
          } else if (event === "error") {
            set({ isTyping: false, streamingMessageId: null, avatarState: "idle" });
            const code = String(data.code ?? "");
            const message = String(data.message ?? "Realtime error");
            if (code === "QUOTA_EXCEEDED") {
              set({ upgradePrompt: { message } });
            } else {
              get().addToast(message, "error");
            }
          }
        });

        if (ws) {
          ws.onclose = () => {
            if (get().socket === ws) {
              set({ socket: null });
            }
          };
          set({ socket: ws });
        }
      };

      return {
        authStatus: "loading",
        authUser: null,
        authError: null,

        personas: [],
        personasLoading: false,
        personasError: null,
        activePersonaId: "",

        userSettings: null,
        settingsLoading: false,
        settingsError: null,

        voices: [],
        memoryOverview: null,
        chatPagination: {},
        fileJobs: {},
        activeCall: null,
        upgradePrompt: null,
        socket: null,

        avatarState: "idle",
        railSection: "chat",
        inspectorTab: "activity",
        mobileScreen: "list",
        mobileFilter: "all",
        personaPanelOpen: true,
        inspectorOpen: false,
        studioOpen: false,
        settingsOpen: false,
        settingsSection: "general",
        shortcutsOpen: false,
        callStatus: "none",
        searchQuery: "",
        searchFocused: false,
        isTyping: false,
        streamingMessageId: null,
        activePlayingVoiceId: null,
        pendingMemoryPrompt: null,
        toasts: [],

        clearAuthError: () => set({ authError: null }),

        bootstrapSession: async () => {
          if (bootstrapInFlight) {
            return bootstrapInFlight;
          }
          if (get().authStatus === "authenticated" && echoApi.getAccessToken()) {
            return;
          }
          bootstrapInFlight = (async () => {
            set({ authStatus: "loading", authError: null });
            try {
              const refreshed = await echoApi.refreshToken();
              set({
                authStatus: "authenticated",
                authUser: refreshed.user,
              });
              await get().loadAllData();
              connectRealtime();
            } catch {
              echoApi.setAccessToken(null);
              set({
                authStatus: "unauthenticated",
                authUser: null,
                personas: [],
                userSettings: null,
              });
            } finally {
              bootstrapInFlight = null;
            }
          })();
          return bootstrapInFlight;
        },

        login: async (email, password) => {
          set({ authError: null });
          try {
            const res = await echoApi.login({ email, password });
            set({ authStatus: "authenticated", authUser: res.user });
            await get().loadAllData();
            connectRealtime();
            return { ok: true };
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Login failed";
            set({ authError: msg });
            return { ok: false, error: msg };
          }
        },

        register: async (name, email, password) => {
          set({ authError: null });
          try {
            const res = await echoApi.register({ name, email, password });
            set({
              authStatus: "authenticated",
              authUser: res.user,
              activePersonaId: "",
            });
            await get().loadAllData();
            connectRealtime();
            return { ok: true };
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Registration failed";
            set({ authError: msg });
            return { ok: false, error: msg };
          }
        },

        logout: async () => {
          const ws = get().socket;
          if (ws) ws.close();
          await echoApi.logout();
          set({
            authStatus: "unauthenticated",
            authUser: null,
            authError: null,
            personas: [],
            activePersonaId: "",
            userSettings: null,
            voices: [],
            memoryOverview: null,
            socket: null,
            settingsOpen: false,
            inspectorOpen: false,
            studioOpen: false,
            callStatus: "none",
            activeCall: null,
          });
        },

        loadAllData: async () => {
          await Promise.all([
            get().loadPersonas(),
            get().loadSettings(),
            get().loadVoices(),
            get().loadMemoryOverview(),
          ]);
        },

        loadPersonas: async () => {
          set({ personasLoading: true, personasError: null });
          try {
            const res = await echoApi.listPersonas();
            const list = res.personas.map(normalizePersona);
            const currentId = get().activePersonaId;
            const defaultId = get().userSettings?.profile.defaultPersonaId;
            const validActive = list.some((p) => p.id === currentId)
              ? currentId
              : list.some((p) => p.id === defaultId)
              ? defaultId!
              : list[0]?.id ?? "";

            set({
              personas: list,
              activePersonaId: validActive,
              personasLoading: false,
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Failed to load personas";
            set({ personasError: msg, personasLoading: false });
          }
        },

        loadSettings: async () => {
          set({ settingsLoading: true, settingsError: null });
          try {
            const settings = await echoApi.getSettings();
            set({ userSettings: settings, settingsLoading: false });
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Failed to load settings";
            set({ settingsError: msg, settingsLoading: false });
          }
        },

        loadVoices: async () => {
          try {
            const res = await echoApi.listAllVoices();
            set({ voices: res.voices });
          } catch {
            // Leave current state intact on silent refresh
          }
        },

        loadMemoryOverview: async () => {
          try {
            const overview = await echoApi.getMemoryOverview();
            set({ memoryOverview: overview });
          } catch {
            // Leave current state intact
          }
        },

        loadChatHistory: async (personaId, loadMore = false) => {
          if (!personaId) return;
          const cursor = loadMore ? get().chatPagination[personaId]?.nextCursor ?? undefined : undefined;
          try {
            const res = await echoApi.getMessages(personaId, cursor);
            set((s) => ({
              chatPagination: {
                ...s.chatPagination,
                [personaId]: { hasMore: res.hasMore, nextCursor: res.nextCursor },
              },
              personas: s.personas.map((p) =>
                p.id === personaId
                  ? {
                      ...p,
                      unreadCount: 0,
                      messages: loadMore
                        ? dedupeMessages([...res.messages, ...p.messages])
                        : dedupeMessages(res.messages),
                    }
                  : p
              ),
            }));
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to load chat");
          }
        },

        setActivePersona: (id) => {
          set((s) => ({
            activePersonaId: id,
            avatarState: "idle",
            pendingMemoryPrompt: null,
            personas: s.personas.map((p) =>
              p.id === id ? { ...p, unreadCount: 0 } : p
            ),
          }));
          void get().loadChatHistory(id, false);
        },

        setAvatarState: (avatarState) => set({ avatarState }),
        setRailSection: (railSection) => set({ railSection }),
        setInspectorTab: (inspectorTab) => set({ inspectorTab }),
        setMobileScreen: (mobileScreen) => set({ mobileScreen }),
        setMobileFilter: (mobileFilter) => set({ mobileFilter }),
        togglePersonaPanel: () => set((s) => ({ personaPanelOpen: !s.personaPanelOpen })),
        setPersonaPanelOpen: (personaPanelOpen) => set({ personaPanelOpen }),
        toggleInspector: () =>
          set((s) => {
            const next = !s.inspectorOpen;
            return { inspectorOpen: next, railSection: next ? s.railSection : "chat" };
          }),
        setInspectorOpen: (inspectorOpen) =>
          set((s) => ({
            inspectorOpen,
            railSection: inspectorOpen ? s.railSection : "chat",
          })),
        setStudioOpen: (studioOpen) => set({ studioOpen }),
        setSettingsOpen: (settingsOpen, section) => {
          set((s) => ({
            settingsOpen,
            settingsSection: section ?? s.settingsSection,
            railSection: settingsOpen ? s.railSection : "chat",
          }));
          if (settingsOpen) {
            void get().loadSettings();
            void get().loadVoices();
            void get().loadMemoryOverview();
          }
        },
        setSettingsSection: (settingsSection) => set({ settingsSection }),
        setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
        setCallStatus: (callStatus) =>
          set((s) => ({
            callStatus,
            avatarState: callStatus === "none" ? "idle" : s.avatarState,
          })),
        setSearchQuery: (searchQuery) => set({ searchQuery }),
        setSearchFocused: (searchFocused) => set({ searchFocused }),
        setActivePlayingVoiceId: (activePlayingVoiceId) => set({ activePlayingVoiceId }),
        setUpgradePrompt: (upgradePrompt) => set({ upgradePrompt }),

        addToast: (message, variant = "default") => {
          const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          set((s) => ({ toasts: [...s.toasts, { id, message, variant }] }));
          setTimeout(() => get().dismissToast(id), 3500);
        },

        dismissToast: (id) =>
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

        sendMessage: async (text, options) => {
          const { activePersonaId, socket } = get();
          if (!activePersonaId || !text.trim()) return;

          const tempUserId = `local-${Date.now()}`;
          const nowTime = new Date().toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          });

          set((s) => ({
            avatarState: "thinking",
            isTyping: true,
            activePlayingVoiceId: null,
            personas: s.personas.map((p) =>
              p.id === activePersonaId
                ? {
                    ...p,
                    messages: dedupeMessages([
                      ...p.messages,
                      {
                        id: tempUserId,
                        sender: "user",
                        text: text.trim(),
                        timestamp: nowTime,
                        dateGroup: "Today",
                        ...(options?.replyTo ? { replyTo: options.replyTo } : {}),
                      },
                    ]),
                  }
                : p
            ),
          }));

          // Prefer WebSocket streaming when connected
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(
              JSON.stringify({
                event: "chat:send",
                data: {
                  personaId: activePersonaId,
                  text: text.trim(),
                  replyToId: options?.replyTo?.id,
                },
              })
            );
            return;
          }

          // SSE fallback
          try {
            const tempStreamId = `${STREAM_TEMP_ID_PREFIX}${activePersonaId}`;
            await echoApi.sendMessageSse(
              activePersonaId,
              { text: text.trim(), replyToId: options?.replyTo?.id },
              {
                onToken: (_delta, fullText) => {
                  set((s) => ({
                    isTyping: false,
                    avatarState: "talking",
                    streamingMessageId: tempStreamId,
                    personas: s.personas.map((p) => {
                      if (p.id !== activePersonaId) return p;
                      const hasTemp = p.messages.some((m) => m.id === tempStreamId);
                      const nextMsgs: ChatMessage[] = hasTemp
                        ? p.messages.map((m) =>
                            m.id === tempStreamId ? { ...m, text: fullText } : m
                          )
                        : [
                            ...p.messages,
                            {
                              id: tempStreamId,
                              sender: "persona",
                              text: fullText,
                              timestamp: nowTime,
                              dateGroup: "Today",
                            },
                          ];
                      return { ...p, messages: dedupeMessages(nextMsgs) };
                    }),
                  }));
                },
                onComplete: (result) => {
                  set((s) => ({
                    isTyping: false,
                    streamingMessageId: null,
                    avatarState: "idle",
                    personas: s.personas.map((p) => {
                      if (p.id !== activePersonaId) return p;
                      const cleaned = p.messages.filter(
                        (m) => m.id !== tempUserId && m.id !== tempStreamId
                      );
                      return {
                        ...p,
                        messages: dedupeMessages([
                          ...cleaned,
                          result.userMessage,
                          result.assistantMessage,
                        ]),
                      };
                    }),
                  }));
                  void get().refreshPersonaMemories(activePersonaId);
                  void get().loadSettings();
                },
              }
            );
          } catch (err) {
            set((s) => ({
              isTyping: false,
              streamingMessageId: null,
              avatarState: "idle",
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? { ...p, messages: p.messages.filter((m) => m.id !== tempUserId) }
                  : p
              ),
            }));
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Message failed");
          }
        },

        sendVoiceNoteBlob: async (blob) => {
          const { activePersonaId } = get();
          if (!activePersonaId) return;
          set({ isTyping: true, avatarState: "thinking" });
          try {
            const res = await echoApi.uploadVoiceNote(activePersonaId, blob);
            set((s) => ({
              isTyping: false,
              avatarState: "idle",
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? {
                      ...p,
                      messages: dedupeMessages([
                        ...p.messages,
                        res.userMessage,
                        res.assistantMessage,
                      ]),
                    }
                  : p
              ),
            }));
            get().addToast("Voice note transcribed & replied", "success");
            void get().loadSettings();
            void get().refreshPersonaMemories(activePersonaId);
          } catch (err) {
            set({ isTyping: false, avatarState: "idle" });
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Voice note failed");
          }
        },

        triggerProactiveFollowUp: async () => {
          const { activePersonaId } = get();
          if (!activePersonaId) return;
          try {
            const res = await echoApi.triggerProactive(activePersonaId);
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? { ...p, messages: dedupeMessages([...p.messages, res.message]) }
                  : p
              ),
            }));
            get().addToast("Proactive follow-up received");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to trigger check-in");
          }
        },

        reactToMessage: async (messageId, emoji) => {
          const { activePersonaId } = get();
          if (!activePersonaId) return;
          try {
            const res = await echoApi.reactToMessage(activePersonaId, messageId, emoji);
            set((s) => ({
              avatarState: "happy",
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? {
                      ...p,
                      messages: p.messages.map((m) =>
                        m.id === messageId ? res.message : m
                      ),
                    }
                  : p
              ),
            }));
            setTimeout(() => {
              if (get().avatarState === "happy") set({ avatarState: "idle" });
            }, 2000);
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to react");
          }
        },

        confirmSavePendingMemory: async () => {
          const pending = get().pendingMemoryPrompt;
          if (!pending) return;
          await get().addMemory(pending, "event");
          set({ pendingMemoryPrompt: null });
        },

        dismissPendingMemory: () => set({ pendingMemoryPrompt: null }),

        refreshPersonaMemories: async (personaId) => {
          if (!personaId) return;
          try {
            const res = await echoApi.listMemories(personaId);
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === personaId ? { ...p, memories: res.memories } : p
              ),
            }));
            void get().loadMemoryOverview();
          } catch {
            // Keep existing list on transient error
          }
        },

        addMemory: async (content, category) => {
          const { activePersonaId } = get();
          if (!activePersonaId || !content.trim()) return;
          try {
            const res = await echoApi.addMemory(activePersonaId, { content, category });
            await get().refreshPersonaMemories(activePersonaId);
            void get().loadSettings();
            get().addToast(
              res.deduplicated ? "Similar memory already stored" : "Memory saved",
              "success"
            );
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to save memory");
          }
        },

        updateMemory: async (memoryId, content) => {
          const { activePersonaId } = get();
          if (!activePersonaId) return;
          try {
            const res = await echoApi.updateMemory(activePersonaId, memoryId, { content });
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? {
                      ...p,
                      memories: p.memories.map((m) =>
                        m.id === memoryId ? res.memory : m
                      ),
                    }
                  : p
              ),
            }));
            get().addToast("Memory updated", "success");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update memory");
          }
        },

        togglePinMemory: async (memoryId) => {
          const { activePersonaId, personas } = get();
          const p = personas.find((item) => item.id === activePersonaId);
          const mem = p?.memories.find((m) => m.id === memoryId);
          if (!p || !mem) return;
          try {
            const res = await echoApi.updateMemory(activePersonaId, memoryId, {
              pinned: !mem.pinned,
            });
            set((s) => ({
              personas: s.personas.map((item) =>
                item.id === activePersonaId
                  ? {
                      ...item,
                      memories: item.memories.map((m) =>
                        m.id === memoryId ? res.memory : m
                      ),
                    }
                  : item
              ),
            }));
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to toggle pin");
          }
        },

        deleteMemory: async (memoryId) => {
          const { activePersonaId } = get();
          if (!activePersonaId) return;
          try {
            await echoApi.deleteMemory(activePersonaId, memoryId);
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === activePersonaId
                  ? { ...p, memories: p.memories.filter((m) => m.id !== memoryId) }
                  : p
              ),
            }));
            void get().loadMemoryOverview();
            void get().loadSettings();
            get().addToast("Memory removed");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to delete memory");
          }
        },

        clearAllMemories: async (confirmation) => {
          try {
            const res = await echoApi.deleteAllMemories(confirmation);
            set((s) => ({
              personas: s.personas.map((p) => ({ ...p, memories: [] })),
            }));
            await get().loadMemoryOverview();
            await get().loadSettings();
            get().addToast(`Deleted ${res.deletedCount} memories`);
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Failed to wipe memories"
            );
            return { ok: false, error: info.message };
          }
        },

        exportPersonaMemories: async (personaId) => {
          try {
            const data = await echoApi.exportPersonaMemories(personaId);
            const blob = new Blob([JSON.stringify(data, null, 2)], {
              type: "application/json",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `echo-memories-${personaId.slice(0, 8)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            get().addToast("Memories exported", "success");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Export failed");
          }
        },

        uploadFile: async (personaId, file) => {
          try {
            const res = await echoApi.uploadFileDirect(personaId, file);
            set((s) => ({
              fileJobs: { ...s.fileJobs, [res.file.id]: res.job },
              personas: s.personas.map((p) =>
                p.id === personaId ? { ...p, files: [res.file, ...p.files] } : p
              ),
            }));
            if (res.job.status === "failed") {
              get().addToast(res.job.errorMessage || "File parse failed", "error");
              return { ok: false, error: res.job.errorMessage || "Parse failed" };
            }
            if (res.job.status === "queued" || res.job.status === "processing") {
              const poll = async () => {
                for (let i = 0; i < 10; i += 1) {
                  await new Promise((r) => setTimeout(r, 800));
                  const statusRes = await echoApi.getIngestionJob(personaId, res.job.id);
                  set((s) => ({
                    fileJobs: { ...s.fileJobs, [res.file.id]: statusRes.job },
                  }));
                  if (statusRes.job.status === "completed" || statusRes.job.status === "failed") {
                    break;
                  }
                }
                await get().refreshPersonaMemories(personaId);
                await get().loadSettings();
              };
              void poll();
            } else {
              await get().refreshPersonaMemories(personaId);
              await get().loadSettings();
            }
            get().addToast(
              `Uploaded ${file.name} (${res.job.memoriesCreated} memories extracted)`,
              "success"
            );
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "File upload failed"
            );
            return { ok: false, error: info.message };
          }
        },

        deleteFile: async (personaId, fileId) => {
          try {
            await echoApi.deleteFile(personaId, fileId);
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === personaId
                  ? { ...p, files: p.files.filter((f) => f.id !== fileId) }
                  : p
              ),
            }));
            void get().loadSettings();
            get().addToast("File deleted");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to delete file");
          }
        },

        addSkill: async (skill) => {
          const { activePersonaId, personas } = get();
          const p = personas.find((x) => x.id === activePersonaId);
          if (!p || !skill.trim() || p.skills.includes(skill.trim())) return;
          const nextSkills = [...p.skills, skill.trim()];
          try {
            const res = await echoApi.updatePersona(activePersonaId, { skills: nextSkills });
            set((s) => ({
              personas: s.personas.map((item) =>
                item.id === activePersonaId ? normalizePersona(res.persona) : item
              ),
            }));
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to add skill");
          }
        },

        toggleProactive: async () => {
          const { activePersonaId, personas } = get();
          const p = personas.find((x) => x.id === activePersonaId);
          if (!p) return;
          try {
            const res = await echoApi.updatePersona(activePersonaId, {
              proactiveEnabled: !p.proactiveEnabled,
            });
            set((s) => ({
              personas: s.personas.map((item) =>
                item.id === activePersonaId ? normalizePersona(res.persona) : item
              ),
            }));
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update setting");
          }
        },

        togglePersonaMemory: async () => {
          const { activePersonaId, personas } = get();
          const p = personas.find((x) => x.id === activePersonaId);
          if (!p) return;
          const currentEnabled = (p as Persona & { memoryEnabled?: boolean }).memoryEnabled !== false;
          try {
            const res = await echoApi.updatePersona(activePersonaId, {
              memoryEnabled: !currentEnabled,
            });
            set((s) => ({
              personas: s.personas.map((item) =>
                item.id === activePersonaId ? normalizePersona(res.persona) : item
              ),
            }));
            void get().loadSettings();
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to toggle memory");
          }
        },

        createPersona: async (input) => {
          try {
            const res = await echoApi.createPersona(input);
            const created = normalizePersona(res.persona);
            set((s) => ({
              personas: [created, ...s.personas],
              activePersonaId: created.id,
              mobileScreen: "chat",
              studioOpen: false,
              avatarState: created.relationship === "memorial" ? "idle" : "happy",
            }));
            void get().loadSettings();
            void get().loadMemoryOverview();
            get().addToast(`Created ${created.name}`, "success");
            setTimeout(() => {
              if (get().avatarState === "happy") set({ avatarState: "idle" });
            }, 1800);
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Failed to create persona"
            );
            return { ok: false, error: info.message, code: info.code };
          }
        },

        updatePersonaAvatar: async (personaId, file) => {
          try {
            const res = await echoApi.uploadAvatar(personaId, file, "portrait");
            const nextUrl = resolveApiUrl(res.signedUrl);
            set((s) => ({
              personas: s.personas.map((p) =>
                p.id === personaId ? { ...p, avatarUrl: nextUrl } : p
              ),
            }));
            get().addToast("Avatar updated", "success");
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Avatar upload failed"
            );
            return { ok: false, error: info.message };
          }
        },

        deletePersona: async (personaId, permanent = false) => {
          try {
            await echoApi.deletePersona(personaId, permanent);
            set((s) => {
              const nextList = s.personas.filter((p) => p.id !== personaId);
              return {
                personas: nextList,
                activePersonaId:
                  s.activePersonaId === personaId ? nextList[0]?.id ?? "" : s.activePersonaId,
                inspectorOpen: false,
              };
            });
            void get().loadSettings();
            void get().loadMemoryOverview();
            get().addToast(permanent ? "Persona permanently deleted" : "Persona archived");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to remove persona");
          }
        },

        uploadVoiceSample: async (personaId, blob, filename = "sample.wav") => {
          try {
            const res = await echoApi.uploadVoiceSample(personaId, blob, filename);
            await get().loadVoices();
            get().addToast("Voice sample uploaded (consent pending)", "success");
            return { ok: true, cloneId: res.voiceClone.id };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Sample upload failed"
            );
            return { ok: false, error: info.message };
          }
        },

        verifyVoiceConsent: async (personaId, accepted, statement, cloneId) => {
          try {
            await echoApi.verifyVoiceConsent(personaId, {
              accepted,
              statement,
              cloneId,
            });
            await get().loadVoices();
            get().addToast("Voice consent verified", "success");
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Consent verification failed"
            );
            return { ok: false, error: info.message };
          }
        },

        createVoiceClone: async (personaId, cloneId, voiceName) => {
          try {
            await echoApi.createVoiceClone(personaId, { cloneId, voiceName });
            await Promise.all([get().loadVoices(), get().loadPersonas()]);
            get().addToast("Voice clone activated", "success");
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Voice cloning blocked"
            );
            return { ok: false, error: info.message, code: info.code };
          }
        },

        deleteClonedVoice: async (cloneId) => {
          const { activePersonaId, voices } = get();
          const target = cloneId
            ? voices.find((v) => v.id === cloneId)
            : voices.find((v) => v.personaId === activePersonaId);
          if (!target) return;
          try {
            await echoApi.deleteVoiceClone(target.id);
            await Promise.all([get().loadVoices(), get().loadPersonas()]);
            get().addToast("Cloned voice removed from archive");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to delete voice");
          }
        },

        deleteVoiceForPersona: async (personaId) => {
          const targets = get().voices.filter((v) => v.personaId === personaId);
          for (const v of targets) {
            await get().deleteClonedVoice(v.id);
          }
        },

        previewPersonaTts: async (personaId, text) => {
          try {
            const buf = await echoApi.previewTts(personaId, text);
            const blob = new Blob([buf], { type: "audio/wav" });
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.onended = () => URL.revokeObjectURL(url);
            await audio.play().catch(() => {
              // Headless/autoplay browsers may reject play(); still keep valid audio fetched
            });
            get().addToast("Playing TTS preview (mock WAV)", "success");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "TTS preview failed");
          }
        },

        startVoiceCall: async (personaId) => {
          const targetId = personaId ?? get().activePersonaId;
          if (!targetId) return;
          try {
            const res = await echoApi.startCall(targetId);
            set({
              activeCall: {
                callId: res.callId,
                roomName: res.roomName,
                provider: res.provider,
                serverUrl: res.serverUrl,
                personaId: targetId,
              },
              callStatus: "active",
            });
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Could not start call");
          }
        },

        endVoiceCall: async (durationSeconds) => {
          const call = get().activeCall;
          set({ callStatus: "none", activeCall: null, avatarState: "idle" });
          if (!call) return;
          try {
            const res = await echoApi.endCall(call.personaId, call.callId, durationSeconds);
            get().addToast(`Call ended • ${res.minutesBilled} min billed`);
            void get().loadSettings();
            void get().loadPersonas();
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to end call");
          }
        },

        updateGeneralSettings: async (patch) => {
          try {
            const next = await echoApi.updateGeneralSettings(patch);
            set({
              userSettings: next,
              authUser: get().authUser
                ? {
                    ...get().authUser!,
                    name: next.profile.name,
                    email: next.profile.email,
                  }
                : null,
            });
            get().addToast("Settings saved", "success");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to save settings");
          }
        },

        updateMemoryControls: async (patch) => {
          try {
            const next = await echoApi.updateMemoryControls(patch);
            set({ userSettings: next });
            void get().loadMemoryOverview();
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update memory controls");
          }
        },

        updateVoiceControls: async (requireConsentCheck) => {
          try {
            const next = await echoApi.updateVoiceControls(requireConsentCheck);
            set({ userSettings: next });
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update consent policy");
          }
        },

        updateAppearance: async (patch) => {
          try {
            const next = await echoApi.updateAppearance(patch);
            set({ userSettings: next });
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update appearance");
          }
        },

        updateNotifications: async (patch) => {
          try {
            const next = await echoApi.updateNotifications(patch);
            set({ userSettings: next });
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update notifications");
          }
        },

        updatePrivacy: async (dataRetention) => {
          try {
            const next = await echoApi.updatePrivacy(dataRetention);
            set({ userSettings: next });
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Failed to update privacy");
          }
        },

        setThemeAccentColor: async (color) => {
          await get().updateAppearance({ accentColor: color });
          const { activePersonaId } = get();
          if (activePersonaId) {
            const gradientMap: Record<string, string> = {
              "#E8A0B4": "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
              "#A78BFA": "linear-gradient(135deg, #5F439E 0%, #48317C 100%)",
              "#5EEAD4": "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
              "#FBBF24": "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
              "#93C5FD": "linear-gradient(135deg, #2D5482 0%, #203D61 100%)",
              "#FCA5A5": "linear-gradient(135deg, #8E3A3A 0%, #6B2A2A 100%)",
            };
            try {
              const res = await echoApi.updatePersona(activePersonaId, {
                accentColor: color,
                bubbleGradient: gradientMap[color] ?? "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
              });
              set((s) => ({
                personas: s.personas.map((p) =>
                  p.id === activePersonaId ? normalizePersona(res.persona) : p
                ),
              }));
            } catch {
              // Appearance setting already saved
            }
          }
        },

        checkoutPlan: async (planId) => {
          try {
            const res = await echoApi.checkoutPlan(planId);
            if (res.mode === "stripe" && res.url) {
              window.location.href = res.url;
              return;
            }
            await get().loadSettings();
            await get().loadPersonas();
            set({ upgradePrompt: null });
            get().addToast(`Switched to ${planId === "pro" ? "Pro" : "Free"} plan`, "success");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Checkout failed");
          }
        },

        cancelSubscription: async () => {
          try {
            await echoApi.cancelSubscription();
            await get().loadSettings();
            get().addToast("Subscription set to cancel at period end");
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Cancel failed");
          }
        },

        exportUserData: async () => {
          try {
            const job = await echoApi.requestDataExport();
            if (job.downloadUrl) {
              const fullUrl = resolveApiUrl(job.downloadUrl);
              const a = document.createElement("a");
              a.href = fullUrl;
              a.download = "echo-persona-archive.json";
              a.target = "_blank";
              a.click();
              get().addToast("Archive export ready — downloading JSON", "success");
            } else {
              get().addToast(`Export job queued (${job.status})`);
            }
          } catch (err) {
            handleApiFailure(err, get().addToast, get().setUpgradePrompt, "Export failed");
          }
        },

        deleteUserAccount: async (confirmation) => {
          try {
            await echoApi.deleteAccount(confirmation);
            const ws = get().socket;
            if (ws) ws.close();
            echoApi.setAccessToken(null);
            set({
              authStatus: "unauthenticated",
              authUser: null,
              personas: [],
              activePersonaId: "",
              userSettings: null,
              voices: [],
              memoryOverview: null,
              settingsOpen: false,
              inspectorOpen: false,
              studioOpen: false,
              callStatus: "none",
              activeCall: null,
              socket: null,
            });
            get().addToast("Account permanently deleted");
            return { ok: true };
          } catch (err) {
            const info = handleApiFailure(
              err,
              get().addToast,
              get().setUpgradePrompt,
              "Delete account failed"
            );
            return { ok: false, error: info.message };
          }
        },
      };
    },
    {
      name: "echo-ui-prefs-v1",
      partialize: (state) => ({
        activePersonaId: state.activePersonaId,
        personaPanelOpen: state.personaPanelOpen,
        mobileFilter: state.mobileFilter,
      }),
    }
  )
);
