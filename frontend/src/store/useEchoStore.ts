"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AvatarState,
  ChatMessage,
  KnowledgeFile,
  MemoryItem,
  Persona,
  RelationshipType,
} from "@/types/persona";
import { SEED_PERSONAS } from "@/data/seedPersonas";
import {
  INITIAL_USER_SETTINGS,
  SettingsSection,
  UserSettingsState,
} from "@/data/settingsMock";
import { chatService } from "@/services/chatService";
import { memoryService } from "@/services/memoryService";

export type RailSection =
  | "chat"
  | "search"
  | "memories"
  | "followups"
  | "personas"
  | "files";

export type InspectorTab = "activity" | "voice" | "memory" | "files";

export type MobileScreen = "list" | "chat" | "memories" | "calls" | "profile";

export interface ToastItem {
  id: string;
  message: string;
}

interface EchoStoreState {
  personas: Persona[];
  activePersonaId: string;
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
  userSettings: UserSettingsState;

  // Actions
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
  addToast: (message: string) => void;
  dismissToast: (id: string) => void;

  // Chat & Persona Actions
  sendMessage: (
    text: string,
    options?: {
      asVoiceNote?: boolean;
      voiceDuration?: string;
      voiceWaveform?: number[];
      replyTo?: ChatMessage["replyTo"];
    }
  ) => void;
  triggerProactiveFollowUp: () => void;
  reactToMessage: (messageId: string, emoji: string) => void;
  confirmSavePendingMemory: () => void;
  dismissPendingMemory: () => void;

  // Memory & Files Actions
  addMemory: (content: string, category: MemoryItem["category"]) => void;
  updateMemory: (memoryId: string, content: string) => void;
  togglePinMemory: (memoryId: string) => void;
  deleteMemory: (memoryId: string) => void;
  toggleProactive: () => void;
  deleteClonedVoice: () => void;
  addFile: (file: KnowledgeFile) => void;
  addSkill: (skill: string) => void;
  createPersona: (persona: Persona) => void;
  updateUserSettings: (
    updater: (prev: UserSettingsState) => UserSettingsState
  ) => void;
  setThemeAccentColor: (color: string) => void;
  clearAllMemories: () => void;
  deleteVoiceForPersona: (personaId: string) => void;
  resetDemoData: () => void;
}

export const useEchoStore = create<EchoStoreState>()(
  persist(
    (set, get) => ({
      personas: SEED_PERSONAS,
      activePersonaId: SEED_PERSONAS[0].id,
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
      userSettings: INITIAL_USER_SETTINGS,

      setActivePersona: (id) =>
        set((s) => ({
          activePersonaId: id,
          avatarState: "idle",
          pendingMemoryPrompt: null,
          personas: s.personas.map((p) =>
            p.id === id ? { ...p, unreadCount: 0 } : p
          ),
        })),

      setAvatarState: (avatarState) => {
        set({ avatarState });
        if (avatarState === "happy") {
          setTimeout(() => {
            if (get().avatarState === "happy") {
              set({ avatarState: "idle" });
            }
          }, 2500);
        }
      },

      setRailSection: (railSection) => set({ railSection }),

      setInspectorTab: (inspectorTab) => set({ inspectorTab }),

      setMobileScreen: (mobileScreen) => set({ mobileScreen }),

      setMobileFilter: (mobileFilter) => set({ mobileFilter }),

      togglePersonaPanel: () =>
        set((s) => ({ personaPanelOpen: !s.personaPanelOpen })),

      setPersonaPanelOpen: (personaPanelOpen) => set({ personaPanelOpen }),

      toggleInspector: () =>
        set((s) => {
          const next = !s.inspectorOpen;
          return {
            inspectorOpen: next,
            railSection: next ? s.railSection : "chat",
          };
        }),

      setInspectorOpen: (inspectorOpen) =>
        set((s) => ({
          inspectorOpen,
          railSection: inspectorOpen ? s.railSection : "chat",
        })),

      setStudioOpen: (studioOpen) => set({ studioOpen }),

      setSettingsOpen: (settingsOpen, section) =>
        set((s) => ({
          settingsOpen,
          settingsSection: section ?? s.settingsSection,
          railSection: settingsOpen ? s.railSection : "chat",
        })),

      setSettingsSection: (settingsSection) => set({ settingsSection }),

      setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

      setCallStatus: (callStatus) =>
        set((s) => ({
          callStatus,
          avatarState: callStatus === "none" ? "idle" : s.avatarState,
        })),

      setSearchQuery: (searchQuery) => set({ searchQuery }),

      setSearchFocused: (searchFocused) => set({ searchFocused }),

      setActivePlayingVoiceId: (activePlayingVoiceId) =>
        set({ activePlayingVoiceId }),

      addToast: (message) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts, { id, message }] }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 3200);
      },

      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      sendMessage: (text, options) => {
        const { activePersonaId, personas } = get();
        const persona = personas.find((p) => p.id === activePersonaId);
        if (!persona) return;

        const now = new Date().toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });

        const userMsg: ChatMessage = {
          id: `u-${Date.now()}`,
          sender: "user",
          text: options?.asVoiceNote ? "" : text,
          timestamp: now,
          dateGroup: "Today",
          ...(options?.replyTo ? { replyTo: options.replyTo } : {}),
          ...(options?.asVoiceNote
            ? {
                voiceNote: {
                  duration: options.voiceDuration ?? "0:08",
                  waveform:
                    options.voiceWaveform ?? [
                      30, 58, 42, 82, 64, 48, 74, 52, 38, 66, 44, 28,
                    ],
                },
              }
            : {}),
        };

        const shouldPrompt =
          !options?.asVoiceNote && memoryService.shouldPromptSave(text);

        set((s) => ({
          avatarState: "thinking",
          isTyping: true,
          activePlayingVoiceId: null,
          pendingMemoryPrompt: shouldPrompt ? text : s.pendingMemoryPrompt,
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? { ...p, messages: [...p.messages, userMsg] }
              : p
          ),
        }));

        const fullReply = chatService.generateReplyText(persona, text);

        // Brief thinking pause before streaming reply token-by-token
        setTimeout(() => {
          const replyId = `p-${Date.now()}`;
          const replyTime = new Date().toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          });

          set((s) => ({
            isTyping: false,
            avatarState: "talking",
            streamingMessageId: replyId,
            personas: s.personas.map((p) =>
              p.id === activePersonaId
                ? {
                    ...p,
                    messages: [
                      ...p.messages,
                      {
                        id: replyId,
                        sender: "persona",
                        text: "",
                        timestamp: replyTime,
                        dateGroup: "Today",
                      },
                    ],
                  }
                : p
            ),
          }));

          chatService.streamTokens(
            fullReply,
            (partial) => {
              set((s) => ({
                personas: s.personas.map((p) =>
                  p.id === activePersonaId
                    ? {
                        ...p,
                        messages: p.messages.map((m) =>
                          m.id === replyId ? { ...m, text: partial } : m
                        ),
                      }
                    : p
                ),
              }));
            },
            () => {
              set({ avatarState: "idle", streamingMessageId: null });
            }
          );
        }, 650);
      },

      triggerProactiveFollowUp: () => {
        const { activePersonaId, personas } = get();
        const persona = personas.find((p) => p.id === activePersonaId);
        if (!persona) return;

        const followUp = chatService.generateProactiveFollowUp(persona);
        const now = new Date().toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });

        set((s) => ({
          avatarState: "talking",
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  messages: [
                    ...p.messages,
                    {
                      id: `pro-${Date.now()}`,
                      sender: "persona",
                      text: followUp.text,
                      timestamp: now,
                      dateGroup: "Today",
                      isProactive: true,
                      recalledMemory: followUp.recalledMemory,
                      recalledSource: followUp.recalledSource,
                    },
                  ],
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      title: "Sent proactive follow-up",
                      subtitle: followUp.recalledMemory
                        ? `Recalled: ${followUp.recalledMemory}`
                        : "Ambient check-in",
                      time: now,
                      group: "Today",
                      done: true,
                    },
                    ...p.activities,
                  ],
                }
              : p
          ),
        }));

        setTimeout(() => set({ avatarState: "idle" }), 1800);
      },

      reactToMessage: (messageId, emoji) => {
        const { activePersonaId } = get();
        set((s) => ({
          avatarState: "happy",
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  messages: p.messages.map((m) => {
                    if (m.id !== messageId) return m;
                    const existing = m.reactions ?? [];
                    const has = existing.includes(emoji);
                    return {
                      ...m,
                      reactions: has
                        ? existing.filter((e) => e !== emoji)
                        : [...existing, emoji],
                    };
                  }),
                }
              : p
          ),
        }));
        setTimeout(() => set({ avatarState: "idle" }), 2500);
      },

      confirmSavePendingMemory: () => {
        const { pendingMemoryPrompt } = get();
        if (!pendingMemoryPrompt) return;
        get().addMemory(pendingMemoryPrompt, "event");
        set({ pendingMemoryPrompt: null, avatarState: "happy" });
        get().addToast("Saved moment to Memory Vault");
        setTimeout(() => set({ avatarState: "idle" }), 1500);
      },

      dismissPendingMemory: () => set({ pendingMemoryPrompt: null }),

      addMemory: (content, category) => {
        const { activePersonaId } = get();
        const nowTime = new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        });
        const item = memoryService.createMemory(
          content,
          category,
          `Chat • ${nowTime}`
        );
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  memories: [item, ...p.memories],
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      title: "Saved new memory",
                      subtitle: item.content,
                      time: nowTime,
                      group: "Today",
                      done: true,
                    },
                    ...p.activities,
                  ],
                }
              : p
          ),
        }));
      },

      updateMemory: (memoryId, content) => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  memories: p.memories.map((m) =>
                    m.id === memoryId ? { ...m, content } : m
                  ),
                }
              : p
          ),
        }));
        get().addToast("Memory updated");
      },

      togglePinMemory: (memoryId) => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  memories: p.memories.map((m) =>
                    m.id === memoryId ? { ...m, pinned: !m.pinned } : m
                  ),
                }
              : p
          ),
        }));
      },

      deleteMemory: (memoryId) => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  memories: p.memories.filter((m) => m.id !== memoryId),
                }
              : p
          ),
        }));
        get().addToast("Memory removed");
      },

      toggleProactive: () => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? { ...p, proactiveEnabled: !p.proactiveEnabled }
              : p
          ),
        }));
      },

      deleteClonedVoice: () => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  voiceCloned: false,
                  voiceLabel: "Studio Voice (Default)",
                  consentVerifiedAt: undefined,
                }
              : p
          ),
        }));
        get().addToast("Cloned voice removed from archive");
      },

      addFile: (file) => {
        const { activePersonaId } = get();
        const nowTime = new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        });
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId
              ? {
                  ...p,
                  files: [file, ...p.files],
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      title: `Indexed ${file.name}`,
                      subtitle: `${file.size} • Added to context`,
                      time: nowTime,
                      group: "Today",
                      done: true,
                    },
                    ...p.activities,
                  ],
                }
              : p
          ),
        }));
        get().addToast(`Added ${file.name}`);
      },

      addSkill: (skill) => {
        const { activePersonaId } = get();
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === activePersonaId && !p.skills.includes(skill)
              ? { ...p, skills: [...p.skills, skill] }
              : p
          ),
        }));
      },

      createPersona: (persona) => {
        set((s) => ({
          personas: [persona, ...s.personas],
          activePersonaId: persona.id,
          mobileScreen: "chat",
          studioOpen: false,
          avatarState: persona.relationship === "memorial" ? "idle" : "happy",
        }));
        get().addToast(`Created ${persona.name}`);
        setTimeout(() => set({ avatarState: "idle" }), 1800);
      },

      updateUserSettings: (updater) =>
        set((s) => ({ userSettings: updater(s.userSettings) })),

      setThemeAccentColor: (color) =>
        set((s) => {
          const gradientMap: Record<string, string> = {
            "#E8A0B4": "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
            "#A78BFA": "linear-gradient(135deg, #5F439E 0%, #48317C 100%)",
            "#5EEAD4": "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
            "#FBBF24": "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
            "#93C5FD": "linear-gradient(135deg, #2D5482 0%, #203D61 100%)",
            "#FCA5A5": "linear-gradient(135deg, #8E3A3A 0%, #6B2A2A 100%)",
          };
          return {
            userSettings: {
              ...s.userSettings,
              appearance: { ...s.userSettings.appearance, accentColor: color },
            },
            personas: s.personas.map((p) =>
              p.id === s.activePersonaId
                ? {
                    ...p,
                    accentColor: color,
                    bubbleGradient:
                      gradientMap[color] ??
                      "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
                  }
                : p
            ),
          };
        }),

      clearAllMemories: () =>
        set((s) => ({
          personas: s.personas.map((p) => ({ ...p, memories: [] })),
        })),

      deleteVoiceForPersona: (personaId) =>
        set((s) => ({
          personas: s.personas.map((p) =>
            p.id === personaId
              ? {
                  ...p,
                  voiceCloned: false,
                  voiceLabel: "Studio Voice (Default)",
                  consentVerifiedAt: undefined,
                }
              : p
          ),
        })),

      resetDemoData: () => {
        set({
          personas: SEED_PERSONAS,
          activePersonaId: SEED_PERSONAS[0].id,
          avatarState: "idle",
          pendingMemoryPrompt: null,
          activePlayingVoiceId: null,
          userSettings: INITIAL_USER_SETTINGS,
        });
      },
    }),
    {
      name: "echo-persona-v4",
      partialize: (state) => ({
        personas: state.personas,
        activePersonaId: state.activePersonaId,
        userSettings: state.userSettings,
      }),
    }
  )
);
