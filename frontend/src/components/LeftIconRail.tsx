"use client";

import { useState, useEffect } from "react";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const RAIL_ITEMS: {
  id: RailSection;
  icon: typeof MessageCircle;
  label: string;
}[] = [
  { id: "chat", icon: MessageCircle, label: "Chats" },
  { id: "search", icon: Search, label: "Search" },
  { id: "memories", icon: Brain, label: "All Memories" },
  { id: "followups", icon: Bell, label: "Follow-ups" },
  { id: "personas", icon: Users, label: "Personas" },
  { id: "files", icon: FolderOpen, label: "Files & Skills" },
];

export function LeftIconRail() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const railSection = useEchoStore((s) => s.railSection);
  const userSettings = useEchoStore((s) => s.userSettings);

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
        setSettingsOpen(true, "general");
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
      setInspectorOpen(false);
      return;
    }
    if (id === "memories") {
      setSettingsOpen(true, "memory");
      return;
    }
    if (id === "files") {
      setInspectorTab("files");
      setInspectorOpen(true);
    }
  };

  return (
    <TooltipProvider delayDuration={250}>
      <nav
        aria-label="Primary navigation"
        className="relative hidden h-full w-[52px] shrink-0 flex-col items-center justify-between border-r border-white/[0.08] bg-[#101012] py-2.5 md:flex"
      >
        {/* Top Logo & Rail Buttons (36px, 18px icons, radius 10px) */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => handleSelect("chat")}
            aria-label="Echo Persona Home"
            className="mb-1 flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1E1E22] ring-1 ring-white/[0.08] transition hover:bg-[#26262C] focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            style={{ color: activePersona.accentColor }}
          >
            <Sparkles className="h-[18px] w-[18px]" />
          </button>

          {RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = railSection === item.id;
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-label={item.label}
                    className={cn(
                      "relative flex h-9 w-9 items-center justify-center rounded-[10px] transition focus-visible:outline-2 focus-visible:outline-white cursor-pointer",
                      isActive
                        ? "text-white"
                        : "text-[#F5F5F7]/55 hover:bg-white/[0.06] hover:text-[#F5F5F7]"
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
                    <Icon className="h-[18px] w-[18px] stroke-[1.8]" />
                    {item.id === "followups" && hasUnreadFollowUp && (
                      <span
                        className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full ring-2 ring-[#101012]"
                        style={{ backgroundColor: activePersona.accentColor }}
                      />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          })}

          <div className="my-1 h-px w-5 bg-white/[0.08]" />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setStudioOpen(true)}
                aria-label="Create new persona"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/[0.08] bg-[#17171A] text-[#F5F5F7] transition hover:bg-[#26262C] focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                <Plus className="h-[18px] w-[18px] stroke-[1.8]" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">New Persona</TooltipContent>
          </Tooltip>
        </div>

        {/* Bottom Hamburger Menu Trigger (36px rounded-[10px] matching rail) + 232px Popover */}
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Menu and settings"
              title="Menu & Settings"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[#F5F5F7] ring-1 transition focus-visible:outline-2 focus-visible:outline-white cursor-pointer",
                menuOpen
                  ? "bg-[#26262C] ring-white/25"
                  : "bg-[#1E1E22] ring-white/[0.08] hover:bg-[#26262C]"
              )}
            >
              <Menu className="h-[18px] w-[18px] stroke-[1.8]" />
            </button>
          </PopoverTrigger>

          <PopoverContent
            side="right"
            align="end"
            sideOffset={12}
            className="w-[232px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#242428] p-1 text-[#F5F5F7] shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
          >
            {/* User Identity Header Row */}
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#323238] text-[11px] font-semibold text-[#F5F5F7]">
                {userSettings.profile.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#F5F5F7]">
                  {userSettings.profile.name}
                </p>
                <p className="truncate text-[11px] text-[#F5F5F7]/50">
                  {userSettings.profile.email}
                </p>
              </div>
            </div>

            <div className="my-1 h-px bg-white/[0.08]" />

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setShortcutsOpen(true);
              }}
              className="flex min-h-[36px] w-full items-center justify-between rounded-lg px-2.5 text-left text-[13px] font-medium transition hover:bg-white/[0.07] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Keyboard className="h-4 w-4 stroke-[1.7] text-[#F5F5F7]/70" />
                Keyboard shortcuts
              </span>
              <span className="text-[11px] text-[#F5F5F7]/45">Ctrl+/</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                addToast("Desktop & mobile apps coming soon");
              }}
              className="flex min-h-[36px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] font-medium transition hover:bg-white/[0.07] cursor-pointer"
            >
              <Download className="h-4 w-4 stroke-[1.7] text-[#F5F5F7]/70" />
              Download apps
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                addToast("Issue report feedback noted—thank you!");
              }}
              className="flex min-h-[36px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] font-medium transition hover:bg-white/[0.07] cursor-pointer"
            >
              <Bug className="h-4 w-4 stroke-[1.7] text-[#F5F5F7]/70" />
              Report an issue
            </button>

            <div className="my-1 h-px bg-white/[0.08]" />

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSettingsOpen(true, "general");
              }}
              className="flex min-h-[36px] w-full items-center justify-between rounded-lg px-2.5 text-left text-[13px] font-medium transition hover:bg-white/[0.07] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 stroke-[1.7] text-[#F5F5F7]/70" />
                Settings
              </span>
              <span className="text-[11px] text-[#F5F5F7]/45">Ctrl+,</span>
            </button>
          </PopoverContent>
        </Popover>
      </nav>
    </TooltipProvider>
  );
}
