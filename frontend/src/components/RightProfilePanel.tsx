"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Phone,
  CheckCircle2,
  Pin,
  Trash2,
  Pencil,
  Plus,
  Upload,
  Check,
  BookOpen,
  ListTodo,
  ShieldCheck,
  Fingerprint,
  FolderOpen,
  ChevronDown,
  ArrowLeft,
  Video,
  Brain,
} from "lucide-react";
import { useEchoStore, InspectorTab } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { AvatarState, MemoryItem } from "@/types/persona";
import { cn } from "@/lib/utils";

const AVATAR_STATES: AvatarState[] = [
  "idle",
  "thinking",
  "talking",
  "listening",
  "happy",
];

export function RightProfilePanel() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const avatarState = useEchoStore((s) => s.avatarState);
  const inspectorOpen = useEchoStore((s) => s.inspectorOpen);
  const inspectorTab = useEchoStore((s) => s.inspectorTab);

  const setInspectorOpen = useEchoStore((s) => s.setInspectorOpen);
  const setInspectorTab = useEchoStore((s) => s.setInspectorTab);
  const setAvatarState = useEchoStore((s) => s.setAvatarState);
  const setCallStatus = useEchoStore((s) => s.setCallStatus);
  const addMemory = useEchoStore((s) => s.addMemory);
  const updateMemory = useEchoStore((s) => s.updateMemory);
  const togglePinMemory = useEchoStore((s) => s.togglePinMemory);
  const deleteMemory = useEchoStore((s) => s.deleteMemory);
  const toggleProactive = useEchoStore((s) => s.toggleProactive);
  const deleteClonedVoice = useEchoStore((s) => s.deleteClonedVoice);
  const addFile = useEchoStore((s) => s.addFile);
  const addSkill = useEchoStore((s) => s.addSkill);
  const addToast = useEchoStore((s) => s.addToast);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const isMemorial = persona.relationship === "memorial";
  const visibleAvatarStates = isMemorial
    ? AVATAR_STATES.filter((s) => s !== "happy")
    : AVATAR_STATES;

  const [newMemory, setNewMemory] = useState("");
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editingMemText, setEditingMemText] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset scroll to top on tab or persona switch
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [inspectorTab, activePersonaId]);

  // Esc key closes panel
  useEffect(() => {
    if (!inspectorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectorOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectorOpen, setInspectorOpen]);

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.trim()) return;
    addMemory(newMemory.trim(), "preference");
    setNewMemory("");
    addToast("Memory saved");
  };

  const handleSaveEdit = (id: string) => {
    if (!editingMemText.trim()) return;
    updateMemory(id, editingMemText.trim());
    setEditingMemId(null);
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.trim()) return;
    addSkill(newSkill.trim());
    setNewSkill("");
  };

  const handleSimulatedUpload = () => {
    const samples = [
      "voice_note_sunday.wav",
      "journal_archive.pdf",
      "shared_photos_notes.md",
    ];
    const pick = samples[persona.files.length % samples.length];
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    addFile({
      id: `f-${Date.now()}`,
      name: pick,
      type: pick.endsWith(".wav") ? "audio" : "document",
      size: "1.6 MB",
      uploadedAt: nowTime,
    });
  };

  const voicePct = Math.min(
    100,
    Math.round((persona.voiceMinutesUsed / persona.voiceMinutesLimit) * 100)
  );

  const todayActivities = persona.activities.filter((a) => a.group === "Today");
  const yesterdayActivities = persona.activities.filter(
    (a) => a.group === "Yesterday"
  );

  const statusLabel = isMemorial
    ? "Memorial Archive"
    : avatarState === "talking"
    ? "Talking…"
    : avatarState === "listening"
    ? "Listening…"
    : avatarState === "thinking"
    ? "Thinking…"
    : "Connected";

  const panelBody = (
    <div className="flex h-full w-full flex-col bg-[#17171A] text-[#F5F5F7]">
      {/* Back arrow (mobile) & Close (X) top-right */}
      <div className="flex items-center justify-between px-4 pt-3 pb-1 md:px-5 md:pt-4">
        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Back to chat"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#A8A29E] transition hover:bg-white/[0.06] hover:text-[#F5F5F7] md:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="hidden text-xs font-medium uppercase tracking-wider text-[#A8A29E] md:inline">
          Contact Info
        </span>

        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Close contact info"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#A8A29E] transition hover:bg-white/[0.06] hover:text-[#F5F5F7] focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Centred 140px Circular Living Avatar + Edit Pencil Badge */}
      <div className="flex flex-col items-center px-5 pb-4 text-center">
        <div className="relative inline-flex">
          <PersonaAvatar persona={persona} state={avatarState} size="lg" />
          <button
            type="button"
            onClick={() => setInspectorTab("voice")}
            aria-label="Edit voice and profile"
            title="Edit voice & profile"
            className="absolute right-1 bottom-1 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#181818] bg-[#242428] text-[#F5F2EF] shadow-lg transition hover:bg-[#2E2E34] focus-visible:outline-2 focus-visible:outline-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        <h2 className="mt-3.5 text-xl font-semibold text-[#F5F2EF]">
          {persona.name}
        </h2>

        {isMemorial ? (
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#161616] px-2.5 py-0.5 text-xs font-medium text-[#A8A29E]">
            <BookOpen
              className="h-3 w-3"
              style={{ color: persona.accentColor }}
            />
            {statusLabel}
          </span>
        ) : (
          <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#4ADE80]">
            <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
            {statusLabel}
          </span>
        )}

        {/* Action Row: Call / Video / Memory */}
        <div className="mt-4 flex w-full gap-2">
          <button
            type="button"
            onClick={() => setCallStatus("active")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-white"
            style={{ backgroundColor: persona.accentColor }}
          >
            <Phone className="h-3.5 w-3.5" />
            Call
          </button>
          <button
            type="button"
            onClick={() => addToast("Video calls coming soon")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#161616] text-xs font-medium text-[#F5F2EF] transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-white"
          >
            <Video className="h-3.5 w-3.5" />
            Video
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab("memory")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#161616] text-xs font-medium text-[#F5F2EF] transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-white"
          >
            <Brain className="h-3.5 w-3.5" />
            Memory
          </button>
        </div>

        {/* Avatar States Preview */}
        <div className="mt-3.5 w-full">
          <div
            className={cn(
              "grid w-full rounded-full border border-white/[0.07] bg-[#141414] p-0.5",
              isMemorial ? "grid-cols-4" : "grid-cols-5"
            )}
          >
            {visibleAvatarStates.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAvatarState(st)}
                className={cn(
                  "rounded-full py-1 text-[10.5px] font-medium capitalize transition",
                  avatarState === st
                    ? "text-white shadow-xs"
                    : "text-[#A8A29E] hover:text-[#F5F2EF]"
                )}
                style={
                  avatarState === st
                    ? { backgroundColor: persona.accentColor }
                    : undefined
                }
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Segmented Tab Bar (4 tabs with icons + labels) */}
        <div className="mt-3 flex w-full items-center justify-between gap-1 rounded-2xl border border-white/[0.07] bg-[#141414] p-1">
          {[
            { id: "activity" as InspectorTab, icon: ListTodo, label: "Activity" },
            { id: "voice" as InspectorTab, icon: ShieldCheck, label: "Voice & Consent" },
            { id: "memory" as InspectorTab, icon: Fingerprint, label: "Memory Vault" },
            { id: "files" as InspectorTab, icon: FolderOpen, label: "Files & Skills" },
          ].map((t) => {
            const Icon = t.icon;
            const active = inspectorTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id)}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium transition",
                  active
                    ? "bg-[#242428] text-[#F5F2EF] shadow-xs"
                    : "text-[#A8A29E] hover:text-[#F5F2EF]"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate leading-tight">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pb-6">
        {inspectorTab === "activity" && (
          <div className="space-y-4">
            {[
              { label: "Today", items: todayActivities },
              { label: "Yesterday", items: yesterdayActivities },
            ].map((group) => {
              if (group.items.length === 0) return null;
              const isCollapsed = collapsedGroups[group.label];
              return (
                <div key={group.label}>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((prev) => ({
                        ...prev,
                        [group.label]: !prev[group.label],
                      }))
                    }
                    className="mb-2 flex w-full items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#A8A29E] hover:text-[#F5F2EF]"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform",
                        isCollapsed && "-rotate-90"
                      )}
                    />
                  </button>

                  {!isCollapsed && (
                    <div className="space-y-2">
                      {group.items.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-[#161616] p-3"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0"
                            style={{ color: persona.accentColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-xs font-medium text-[#F5F2EF]">
                                {act.title}
                              </p>
                              <span className="shrink-0 text-[10px] text-[#A8A29E]">
                                {act.time}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#A8A29E]">
                              {act.subtitle}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {todayActivities.length === 0 && yesterdayActivities.length === 0 && (
              <p className="py-10 text-center text-xs text-[#A8A29E]">
                No recent activity yet.
              </p>
            )}
          </div>
        )}

        {inspectorTab === "voice" && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-white/[0.07] bg-[#161616] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#A8A29E]">
                  Clone Status
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-medium",
                    persona.voiceCloned
                      ? "bg-[#22C55E]/15 text-[#4ADE80]"
                      : "bg-white/[0.07] text-[#A8A29E]"
                  )}
                >
                  {persona.voiceCloned ? "Cloned Active" : "Studio Default"}
                </span>
              </div>
              <p className="mt-2 text-xs font-medium text-[#F5F2EF]">
                {persona.voiceLabel}
              </p>

              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-[#A8A29E]">
                  <span>Voice minutes</span>
                  <span className="font-mono">
                    {persona.voiceMinutesUsed} / {persona.voiceMinutesLimit}m
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${voicePct}%`,
                      backgroundColor: persona.accentColor,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-[#161616] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#A8A29E]">
                Consent Record
              </p>
              <p className="mt-1 text-xs text-[#F5F2EF]">
                {persona.consentVerifiedAt
                  ? `Verified (${persona.consentVerifiedAt})`
                  : "No custom voice sample cloned"}
              </p>
              {persona.voiceCloned && (
                <button
                  type="button"
                  onClick={deleteClonedVoice}
                  className="mt-3 w-full rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 py-1.5 text-xs font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/20"
                >
                  Delete cloned voice
                </button>
              )}
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#161616] p-3.5">
              <div>
                <p className="text-xs font-medium text-[#F5F2EF]">
                  Proactive Follow-ups
                </p>
                <p className="text-[11px] text-[#A8A29E]">
                  Check in automatically
                </p>
              </div>
              <button
                type="button"
                onClick={toggleProactive}
                aria-label="Toggle proactive follow-ups"
                className={cn(
                  "relative h-5 w-9 rounded-full transition-colors",
                  persona.proactiveEnabled ? "bg-[#22C55E]" : "bg-[#3A3A3C]"
                )}
              >
                <span
                  className={cn(
                    "block h-4 w-4 translate-y-0.5 rounded-full bg-white transition-transform",
                    persona.proactiveEnabled
                      ? "translate-x-4.5"
                      : "translate-x-0.5"
                  )}
                />
              </button>
            </div>
          </div>
        )}

        {inspectorTab === "memory" && (
          <div className="space-y-3">
            <form onSubmit={handleAddMemory} className="flex gap-1.5">
              <input
                type="text"
                value={newMemory}
                onChange={(e) => setNewMemory(e.target.value)}
                placeholder="Teach a new memory..."
                className="flex-1 rounded-xl border border-white/[0.07] bg-[#161616] px-3 py-2 text-xs text-[#F5F2EF] placeholder:text-[#A8A29E]/70 focus:border-white/20 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Save memory"
                className="rounded-xl px-3 py-2 text-white transition hover:opacity-90"
                style={{ backgroundColor: persona.accentColor }}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="space-y-2">
              {persona.memories.map((mem: MemoryItem) => (
                <div
                  key={mem.id}
                  className="group rounded-2xl border border-white/[0.07] bg-[#161616] p-3 text-xs"
                >
                  {editingMemId === mem.id ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={editingMemText}
                        onChange={(e) => setEditingMemText(e.target.value)}
                        className="flex-1 rounded-lg border border-white/15 bg-[#141414] px-2 py-1 text-xs text-[#F5F2EF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(mem.id)}
                        aria-label="Confirm edit"
                        className="rounded-lg bg-[#22C55E]/20 p-1 text-[#4ADE80]"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="leading-relaxed text-[#F5F2EF]">
                      {mem.content}
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-between text-[10.5px] text-[#A8A29E]">
                    <span>{mem.source}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePinMemory(mem.id)}
                        aria-label="Pin memory"
                        className={cn(
                          "rounded p-1 transition",
                          mem.pinned
                            ? "text-[#F5F2EF]"
                            : "opacity-0 group-hover:opacity-100"
                        )}
                        style={
                          mem.pinned ? { color: persona.accentColor } : undefined
                        }
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemId(mem.id);
                          setEditingMemText(mem.content);
                        }}
                        aria-label="Edit memory"
                        className="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:text-[#F5F2EF]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMemory(mem.id)}
                        aria-label="Delete memory"
                        className="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {inspectorTab === "files" && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#A8A29E]">
                Skills &amp; Traits
              </p>
              <div className="flex flex-wrap gap-1.5">
                {persona.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-white/[0.07] bg-[#161616] px-2.5 py-1 text-[11px] text-[#F5F2EF]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddSkill} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add skill..."
                  className="flex-1 rounded-xl border border-white/[0.07] bg-[#161616] px-2.5 py-1.5 text-xs text-[#F5F2EF] placeholder:text-[#A8A29E]/70 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-white/[0.07] bg-[#222225] px-2.5 py-1.5 text-xs text-[#F5F2EF] hover:bg-[#2A2A2E]"
                >
                  Add
                </button>
              </form>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A8A29E]">
                  Uploaded Files ({persona.files.length})
                </p>
                <button
                  type="button"
                  onClick={handleSimulatedUpload}
                  className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                  style={{ color: persona.accentColor }}
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
              </div>
              <div className="space-y-1.5">
                {persona.files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#161616] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#F5F2EF]">
                        {file.name}
                      </p>
                      <p className="text-[10.5px] text-[#A8A29E]">
                        {file.size} • {file.uploadedAt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop & Tablet (>=768px): WhatsApp-style Centered Contact Info Overlay (never squeezes chat) */}
      <AnimatePresence>
        {inspectorOpen && (
          <div className="fixed inset-0 z-50 hidden items-center justify-center p-6 md:flex">
            <motion.div
              key="contact-info-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setInspectorOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              key="contact-info-modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-[86dvh] max-h-[780px] w-full max-w-[500px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#17171A] shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
            >
              {panelBody}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile (<768px): Full-Screen WhatsApp Contact Info */}
      <AnimatePresence>
        {inspectorOpen && (
          <motion.aside
            key="mobile-profile-panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-50 h-[100dvh] w-full bg-[#17171A] md:hidden"
          >
            {panelBody}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
