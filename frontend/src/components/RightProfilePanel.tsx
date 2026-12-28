"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Phone,
  MessageCircle,
  Pencil,
  CheckCircle2,
  Pin,
  Trash2,
  Plus,
  Upload,
  Check,
  BookOpen,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";
import { useEchoStore, InspectorTab } from "@/store/useEchoStore";
import { echoApi } from "@/lib/apiClient";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { SoulEditor } from "@/components/SoulEditor";
import { MemoryItem } from "@/types/persona";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export function RightProfilePanel() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const avatarState = useEchoStore((s) => s.avatarState);
  const inspectorOpen = useEchoStore((s) => s.inspectorOpen);
  const inspectorTab = useEchoStore((s) => s.inspectorTab);

  const setInspectorOpen = useEchoStore((s) => s.setInspectorOpen);
  const setInspectorTab = useEchoStore((s) => s.setInspectorTab);
  const startVoiceCall = useEchoStore((s) => s.startVoiceCall);
  const addMemory = useEchoStore((s) => s.addMemory);
  const updateMemory = useEchoStore((s) => s.updateMemory);
  const togglePinMemory = useEchoStore((s) => s.togglePinMemory);
  const deleteMemory = useEchoStore((s) => s.deleteMemory);
  const toggleProactive = useEchoStore((s) => s.toggleProactive);
  const voices = useEchoStore((s) => s.voices);
  const uploadVoiceSample = useEchoStore((s) => s.uploadVoiceSample);
  const verifyVoiceConsent = useEchoStore((s) => s.verifyVoiceConsent);
  const createVoiceClone = useEchoStore((s) => s.createVoiceClone);
  const deleteClonedVoice = useEchoStore((s) => s.deleteClonedVoice);
  const previewPersonaTts = useEchoStore((s) => s.previewPersonaTts);
  const uploadFile = useEchoStore((s) => s.uploadFile);
  const deleteFile = useEchoStore((s) => s.deleteFile);
  const addSkill = useEchoStore((s) => s.addSkill);
  const addToast = useEchoStore((s) => s.addToast);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const isMemorial = persona?.relationship === "memorial";
  const personaVoices = persona ? voices.filter((v) => v.personaId === persona.id) : [];
  const latestVoice = personaVoices[0];

  const [newMemory, setNewMemory] = useState("");
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editingMemText, setEditingMemText] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [consolidating, setConsolidating] = useState(false);
  const [consolidationSummary, setConsolidationSummary] = useState<string | null>(null);
  const [memoryTypeFilter, setMemoryTypeFilter] = useState<string>("all");
  const refreshPersonaMemories = useEchoStore((s) => s.refreshPersonaMemories);
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [inspectorTab, activePersonaId]);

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

  const handleRealFileUpload = () => {
    if (!persona) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".txt,.md,.pdf,.zip,.wav,.mp3,.png,.jpg,.jpeg,.webp";
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) void uploadFile(persona.id, f);
    };
    input.click();
  };

  if (!persona) return null;

  const voicePct = Math.min(
    100,
    Math.round(
      (persona.voiceMinutesUsed / Math.max(1, persona.voiceMinutesLimit)) * 100
    )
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
    <div className="relative flex h-full w-full flex-col bg-[#141418]/78 text-[#F5F5F7] backdrop-blur-2xl backdrop-saturate-[180%] md:w-[332px]">
      {/* Top Bar: Back arrow (mobile) + 32px circle Close X */}
      <div className="flex shrink-0 items-center justify-between px-3.5 pt-3 pb-1 md:justify-end">
        <Button
          variant="secondary"
          size="icon-circle"
          onClick={() => setInspectorOpen(false)}
          aria-label="Back to chat"
          className="bg-[#242428] text-[#F5F5F7] hover:bg-[#2E2E34] md:hidden"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </Button>

        <Button
          variant="secondary"
          size="icon-circle"
          onClick={() => setInspectorOpen(false)}
          aria-label="Close profile panel"
          className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Scrollable Inner Container */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3.5 pb-8"
      >
        {/* Centred 96px Circular Living Avatar */}
        <div className="flex flex-col items-center pt-0.5 pb-3.5 text-center">
          <PersonaAvatar persona={persona} state={avatarState} size="lg" />

          <h2 className="mt-2.5 text-[18px] font-semibold tracking-[-0.02em] text-[#F5F5F7]">
            {persona.name}
          </h2>

          {isMemorial ? (
            <span className="mt-0.5 inline-flex items-center gap-1.5 text-[12.5px] text-[#F5F5F7]/62">
              <BookOpen
                className="h-3 w-3"
                style={{ color: persona.accentColor }}
              />
              {statusLabel}
            </span>
          ) : (
            <span className="mt-0.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#34C77B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34C77B]" />
              {statusLabel}
            </span>
          )}

          {/* Call / Message / Edit Pills (32px tall) */}
          <div className="mt-3 flex w-full gap-1.5">
            <Button
              size="pill"
              onClick={() => void startVoiceCall(persona.id)}
              className="flex-1 text-[12.5px] font-semibold text-white hover:opacity-90"
              style={{ background: persona.bubbleGradient }}
            >
              <Phone className="h-3.5 w-3.5" />
              Call
            </Button>
            <Button
              variant="outline"
              size="pill"
              onClick={() => setInspectorOpen(false)}
              className="flex-1 text-[12.5px] font-medium"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Message
            </Button>
            <Button
              variant="outline"
              size="pill"
              onClick={() => setInspectorTab("voice")}
              className="flex-1 text-[12.5px] font-medium"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
        </div>

        <Tabs
          value={inspectorTab}
          onValueChange={(v) => setInspectorTab(v as InspectorTab)}
          className="w-full"
        >
          {/* ONE Single Tab Row (scrollable on narrow viewports so nothing clips) */}
          <TabsList className="mb-3.5 flex h-auto w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto rounded-full border border-white/[0.08] bg-[#141416] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: "activity" as InspectorTab, label: "Activity" },
              { id: "soul" as InspectorTab, label: "Soul" },
              { id: "voice" as InspectorTab, label: "Voice" },
              { id: "memory" as InspectorTab, label: "Memory" },
              { id: "files" as InspectorTab, label: "Files & Skills" },
            ].map((t) => (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium data-[state=active]:bg-[#26262C] data-[state=active]:text-[#F5F5F7]"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="soul">
            <SoulEditor persona={persona} />
          </TabsContent>

          {/* Tab Content */}
          <TabsContent value="activity" className="space-y-4">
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
                    className="mb-2 flex w-full items-center justify-between text-[12px] font-medium uppercase tracking-wider text-[#F5F5F7]/50 hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        isCollapsed && "-rotate-90"
                      )}
                    />
                  </button>

                  {!isCollapsed && (
                    <div className="space-y-2">
                      {group.items.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0"
                            style={{ color: persona.accentColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-[13px] font-semibold text-[#F5F5F7]">
                                {act.title}
                              </p>
                              <span className="shrink-0 text-[12px] text-[#F5F5F7]/45">
                                {act.time}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[13px] text-[#F5F5F7]/62">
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
              <p className="py-10 text-center text-[13px] text-[#F5F5F7]/50">
                No recent activity yet.
              </p>
            )}
          </TabsContent>

          <TabsContent value="voice" className="space-y-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-wider text-[#F5F5F7]/50">
                  Clone Status
                </span>
                <Badge variant={persona.voiceCloned ? "success" : "secondary"}>
                  {persona.voiceCloned ? "Cloned Active" : "Studio Default"}
                </Badge>
              </div>
              <p className="mt-2 text-[14px] font-medium text-[#F5F5F7]">
                {persona.voiceLabel}
              </p>

              <div className="mt-3">
                <div className="flex justify-between text-[13px] text-[#F5F5F7]/62">
                  <span>Voice minutes</span>
                  <span className="font-mono tabular-nums">
                    {persona.voiceMinutesUsed} / {persona.voiceMinutesLimit}m
                  </span>
                </div>
                <Progress
                  value={voicePct}
                  className="mt-1.5"
                  indicatorStyle={{ backgroundColor: persona.accentColor }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4 space-y-2.5">
              <p className="text-[12px] font-medium uppercase tracking-wider text-[#F5F5F7]/50">
                Consent Record
              </p>
              <p className="text-[13px] text-[#F5F5F7]">
                {latestVoice?.consentStatus === "verified"
                  ? `Verified (${latestVoice.consentVerifiedAt ? new Date(latestVoice.consentVerifiedAt).toLocaleDateString() : "on file"})`
                  : latestVoice?.consentStatus === "pending"
                  ? "Pending verification — cloning blocked until verified"
                  : persona.consentVerifiedAt
                  ? `Verified (${persona.consentVerifiedAt})`
                  : "No custom voice sample cloned"}
              </p>

              {voiceError && (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11.5px] text-red-300">
                  {voiceError}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    setVoiceError(null);
                    const wav = new Uint8Array(4096);
                    wav.set([82, 73, 70, 70], 0);
                    await uploadVoiceSample(persona.id, new Blob([wav], { type: "audio/wav" }), `${persona.name.toLowerCase()}_sample.wav`);
                  }}
                >
                  Upload sample
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    setVoiceError(null);
                    const res = await createVoiceClone(persona.id, latestVoice?.id, `${persona.name} Cloned`);
                    if (!res.ok) setVoiceError(res.error || "Consent required before cloning");
                  }}
                >
                  Create clone
                </Button>
                {latestVoice && latestVoice.consentStatus !== "verified" && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      setVoiceError(null);
                      await verifyVoiceConsent(
                        persona.id,
                        true,
                        "I explicitly confirm permission for private voice cloning inside Echo Persona.",
                        latestVoice.id
                      );
                    }}
                    className="text-white"
                    style={{ background: persona.bubbleGradient }}
                  >
                    Verify consent
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void previewPersonaTts(persona.id, persona.catchphrase || "Hello from Echo Persona")}
                >
                  TTS preview
                </Button>
              </div>

              {(persona.voiceCloned || latestVoice) && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => void deleteClonedVoice(latestVoice?.id)}
                  className="mt-2 w-full text-[12px]"
                >
                  Delete cloned voice
                </Button>
              )}
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
            <div>
              <p className="text-[13.5px] font-semibold text-[#F5F5F7]">
                Proactive Follow-ups
              </p>
              <p className="text-[12px] text-[#F5F5F7]/60">
                Check in automatically
              </p>
            </div>
              <Switch
                checked={persona.proactiveEnabled}
                onCheckedChange={() => toggleProactive()}
                accentColor="#34C77B"
                aria-label="Toggle proactive follow-ups"
              />
            </div>
          </TabsContent>

          <TabsContent value="memory" className="space-y-3">
            <form onSubmit={handleAddMemory} className="flex gap-2">
              <Input
                type="text"
                value={newMemory}
                onChange={(e) => setNewMemory(e.target.value)}
                placeholder="Teach a new memory…"
                className="flex-1 bg-[#1E1E22]"
              />
              <Button
                type="submit"
                size="icon"
                aria-label="Save memory"
                className="text-white hover:opacity-90"
                style={{ background: persona.bubbleGradient }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            {/* Consolidation + Type Filter Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {["all", "episodic", "semantic", "emotional", "relational", "procedural"].map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMemoryTypeFilter(t)}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10.5px] font-medium capitalize transition cursor-pointer",
                        memoryTypeFilter === t
                          ? "bg-[#2C2C32] text-[#F5F5F7]"
                          : "bg-white/[0.04] text-[#F5F5F7]/55 hover:text-[#F5F5F7]"
                      )}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={consolidating}
                onClick={async () => {
                  setConsolidating(true);
                  try {
                    const res = await echoApi.consolidateMemories(persona.id);
                    setConsolidationSummary(res.consolidation.summary);
                    await refreshPersonaMemories(persona.id);
                    addToast("Memories consolidated", "success");
                  } catch (err) {
                    addToast(
                      err instanceof Error ? err.message : "Consolidation failed",
                      "error"
                    );
                  } finally {
                    setConsolidating(false);
                  }
                }}
                className="h-6 rounded-full px-2.5 text-[10.5px]"
              >
                {consolidating ? "Merging…" : "Consolidate"}
              </Button>
            </div>

            {consolidationSummary && (
              <div className="rounded-xl border border-white/[0.08] bg-[#1A1D24] px-3 py-2 text-[11.5px] text-[#F5F5F7]/75">
                {consolidationSummary}
              </div>
            )}

            <div className="space-y-2">
              {persona.memories
                .filter(
                  (mem) => memoryTypeFilter === "all" || (mem.type ?? "episodic") === memoryTypeFilter
                )
                .map((mem: MemoryItem) => (
                <div
                  key={mem.id}
                  className="group rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5"
                >
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium capitalize text-[#F5F5F7]/70">
                      {mem.isConsolidated ? "insight" : mem.type ?? "episodic"}
                    </span>
                    {mem.emotionTag && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-medium capitalize"
                        style={{
                          backgroundColor: `${persona.accentColor}1E`,
                          color: persona.accentColor,
                        }}
                      >
                        {mem.emotionTag}
                      </span>
                    )}
                    <span className="ml-auto text-[10px] font-mono text-[#F5F5F7]/45">
                      {mem.importanceScore ?? Math.round((mem.importance ?? 0.6) * 10)}/10
                    </span>
                  </div>
                  {editingMemId === mem.id ? (
                    <div className="flex gap-1.5">
                      <Input
                        type="text"
                        value={editingMemText}
                        onChange={(e) => setEditingMemText(e.target.value)}
                        className="h-8 flex-1 rounded-lg border-white/15 bg-[#141416] px-2.5 text-[13px]"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleSaveEdit(mem.id)}
                        aria-label="Confirm edit"
                        className="h-8 w-8 bg-[#34C77B]/20 p-0 text-[#34C77B] hover:bg-[#34C77B]/30"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <p className="text-[14px] leading-relaxed text-[#F5F5F7]">
                      {mem.content}
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-between text-[12px] text-[#F5F5F7]/50">
                    <span>{mem.source}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePinMemory(mem.id)}
                        aria-label="Pin memory"
                        className={cn(
                          "rounded p-1 transition cursor-pointer",
                          mem.pinned
                            ? "text-[#F5F5F7]"
                            : "opacity-0 group-hover:opacity-100"
                        )}
                        style={
                          mem.pinned ? { color: persona.accentColor } : undefined
                        }
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemId(mem.id);
                          setEditingMemText(mem.content);
                        }}
                        aria-label="Edit memory"
                        className="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMemory(mem.id)}
                        aria-label="Delete memory"
                        className="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="files" className="space-y-4">
            <div>
              <p className="mb-2 text-[12px] font-medium uppercase tracking-wider text-[#F5F5F7]/50">
                Skills &amp; Traits
              </p>
              <div className="flex flex-wrap gap-1.5">
                {persona.skills.map((skill) => (
                  <Badge
                    key={skill}
                    variant="secondary"
                    className="px-3 py-1 text-[13px] font-normal text-[#F5F5F7]"
                  >
                    {skill}
                  </Badge>
                ))}
              </div>
              <form onSubmit={handleAddSkill} className="mt-2.5 flex gap-2">
                <Input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add skill…"
                  className="flex-1 bg-[#1E1E22] text-[13px]"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  className="px-3.5 text-[13px] font-semibold"
                >
                  Add
                </Button>
              </form>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[12px] font-medium uppercase tracking-wider text-[#F5F5F7]/50">
                  Uploaded Files ({persona.files.length})
                </p>
                <button
                  type="button"
                  onClick={handleRealFileUpload}
                  className="inline-flex items-center gap-1 text-[13px] font-medium hover:underline cursor-pointer"
                  style={{ color: persona.accentColor }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                </button>
              </div>
              <div className="space-y-1.5">
                {persona.files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#1E1E22] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#F5F5F7]">
                        {file.name}
                      </p>
                      <p className="text-[11.5px] text-[#F5F5F7]/50">
                        {file.size} • {file.uploadedAt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteFile(persona.id, file.id)}
                      aria-label={`Delete ${file.name}`}
                      className="rounded p-1 text-[#F5F5F7]/45 hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Subtle Bottom Fade */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0B0B0E]/60 to-transparent" />
    </div>
  );

  return (
    <>
      {/* Desktop (>=1024px): Right-Side Panel 332px, 240ms ease-out slide */}
      <AnimatePresence initial={false}>
        {inspectorOpen && (
          <motion.aside
            key="desktop-profile-panel"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 332, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="hidden h-full shrink-0 overflow-hidden border-l border-white/[0.08] lg:block"
          >
            {panelBody}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Tablet (768-1023px): Right Drawer Overlay */}
      <AnimatePresence>
        {inspectorOpen && (
          <div className="fixed inset-0 z-50 hidden justify-end md:flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectorOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.aside
              key="tablet-profile-panel"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
              className="relative z-10 h-full w-[332px] border-l border-white/[0.08] bg-[#17171A] shadow-2xl"
            >
              {panelBody}
            </motion.aside>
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
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-0 z-50 h-[100dvh] w-full bg-[#17171A] md:hidden"
          >
            {panelBody}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
