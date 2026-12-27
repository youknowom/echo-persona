"use client";

import {
  MessageCircle,
  Search,
  Brain,
  Bell,
  Users,
  FolderOpen,
  Plus,
  Sparkles,
} from "lucide-react";
import { useEchoStore, RailSection } from "@/store/useEchoStore";
import { cn } from "@/lib/utils";

const RAIL_ITEMS: {
  id: RailSection;
  icon: typeof MessageCircle;
  label: string;
}[] = [
  { id: "chat", icon: MessageCircle, label: "Chats" },
  { id: "search", icon: Search, label: "Search" },
  { id: "memories", icon: Brain, label: "Memories" },
  { id: "followups", icon: Bell, label: "Follow-ups" },
  { id: "personas", icon: Users, label: "Personas" },
  { id: "files", icon: FolderOpen, label: "Files" },
];

export function LeftIconRail() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const railSection = useEchoStore((s) => s.railSection);
  const setRailSection = useEchoStore((s) => s.setRailSection);
  const setPersonaPanelOpen = useEchoStore((s) => s.setPersonaPanelOpen);
  const setInspectorOpen = useEchoStore((s) => s.setInspectorOpen);
  const setInspectorTab = useEchoStore((s) => s.setInspectorTab);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const setSearchFocused = useEchoStore((s) => s.setSearchFocused);
  const addToast = useEchoStore((s) => s.addToast);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const hasUnreadFollowUp = personas.some((p) => p.unreadCount > 0);

  const handleSelect = (id: RailSection) => {
    setRailSection(id);
    if (id === "search") {
      setPersonaPanelOpen(true);
      setSearchFocused(true);
      return;
    }
    if (id === "chat" || id === "personas" || id === "followups") {
      setPersonaPanelOpen(true);
    }
    if (id === "memories") {
      setInspectorTab("memory");
      setInspectorOpen(true);
    }
    if (id === "files") {
      setInspectorTab("files");
      setInspectorOpen(true);
    }
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="flex h-full w-14 shrink-0 flex-col items-center justify-between overflow-y-auto border-r border-white/[0.07] bg-[#141414] py-3"
    >
      {/* Top Logo & Nav */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleSelect("chat")}
          aria-label="Echo Persona Home"
          className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-[#1C1C1F] ring-1 ring-white/[0.08] transition hover:ring-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          style={{ color: activePersona.accentColor }}
        >
          <Sparkles className="h-4 w-4" />
        </button>

        {RAIL_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = railSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-label={item.label}
              title={item.label}
              className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                isActive
                  ? "text-white shadow-sm"
                  : "text-[#A8A29E] hover:bg-white/[0.06] hover:text-[#F5F2EF]"
              )}
              style={
                isActive
                  ? { backgroundColor: `${activePersona.accentColor}26`, color: activePersona.accentColor }
                  : undefined
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {item.id === "followups" && hasUnreadFollowUp && (
                <span
                  className="absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-[#141414]"
                  style={{ backgroundColor: activePersona.accentColor }}
                />
              )}
            </button>
          );
        })}

        <div className="my-1 h-px w-6 bg-white/[0.07]" />

        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          aria-label="Create new persona"
          title="New Persona"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.07] bg-[#181818] text-[#F5F2EF] transition hover:bg-[#222224] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom User Avatar */}
      <button
        type="button"
        onClick={() => addToast("Signed in as Om (Private Archive)")}
        aria-label="User profile"
        title="Your Private Archive"
        className="mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#222224] text-xs font-semibold text-[#F5F2EF] ring-1 ring-white/[0.1] transition hover:ring-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        OM
      </button>
    </nav>
  );
}
