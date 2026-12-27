"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircle,
  Search,
  Brain,
  Bell,
  Users,
  FolderOpen,
  Plus,
  Sparkles,
  Keyboard,
  Download,
  Bug,
  Settings,
  Menu,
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
  const setSettingsOpen = useEchoStore((s) => s.setSettingsOpen);
  const setShortcutsOpen = useEchoStore((s) => s.setShortcutsOpen);
  const setSearchFocused = useEchoStore((s) => s.setSearchFocused);
  const addToast = useEchoStore((s) => s.addToast);

  const [menuOpen, setMenuOpen] = useState(false);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const hasUnreadFollowUp = personas.some((p) => p.unreadCount > 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
        setShortcutsOpen(false);
        setMenuOpen(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setShortcutsOpen(true);
        setSettingsOpen(false);
        setMenuOpen(false);
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSettingsOpen, setShortcutsOpen]);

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
      className="relative hidden h-full w-14 shrink-0 flex-col items-center justify-between border-r border-white/[0.08] bg-[#101012] py-3 md:flex"
    >
      {/* Top Logo & Nav */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleSelect("chat")}
          aria-label="Echo Persona Home"
          className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E1E22] ring-1 ring-white/[0.08] transition hover:ring-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
                  : "text-[#A8A29E] hover:bg-white/[0.06] hover:text-[#F5F5F7]"
              )}
              style={
                isActive
                  ? {
                      backgroundColor: `${activePersona.accentColor}26`,
                      color: activePersona.accentColor,
                    }
                  : undefined
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {item.id === "followups" && hasUnreadFollowUp && (
                <span
                  className="absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-[#101012]"
                  style={{ backgroundColor: activePersona.accentColor }}
                />
              )}
            </button>
          );
        })}

        <div className="my-1 h-px w-6 bg-white/[0.08]" />

        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          aria-label="Create new persona"
          title="New Persona"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#17171A] text-[#F5F5F7] transition hover:bg-[#26262C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Circular Hamburger Menu Trigger + 320px Floating Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Menu and settings"
          title="Menu & Settings"
          className={cn(
            "mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#F5F5F7] ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            menuOpen
              ? "bg-[#26262C] ring-white/25"
              : "bg-[#1E1E22] ring-white/[0.08] hover:bg-[#26262C]"
          )}
        >
          <Menu className="h-4 w-4" />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <motion.div
                key="user-popover-menu"
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="fixed bottom-3 left-16 z-50 w-[320px] overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#242428] p-2 text-[#F5F5F7] shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShortcutsOpen(true);
                  }}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3.5 text-left text-base font-medium transition hover:bg-white/[0.07]"
                >
                  <span className="flex items-center gap-3">
                    <Keyboard className="h-6 w-6 stroke-[1.7] text-[#F5F5F7]/75" />
                    Keyboard shortcuts
                  </span>
                  <span className="text-sm text-[#F5F5F7]/45">Ctrl+/</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    addToast("Desktop & mobile apps coming soon");
                  }}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-base font-medium transition hover:bg-white/[0.07]"
                >
                  <Download className="h-6 w-6 stroke-[1.7] text-[#F5F5F7]/75" />
                  Download apps
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    addToast("Issue report feedback noted—thank you!");
                  }}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-base font-medium transition hover:bg-white/[0.07]"
                >
                  <Bug className="h-6 w-6 stroke-[1.7] text-[#F5F5F7]/75" />
                  Report an issue
                </button>

                <div className="my-1.5 h-px bg-white/[0.08]" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl px-3.5 text-left text-base font-medium transition hover:bg-white/[0.07]"
                >
                  <span className="flex items-center gap-3">
                    <Settings className="h-6 w-6 stroke-[1.7] text-[#F5F5F7]/75" />
                    Settings
                  </span>
                  <span className="text-sm text-[#F5F5F7]/45">Ctrl+,</span>
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
}
