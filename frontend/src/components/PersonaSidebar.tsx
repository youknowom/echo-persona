"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  Sparkles,
  PanelLeftClose,
  Heart,
  Users,
  Lightbulb,
  BookOpen,
  X,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { RelationshipType } from "@/types/persona";
import { cn } from "@/lib/utils";

const TYPE_BADGE: Record<
  RelationshipType,
  { label: string; icon: typeof Heart }
> = {
  partner: { label: "Partner", icon: Heart },
  friend: { label: "Friend", icon: Users },
  mentor: { label: "Mentor", icon: Lightbulb },
  memorial: { label: "Memorial", icon: BookOpen },
};

export function PersonaSidebar() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const personaPanelOpen = useEchoStore((s) => s.personaPanelOpen);
  const searchQuery = useEchoStore((s) => s.searchQuery);
  const searchFocused = useEchoStore((s) => s.searchFocused);
  const avatarState = useEchoStore((s) => s.avatarState);

  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setPersonaPanelOpen = useEchoStore((s) => s.setPersonaPanelOpen);
  const setSearchQuery = useEchoStore((s) => s.setSearchQuery);
  const setSearchFocused = useEchoStore((s) => s.setSearchFocused);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const triggerProactiveFollowUp = useEchoStore(
    (s) => s.triggerProactiveFollowUp
  );

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchFocused && personaPanelOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
        setSearchFocused(false);
      }, 150);
    }
  }, [searchFocused, personaPanelOpen, setSearchFocused]);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];

  const filtered = personas.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.messages.some((m) =>
        m.text.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const panelContent = (
    <div className="flex h-full w-[284px] flex-col bg-[#181818] text-[#F5F2EF]">
      {/* App Name + Tagline */}
      <div className="flex items-start justify-between border-b border-white/[0.07] px-4 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#F5F2EF]">
            Echo Persona
          </h2>
          <p className="text-[11px] text-[#A8A29E]">
            Living voices &amp; private memory
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPersonaPanelOpen(false)}
          aria-label="Collapse persona panel"
          className="rounded-lg p-1.5 text-[#A8A29E] transition hover:bg-white/[0.06] hover:text-[#F5F2EF] focus-visible:outline-2 focus-visible:outline-white"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Search */}
      <div className="px-3.5 pt-3 pb-2">
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#141414] px-3 py-2 focus-within:border-white/20">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#A8A29E]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search personas or messages..."
            aria-label="Search personas or messages"
            className="w-full bg-transparent text-xs text-[#F5F2EF] placeholder:text-[#A8A29E]/70 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="rounded p-0.5 text-[#A8A29E] hover:text-[#F5F2EF]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Persona List */}
      <div className="flex-1 space-y-1 overflow-y-auto px-2.5 py-1.5">
        {filtered.map((persona) => {
          const isActive = persona.id === activePersonaId;
          const badge = TYPE_BADGE[persona.relationship];
          const BadgeIcon = badge.icon;
          const lastMsg = persona.messages[persona.messages.length - 1];

          return (
            <button
              key={persona.id}
              type="button"
              onClick={() => setActivePersona(persona.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-white",
                isActive
                  ? "bg-[#222225] ring-1 ring-white/[0.08]"
                  : "hover:bg-white/[0.04]"
              )}
            >
              <PersonaAvatar
                persona={persona}
                state={isActive ? avatarState : "idle"}
                size="sm"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[13.5px] font-semibold text-[#F5F2EF]">
                    {persona.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-[#A8A29E]">
                    {lastMsg?.timestamp ?? ""}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: `${persona.accentColor}20`,
                      color: persona.accentColor,
                    }}
                  >
                    <BadgeIcon className="h-2.5 w-2.5" />
                    {badge.label}
                  </span>
                  {persona.unreadCount > 0 && !isActive && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: persona.accentColor }}
                      aria-label="Unread message"
                    />
                  )}
                </div>

                {lastMsg && (
                  <p className="mt-1 line-clamp-1 text-xs text-[#A8A29E]">
                    {lastMsg.sender === "user" ? "You: " : ""}
                    {lastMsg.voiceNote ? "Voice note" : lastMsg.text}
                  </p>
                )}
              </div>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-[#A8A29E]">
            No personas match &ldquo;{searchQuery}&rdquo;
          </p>
        )}
      </div>

      {/* Follow-ups Card + Create Persona Button */}
      <div className="space-y-2.5 border-t border-white/[0.07] p-3.5">
        <div className="rounded-2xl border border-white/[0.07] bg-[#161616] p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F2EF]">
              <Sparkles
                className="h-3.5 w-3.5"
                style={{ color: activePersona.accentColor }}
              />
              Proactive Follow-ups
            </span>
            <button
              type="button"
              onClick={triggerProactiveFollowUp}
              className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#F5F2EF] transition hover:bg-white/[0.15]"
            >
              Trigger
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#A8A29E]">
            <span>{activePersona.name}</span>{" "}
            <span>checks in using pinned memories &amp; past chats.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white transition hover:opacity-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-white"
          style={{ backgroundColor: activePersona.accentColor }}
        >
          <Plus className="h-4 w-4" />
          Create persona
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible slider (>=760px) */}
      <AnimatePresence initial={false}>
        {personaPanelOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 284, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="hidden h-full shrink-0 overflow-hidden border-r border-white/[0.07] md:block"
          >
            {panelContent}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile slide-over sheet (<760px) */}
      <AnimatePresence>
        {personaPanelOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPersonaPanelOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -284 }}
              animate={{ x: 0 }}
              exit={{ x: -284 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative z-10 h-full border-r border-white/[0.07] shadow-2xl"
            >
              {panelContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
