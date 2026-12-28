"use client";

import {
  Search,
  MessageCircle,
  Brain,
  Phone,
  User,
  Pin,
  Trash2,
  X,
  PhoneOutgoing,
  Sparkles,
  Settings,
} from "lucide-react";
import { useEchoStore, MobileScreen } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { RelationshipType } from "@/types/persona";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const FILTERS: { id: "all" | RelationshipType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "partner", label: "Partner" },
  { id: "friend", label: "Friend" },
  { id: "mentor", label: "Mentor" },
  { id: "memorial", label: "Memorial" },
];

export function MobileBottomNav() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const mobileScreen = useEchoStore((s) => s.mobileScreen);
  const setMobileScreen = useEchoStore((s) => s.setMobileScreen);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const accentColor = activePersona?.accentColor ?? "#E8A0B4";

  const items: {
    id: MobileScreen;
    label: string;
    icon: typeof MessageCircle;
  }[] = [
    { id: "list", label: "Chats", icon: MessageCircle },
    { id: "calls", label: "Calls", icon: Phone },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="glass-pill fixed inset-x-3 bottom-[max(0.65rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-around rounded-[28px] px-2 py-1.5 md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = mobileScreen === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setMobileScreen(item.id)}
            aria-label={item.label}
            className={cn(
              "flex min-h-[46px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-3 py-1 transition",
              isActive
                ? "text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                : "text-[#F5F5F7]/65 active:bg-white/[0.06]"
            )}
            style={
              isActive
                ? {
                    backgroundColor: `${accentColor}2E`,
                    color: accentColor,
                  }
                : undefined
            }
          >
            <Icon className="h-5 w-5" />
            <span className="text-xs font-medium">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function MobileChatList() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const searchQuery = useEchoStore((s) => s.searchQuery);
  const mobileFilter = useEchoStore((s) => s.mobileFilter);

  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setMobileScreen = useEchoStore((s) => s.setMobileScreen);
  const setSearchQuery = useEchoStore((s) => s.setSearchQuery);
  const setMobileFilter = useEchoStore((s) => s.setMobileFilter);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const activeBubbleGradient =
    activePersona?.bubbleGradient ??
    "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)";

  const filtered = personas.filter((p) => {
    const matchesFilter =
      mobileFilter === "all" || p.relationship === mobileFilter;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.tagline.toLowerCase().includes(q) ||
      p.messages.some((m) => m.text.toLowerCase().includes(q));
    return matchesFilter && matchesQuery;
  });

  return (
    <div
      className="flex h-full w-full flex-col bg-transparent pb-24 text-[#F5F5F7]"
    >
      {/* Title Row */}
      <header className="flex items-center justify-between px-4 pt-3.5 pb-1.5">
        <div>
          <h1 className="text-[18px] font-bold tracking-[-0.02em]">Echo Persona</h1>
          <p className="text-[12px] text-[#F5F5F7]/58">Living voices &amp; memory</p>
        </div>
      </header>

      {/* Search Pill */}
      <div className="px-4 py-1.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#A8A29E]" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search personas or chats…"
            aria-label="Search personas or chats"
            className="glass-surface h-[38px] rounded-full pl-9 pr-9 text-[13.5px] text-[#F5F2EF] placeholder:text-[#A8A29E]/70"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-[#A8A29E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto px-4 py-2">
        {FILTERS.map((f) => {
          const active = mobileFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setMobileFilter(f.id)}
              className={cn(
                "min-h-[36px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                active
                  ? "text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  : "glass-card text-[#A8A29E]"
              )}
              style={
                active
                  ? { background: activeBubbleGradient }
                  : undefined
              }
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* WhatsApp-Style Chat Rows */}
      <div className="flex-1 overflow-y-auto px-2 pt-1">
        {filtered.map((persona) => {
          const lastMsg = persona.messages[persona.messages.length - 1];
          return (
            <button
              key={persona.id}
              type="button"
              onClick={() => {
                setActivePersona(persona.id);
                setMobileScreen("chat");
              }}
              className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition active:bg-white/[0.06]"
            >
              <PersonaAvatar persona={persona} state="idle" size="list" />

              <div className="min-w-0 flex-1 border-b border-white/[0.05] pb-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14.5px] font-semibold text-[#F5F2EF]">
                    {persona.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#A8A29E]">
                    {lastMsg?.timestamp ?? ""}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className="line-clamp-1 text-[13px] text-[#A8A29E]">
                    {lastMsg
                      ? `${lastMsg.sender === "user" ? "You: " : ""}${
                          lastMsg.voiceNote ? "Voice note" : lastMsg.text
                        }`
                      : persona.tagline}
                  </p>
                  {persona.unreadCount > 0 && (
                    <Badge
                      className="h-5 min-w-[20px] shrink-0 justify-center border-0 px-1.5 text-xs font-semibold text-white"
                      style={{ background: persona.bubbleGradient }}
                    >
                      {persona.unreadCount}
                    </Badge>
                  )}
                </div>
              </div>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <Search className="h-8 w-8 text-[#A8A29E]" />
            <p className="mt-3 text-sm font-medium text-[#F5F2EF]">
              No matching personas
            </p>
            <p className="mt-1 text-xs text-[#A8A29E]">
              Try another filter or create a new persona.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setMobileFilter("all");
              }}
              className="mt-4 min-h-[44px] rounded-full border border-white/[0.1] bg-[#181818] px-5 text-xs font-medium text-[#F5F2EF]"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function MobileMemoriesView() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setMobileScreen = useEchoStore((s) => s.setMobileScreen);
  const togglePinMemory = useEchoStore((s) => s.togglePinMemory);
  const deleteMemory = useEchoStore((s) => s.deleteMemory);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];

  if (!activePersona) {
    return (
      <div className="flex h-full w-full flex-col bg-transparent pb-24 text-[#F5F2EF]">
        <header className="glass-chrome px-4 py-4">
          <h1 className="text-xl font-bold">Memory Vault</h1>
          <p className="text-xs text-[#A8A29E]">No personas yet</p>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <Brain className="h-8 w-8 text-[#A8A29E]" />
          <p className="mt-3 text-sm font-medium">Create your first persona</p>
          <p className="mt-1 text-xs text-[#A8A29E]">
            Saved moments from your conversations will appear here.
          </p>
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="mt-4 min-h-[44px] rounded-full px-5 text-xs font-semibold text-white"
            style={{
              background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
            }}
          >
            Create persona
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col bg-transparent pb-24 text-[#F5F2EF]">
      <header className="glass-chrome px-4 py-4">
        <h1 className="text-xl font-bold">Memory Vault</h1>
        <p className="text-xs text-[#A8A29E]">
          {activePersona.name}&rsquo;s stored moments ({activePersona.memories.length})
        </p>
      </header>

      {/* Persona Pill Switcher */}
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {personas.map((p) => {
          const active = p.id === activePersona.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePersona(p.id)}
              className={cn(
                "min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-medium transition",
                active
                  ? "text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  : "glass-card text-[#A8A29E]"
              )}
              style={active ? { backgroundColor: p.accentColor } : undefined}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-6">
        {activePersona.memories.map((mem) => (
          <div
            key={mem.id}
            className="rounded-2xl border border-white/[0.07] bg-[#181818] p-3.5"
          >
            <p className="text-sm leading-relaxed text-[#F5F2EF]">
              {mem.content}
            </p>
            <div className="mt-2.5 flex items-center justify-between text-xs text-[#A8A29E]">
              <span>{mem.source}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePinMemory(mem.id)}
                  aria-label="Pin memory"
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={
                    mem.pinned ? { color: activePersona.accentColor } : undefined
                  }
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteMemory(mem.id)}
                  aria-label="Delete memory"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#A8A29E]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {activePersona.memories.length === 0 && (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <Brain className="h-8 w-8 text-[#A8A29E]" />
            <p className="mt-3 text-sm font-medium">No memories saved yet</p>
            <p className="mt-1 text-xs text-[#A8A29E]">
              Chat with {activePersona.name} to save moments here.
            </p>
            <button
              type="button"
              onClick={() => setMobileScreen("chat")}
              className="mt-4 min-h-[44px] rounded-full px-5 text-xs font-semibold text-white"
              style={{ backgroundColor: activePersona.accentColor }}
            >
              Open chat
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function MobileCallsView() {
  const personas = useEchoStore((s) => s.personas);
  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setCallStatus = useEchoStore((s) => s.setCallStatus);

  return (
    <div className="flex h-full w-full flex-col bg-transparent pb-24 text-[#F5F2EF]">
      <header className="glass-chrome px-4 py-4">
        <h1 className="text-xl font-bold">Voice Calls</h1>
        <p className="text-xs text-[#A8A29E]">Tap any persona to call</p>
      </header>

      <div className="flex-1 overflow-y-auto px-2 pt-2">
        {personas.map((persona) => (
          <div
            key={persona.id}
            className="flex min-h-[76px] items-center justify-between gap-3 rounded-2xl px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <PersonaAvatar persona={persona} state="idle" size="list" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">
                  {persona.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-[#A8A29E]">
                  <PhoneOutgoing className="h-3.5 w-3.5 text-[#22C55E]" />
                  <span>{persona.voiceLabel}</span>
                </p>
              </div>
            </div>

            <Button
              size="icon-circle"
              onClick={() => {
                setActivePersona(persona.id);
                setCallStatus("active");
              }}
              aria-label={`Call ${persona.name}`}
              className="h-11 w-11 shrink-0 text-white"
              style={{ backgroundColor: persona.accentColor }}
            >
              <Phone className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MobileProfileView() {
  const personas = useEchoStore((s) => s.personas);
  const authUser = useEchoStore((s) => s.authUser);
  const userSettings = useEchoStore((s) => s.userSettings);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const setSettingsOpen = useEchoStore((s) => s.setSettingsOpen);

  const displayName = userSettings?.profile.name ?? authUser?.name ?? "User";
  const totalMemories = personas.reduce((acc, p) => acc + p.memories.length, 0);
  const totalMinutes = personas.reduce(
    (acc, p) => acc + p.voiceMinutesUsed,
    0
  );

  return (
    <div className="flex h-full w-full flex-col bg-transparent pb-24 text-[#F5F2EF]">
      <header className="glass-chrome px-4 py-4">
        <h1 className="text-xl font-bold">Your Archive</h1>
        <p className="text-xs text-[#A8A29E]">Private &amp; local-first</p>
      </header>

      <div className="space-y-4 p-4">
        <div className="glass-card flex items-center gap-4 rounded-2xl p-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#242428] text-base font-semibold">
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-base font-semibold">{displayName}</p>
            <p className="text-xs text-[#A8A29E]">
              {personas.length} personas • {totalMemories} memories •{" "}
              {totalMinutes}m voice used
            </p>
          </div>
        </div>

        <Button
          size="lg"
          onClick={() => setStudioOpen(true)}
          className="w-full rounded-2xl text-[15px] text-white"
          style={{
            background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
          }}
        >
          <Sparkles className="h-4 w-4" />
          Create New Persona
        </Button>

        <Button
          variant="outline"
          size="lg"
          onClick={() => setSettingsOpen(true)}
          className="w-full rounded-2xl bg-[#181818] text-sm font-medium text-[#F5F5F7]"
        >
          <Settings className="h-4 w-4" />
          Settings
        </Button>
      </div>
    </div>
  );
}
