"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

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
  const personasLoading = useEchoStore((s) => s.personasLoading);
  const personasError = useEchoStore((s) => s.personasError);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const personaPanelOpen = useEchoStore((s) => s.personaPanelOpen);
  const searchQuery = useEchoStore((s) => s.searchQuery);
  const searchFocused = useEchoStore((s) => s.searchFocused);
  const avatarState = useEchoStore((s) => s.avatarState);

  const loadPersonas = useEchoStore((s) => s.loadPersonas);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setPersonaPanelOpen = useEchoStore((s) => s.setPersonaPanelOpen);
  const setSearchQuery = useEchoStore((s) => s.setSearchQuery);
  const setSearchFocused = useEchoStore((s) => s.setSearchFocused);
  const setRailSection = useEchoStore((s) => s.setRailSection);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchFocused && personaPanelOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
        setSearchFocused(false);
      }, 150);
    }
  }, [searchFocused, personaPanelOpen, setSearchFocused]);

  const filtered = personas.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.messages.some((m) =>
        m.text.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const panelContent = (
    <div className="flex h-full w-[280px] flex-col bg-[#141418]/72 text-[#F5F5F7] backdrop-blur-2xl backdrop-saturate-[180%]">
      {/* Header (15px semibold, 54px height) */}
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-white/[0.08] px-3.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#F5F5F7]">
            Echo Persona
          </h2>
          <p className="text-[11px] text-[#F5F5F7]/48">
            Living voices &amp; private memory
          </p>
        </div>
        <Button
          variant="secondary"
          size="icon-circle"
          onClick={() => {
            setPersonaPanelOpen(false);
            setRailSection("chat");
          }}
          aria-label="Collapse persona panel"
          className="bg-[#242428] text-[#F5F5F7]/70 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
        >
          <PanelLeftClose className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Search (34px tall, 8px radius, 13px placeholder) */}
      <div className="px-3 pt-2.5 pb-1.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#F5F5F7]/45" />
          <Input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search personas or messages…"
            aria-label="Search personas or messages"
            className="h-[34px] rounded-lg pl-8 pr-7 text-[13px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2 rounded p-0.5 text-[#F5F5F7]/50 hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Persona List (60px cards, 40px avatar) */}
      <div className="flex-1 space-y-0.5 overflow-y-auto px-2 py-1">
        {personasLoading && personas.length === 0 && (
          <div className="space-y-1.5 p-1">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex h-[60px] items-center gap-2.5 rounded-xl bg-white/[0.03] px-2.5"
              >
                <div className="h-10 w-10 animate-pulse rounded-full bg-white/[0.08]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-24 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-2.5 w-36 animate-pulse rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {personasError && (
          <div className="m-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-[12px] text-red-200">
            <p>{personasError}</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadPersonas()}
              className="mt-2 h-7 text-[11.5px]"
            >
              Retry
            </Button>
          </div>
        )}

        {!personasLoading && !personasError && personas.length === 0 && (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <p className="text-[13px] font-medium text-[#F5F5F7]">
              No personas yet
            </p>
            <p className="mt-1 text-[11.5px] text-[#F5F5F7]/50">
              Create your first private companion to start chatting.
            </p>
            <Button
              size="sm"
              onClick={() => setStudioOpen(true)}
              className="mt-3 text-white"
              style={{
                background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
              }}
            >
              Create your first persona
            </Button>
          </div>
        )}

        {filtered.map((persona) => {
          const isActive = persona.id === activePersonaId;
          const badge = TYPE_BADGE[persona.relationship];
          const BadgeIcon = badge.icon;
          const lastMsg = persona.messages[persona.messages.length - 1];

          return (
            <button
              key={persona.id}
              type="button"
              onClick={() => {
                setActivePersona(persona.id);
                setRailSection("chat");
              }}
              className={cn(
                "flex min-h-[60px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-white cursor-pointer",
                isActive
                  ? "bg-white/[0.08] ring-1 ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                  : "hover:bg-white/[0.04]"
              )}
            >
              <PersonaAvatar
                persona={persona}
                state={isActive ? avatarState : "idle"}
                size="list"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13.5px] font-semibold text-[#F5F5F7]">
                    {persona.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#F5F5F7]/45">
                    {lastMsg?.timestamp ?? ""}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-1.5">
                  <Badge
                    className="border-0 px-1.5 py-0 text-[10.5px]"
                    style={{
                      backgroundColor: `${persona.accentColor}20`,
                      color: persona.accentColor,
                    }}
                  >
                    <BadgeIcon className="h-2.5 w-2.5" />
                    {badge.label}
                  </Badge>
                  {persona.unreadCount > 0 && !isActive && (
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: persona.accentColor }}
                      aria-label="Unread message"
                    />
                  )}
                </div>

                {lastMsg && (
                  <p className="mt-0.5 line-clamp-1 text-[12px] text-[#F5F5F7]/55">
                    {lastMsg.sender === "user" ? "You: " : ""}
                    {lastMsg.voiceNote ? "Voice note" : lastMsg.text}
                  </p>
                )}
              </div>
            </button>
          );
        })}

        {!personasLoading && personas.length > 0 && filtered.length === 0 && (
          <p className="px-3 py-8 text-center text-[12.5px] text-[#F5F5F7]/50">
            No personas match &ldquo;{searchQuery}&rdquo;
          </p>
        )}
      </div>
    </div>
  );

  return (
    <AnimatePresence initial={false}>
      {personaPanelOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 280, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
          className="hidden h-full shrink-0 overflow-hidden border-r border-white/[0.08] min-[1100px]:block"
        >
          {panelContent}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
