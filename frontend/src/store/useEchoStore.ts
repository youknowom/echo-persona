"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AvatarState,
  ChatMessage,
  KnowledgeFile,
  MemoryItem,
  Persona,
} from "@/types/persona";
import { SEED_PERSONAS } from "@/data/seedPersonas";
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
  personaPanelOpen: boolean;
  inspectorOpen: boolean;
  studioOpen: boolean;
  callStatus: "none" | "active" | "minimized";
  searchQuery: string;
  searchFocused: boolean;
  isTyping: boolean;
  streamingMessageId: string | null;
  pendingMemoryPrompt: string | null;
  toasts: ToastItem[];

  // Actions
  setActivePersona: (id: string) => void;
  setAvatarState: (state: AvatarState) => void;
  setRailSection: (section: RailSection) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  togglePersonaPanel: () => void;
  setPersonaPanelOpen: (open: boolean) => void;
  toggleInspector: () => void;
  setInspectorOpen: (open: boolean) => void;
  setStudioOpen: (open: boolean) => void;
  setCallStatus: (status: "none" | "active" | "minimized") => void;
  setSearchQuery: (q: string) => void;
  setSearchFocused: (focused: boolean) => void;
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
}

export const useEchoStore = create<EchoStoreState>()(
  persist(
    (set, get) => ({
      personas: SEED_PERSONAS,
      activePersonaId: SEED_PERSONAS[0].id,
      avatarState: "idle",
      railSection: "chat",
      inspectorTab: "activity",
      personaPanelOpen: true,
      inspectorOpen: true,
      studioOpen: false,
      callStatus: "none",
      searchQuery: "",
      searchFocused: false,
      isTyping: false,
      streamingMessageId: null,
      pendingMemoryPrompt: null,
      toasts: [],

      setActivePersona: (id) =>
        set((s) => ({
          activePersonaId: id,
          avatarState: "idle",
          pendingMemoryPrompt: null,
          personas: s.personas.map((p) =>
            p.id === id ? { ...p, unreadCount: 0 } : p
          ),
        })),

      setAvatarState: (avatarState) => set({ avatarState }),

      setRailSection: (railSection) => set({ railSection }),

      setInspectorTab: (inspectorTab) => set({ inspectorTab }),

      togglePersonaPanel: () =>
        set((s) => ({ personaPanelOpen: !s.personaPanelOpen })),

      setPersonaPanelOpen: (personaPanelOpen) => set({ personaPanelOpen }),

      toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),

      setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),

      setStudioOpen: (studioOpen) => set({ studioOpen }),

      setCallStatus: (callStatus) => set({ callStatus }),

      setSearchQuery: (searchQuery) => set({ searchQuery }),

      setSearchFocused: (searchFocused) => set({ searchFocused }),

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

        const now = new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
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
          const replyTime = new Date().toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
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
        const now = new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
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
        setTimeout(() => set({ avatarState: "idle" }), 1600);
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
          studioOpen: false,
          avatarState: persona.relationship === "memorial" ? "idle" : "happy",
        }));
        get().addToast(`Created ${persona.name}`);
        setTimeout(() => set({ avatarState: "idle" }), 1800);
      },
    }),
    {
      name: "echo-persona-v2",
      partialize: (state) => ({
        personas: state.personas,
        activePersonaId: state.activePersonaId,
      }),
    }
  )
);
