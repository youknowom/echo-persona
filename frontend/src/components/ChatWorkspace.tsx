"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  PanelLeft,
  Mic,
  Play,
  Pause,
  ArrowUp,
  Plus,
  Reply,
  Smile,
  X,
  CheckCheck,
  Brain,
  ChevronDown,
  BookmarkPlus,
  FileAudio,
  FileText,
  Sparkles,
  BookOpen,
  ArrowLeft,
  Video,
  MoreVertical,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import { ChatMessage } from "@/types/persona";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "👍"];

function parseDurationSeconds(dur: string): number {
  const parts = dur.split(":");
  if (parts.length !== 2) return 10;
  return Math.max(2, Number(parts[0]) * 60 + Number(parts[1]));
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.max(0, sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function VoiceNoteBubble({
  messageId,
  duration,
  waveform,
  isUser,
  accentColor,
}: {
  messageId: string;
  duration: string;
  waveform: number[];
  isUser: boolean;
  accentColor: string;
}) {
  const totalSec = parseDurationSeconds(duration);
  const activePlayingVoiceId = useEchoStore((s) => s.activePlayingVoiceId);
  const setActivePlayingVoiceId = useEchoStore(
    (s) => s.setActivePlayingVoiceId
  );
  const setAvatarState = useEchoStore((s) => s.setAvatarState);

  const playing = activePlayingVoiceId === messageId;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!playing) {
      return;
    }
    if (!isUser) setAvatarState("talking");

    let audioCtx: AudioContext | null = null;
    let osc: OscillatorNode | null = null;
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
        osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(220, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
      }
    } catch {
      // Ignore audio restrictions
    }

    const interval = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= totalSec) {
          setActivePlayingVoiceId(null);
          if (!isUser) setAvatarState("idle");
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      try {
        osc?.stop();
        audioCtx?.close();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [playing, totalSec, isUser, setAvatarState, setActivePlayingVoiceId]);

  const progressRatio = playing ? elapsed / totalSec : 0;
  const remainingSec = playing ? totalSec - elapsed : totalSec;

  return (
    <div className="flex min-w-[175px] items-center gap-2 py-0.5 sm:min-w-[215px] sm:gap-2.5">
      <button
        type="button"
        onClick={() => {
          if (playing) {
            setActivePlayingVoiceId(null);
            if (!isUser) setAvatarState("idle");
          } else {
            setActivePlayingVoiceId(messageId);
          }
        }}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-white",
          isUser ? "bg-white text-[#141414]" : "text-white"
        )}
        style={!isUser ? { backgroundColor: accentColor } : undefined}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
        )}
      </button>

      <div className="flex flex-1 items-center gap-[2.5px]">
        {waveform.map((height, idx) => {
          const barProgress = idx / waveform.length;
          const isPlayed = playing && barProgress <= progressRatio;
          return (
            <span
              key={idx}
              className={cn(
                "w-[2.5px] rounded-full transition-colors duration-200",
                isPlayed
                  ? isUser
                    ? "bg-white"
                    : "bg-[#F5F2EF]"
                  : isUser
                  ? "bg-white/45"
                  : "bg-[#A8A29E]/50"
              )}
              style={{ height: `${Math.max(22, height) * 0.24}px` }}
            />
          );
        })}
      </div>

      <span className="w-8 text-right font-mono text-[11px] opacity-85">
        {formatSeconds(remainingSec)}
      </span>
    </div>
  );
}

export function ChatWorkspace() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const avatarState = useEchoStore((s) => s.avatarState);
  const isTyping = useEchoStore((s) => s.isTyping);
  const personaPanelOpen = useEchoStore((s) => s.personaPanelOpen);
  const pendingMemoryPrompt = useEchoStore((s) => s.pendingMemoryPrompt);

  const togglePersonaPanel = useEchoStore((s) => s.togglePersonaPanel);
  const toggleInspector = useEchoStore((s) => s.toggleInspector);
  const setMobileScreen = useEchoStore((s) => s.setMobileScreen);
  const startVoiceCall = useEchoStore((s) => s.startVoiceCall);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const triggerProactiveFollowUp = useEchoStore(
    (s) => s.triggerProactiveFollowUp
  );
  const setAvatarState = useEchoStore((s) => s.setAvatarState);
  const sendMessage = useEchoStore((s) => s.sendMessage);
  const sendVoiceNoteBlob = useEchoStore((s) => s.sendVoiceNoteBlob);
  const reactToMessage = useEchoStore((s) => s.reactToMessage);
  const confirmSavePendingMemory = useEchoStore(
    (s) => s.confirmSavePendingMemory
  );
  const dismissPendingMemory = useEchoStore((s) => s.dismissPendingMemory);
  const uploadFile = useEchoStore((s) => s.uploadFile);
  const addToast = useEchoStore((s) => s.addToast);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];

  // Dedupe identical messages (by id or repeated proactive content) so none render twice
  const uniqueMessages = (persona?.messages ?? []).filter((msg, idx, arr) => {
    const firstById = arr.findIndex((m) => m.id === msg.id);
    if (firstById !== idx) return false;
    if (msg.isProactive && msg.text.trim()) {
      const firstProactive = arr.findIndex(
        (m) =>
          m.isProactive &&
          m.sender === msg.sender &&
          m.text.trim() === msg.text.trim() &&
          (m.recalledMemory ?? "") === (msg.recalledMemory ?? "")
      );
      if (firstProactive !== idx) return false;
    }
    return true;
  });

  // Track recalled memories already displayed so the pill never repeats for the same memory
  const seenRecalledMemories = new Set<string>();

  const [input, setInput] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessage["replyTo"] | null>(
    null
  );
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(
    null
  );
  const [expandedMemoryId, setExpandedMemoryId] = useState<string | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "auto" });
  }, [activePersonaId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [uniqueMessages.length, isTyping]);

  useEffect(() => {
    if (!isRecording) {
      return;
    }
    const timer = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = `${Math.min(
      textareaRef.current.scrollHeight,
      120
    )}px`;
  }, [input]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage(input.trim(), { replyTo: replyingTo ?? undefined });
    setInput("");
    setReplyingTo(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const startRecording = () => {
    setIsRecording(true);
    setAvatarState("listening");
  };

  const cancelRecording = () => {
    setIsRecording(false);
    setAvatarState("idle");
  };

  const sendRecordedVoiceNote = () => {
    const dur = formatSeconds(Math.max(1, recordSeconds));
    setIsRecording(false);
    setAvatarState("idle");
    const wavHeader = new Uint8Array(4096);
    wavHeader.set([82, 73, 70, 70], 0); // "RIFF"
    void sendVoiceNoteBlob(new Blob([wavHeader], { type: "audio/wav" }));
    setReplyingTo(null);
    addToast(`Voice note (${dur}) uploaded`);
  };

  const handleFileAttach = () => {
    if (!persona) return;
    const inputEl = document.createElement("input");
    inputEl.type = "file";
    inputEl.accept = ".txt,.md,.pdf,.zip,.wav,.mp3,.png,.jpg,.jpeg,.webp";
    inputEl.onchange = () => {
      const f = inputEl.files?.[0];
      if (f) void uploadFile(persona.id, f);
    };
    inputEl.click();
    setAttachMenuOpen(false);
  };

  if (!persona) {
    return (
      <main className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center bg-[#141414] px-6 text-center text-[#F5F2EF]">
        <div className="max-w-sm rounded-2xl border border-white/[0.08] bg-[#17171A] p-6 shadow-xl">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8A0B4]/15 text-[#E8A0B4]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="text-[16px] font-semibold">Welcome to Echo Persona</h2>
          <p className="mt-1.5 text-[13px] text-[#F5F5F7]/60">
            Create your first private persona to start chatting with streaming replies and persistent memory.
          </p>
          <Button
            onClick={() => setStudioOpen(true)}
            className="mt-4 w-full text-white"
            style={{
              background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
            }}
          >
            Create your first persona
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main
      className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-transparent text-[#F5F2EF]"
    >
      {/* Mobile Floating Frosted Glass Header (<768px): 64px + safe-area top */}
      <header className="glass-chrome absolute inset-x-0 top-0 z-20 flex min-h-[64px] items-center justify-between gap-1 border-b border-white/[0.07] px-1 pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileScreen("list")}
            aria-label="Back to chats"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#F5F5F4] active:bg-white/10"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={toggleInspector}
            aria-label={`View profile for ${persona.name}`}
            className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 text-left active:bg-white/5"
          >
            <PersonaAvatar persona={persona} state={avatarState} size="mobileHeader" />
            <div className="min-w-0">
              <p className="truncate text-[16.5px] leading-tight font-semibold text-[#F5F5F4]">
                {persona.name}
              </p>
              <p className="mt-0.5 truncate text-[12px] leading-tight text-[#78C79A]">
                {isTyping
                  ? "thinking…"
                  : avatarState === "talking"
                  ? "talking…"
                  : avatarState === "listening"
                  ? "listening…"
                  : persona.relationship === "memorial"
                  ? "Memorial"
                  : "Connected"}
              </p>
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => void startVoiceCall(persona.id)}
            aria-label={`Voice call ${persona.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#F5F5F4] active:bg-white/10"
          >
            <Phone className="h-[22px] w-[22px]" />
          </button>
          <button
            type="button"
            onClick={() => addToast("Video calls coming soon")}
            aria-label="Video call"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#F5F5F4] active:bg-white/10"
          >
            <Video className="h-[22px] w-[22px]" />
          </button>
          <button
            type="button"
            onClick={triggerProactiveFollowUp}
            aria-label="Trigger proactive follow-up"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#F5F5F4] active:bg-white/10"
          >
            <MoreVertical className="h-[22px] w-[22px]" />
          </button>
        </div>
      </header>

      {/* Desktop & Tablet Floating Frosted Glass Header (>=768px) */}
      <header className="glass-chrome absolute inset-x-0 top-0 z-20 hidden h-[54px] shrink-0 items-center px-4 sm:px-6 md:flex">
        <div className="mx-auto flex w-full max-w-[800px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {!personaPanelOpen && (
              <Button
                variant="outline"
                size="icon-circle"
                onClick={togglePersonaPanel}
                aria-label="Open persona list"
                className="h-8 w-8 shrink-0 text-[#F5F5F7]/70"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            )}

            <button
              type="button"
              onClick={toggleInspector}
              title="View profile"
              aria-label={`View profile for ${persona.name}`}
              className="group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl py-0.5 pr-2.5 text-left transition hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-white"
            >
              <PersonaAvatar
                persona={persona}
                state={avatarState}
                size="header"
                className="transition-transform group-hover:scale-[1.03]"
              />

              <div className="min-w-0">
                <h1 className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#F5F5F7]">
                  {persona.name}
                </h1>
                {persona.relationship === "memorial" ? (
                  <p className="flex items-center gap-1 text-[11.5px] text-[#F5F5F7]/58">
                    <BookOpen
                      className="h-3 w-3"
                      style={{ color: persona.accentColor }}
                    />
                    <span>Memorial Archive</span>
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 text-[11.5px] text-[#F5F5F7]/58">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34C77B]" />
                    <span>
                      {isTyping
                        ? "Thinking…"
                        : avatarState === "talking"
                        ? "Talking…"
                        : avatarState === "listening"
                        ? "Listening…"
                        : "Connected"}
                    </span>
                  </p>
                )}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="pill"
              onClick={() => void startVoiceCall(persona.id)}
              aria-label={`Voice call ${persona.name}`}
              className="text-[12.5px] text-white hover:opacity-90"
              style={{ background: persona.bubbleGradient }}
            >
              <Phone className="h-3.5 w-3.5" />
              <span>Call</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Thread (messages scroll behind frosted glass header & composer pill, bottom-anchored) */}
      <div
        className="flex-1 overflow-y-auto px-[14px] pt-[calc(76px+env(safe-area-inset-top))] pb-[calc(78px+env(safe-area-inset-bottom))] sm:px-6 md:pt-[72px] md:pb-[84px]"
        onClick={() => {
          setActiveReactionMsgId(null);
          setAttachMenuOpen(false);
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={persona.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="mx-auto flex min-h-full max-w-[800px] flex-col justify-end"
          >
          {uniqueMessages.length === 0 && (
            <div className="my-16 flex flex-col items-center text-center">
              <p className="text-[14.5px] font-medium text-[#F5F5F4]">
                Start talking with {persona.name}
              </p>
              <p className="mt-1 max-w-xs text-[12px] text-[#A8A29E]">
                Send a message or record a voice note below.
              </p>
            </div>
          )}

          {uniqueMessages.map((msg, idx) => {
            const isUser = msg.sender === "user";
            const prevMsg = uniqueMessages[idx - 1];
            const nextMsg = uniqueMessages[idx + 1];
            const dateLabel = msg.dateGroup ?? "Today";
            const showDatePill =
              !prevMsg || (prevMsg.dateGroup ?? "Today") !== dateLabel;
            const isFirstInGroup =
              !prevMsg || prevMsg.sender !== msg.sender || showDatePill;
            const isLastInGroup =
              !nextMsg ||
              nextMsg.sender !== msg.sender ||
              (nextMsg.dateGroup ?? "Today") !== dateLabel;

            const recalledList =
              msg.recalledMemories && msg.recalledMemories.length > 0
                ? msg.recalledMemories
                : msg.recalledMemory?.trim()
                  ? [
                      {
                        id: `${msg.id}-mem`,
                        content: msg.recalledMemory.trim(),
                        source: msg.recalledSource ?? "Memory Vault",
                      },
                    ]
                  : [];
            const recalledCount = msg.recalledCount ?? recalledList.length;
            const recalledKey = recalledList.map((r) => r.content).join("|");
            const showMemoryPill =
              !isUser &&
              recalledList.length > 0 &&
              !seenRecalledMemories.has(recalledKey);
            if (showMemoryPill) {
              seenRecalledMemories.add(recalledKey);
            }

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="flex flex-col"
              >
                {showDatePill && (
                  <div className="my-2 flex justify-center">
                    <span className="rounded-full border border-white/[0.08] bg-[#1E1C1B]/90 px-[11px] py-[4px] text-[11px] font-medium text-[#A8A29E]">
                      {dateLabel}
                    </span>
                  </div>
                )}

                <div
                  className={cn(
                    "group relative flex flex-col",
                    isUser ? "items-end" : "items-start",
                    isFirstInGroup ? "mt-[10px]" : "mt-[3px]"
                  )}
                >
                {/* Proactive Memory Pill (shown once per unique recalled memory) */}
                {showMemoryPill && (
                  <div className="mb-1.5 flex flex-col items-start">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedMemoryId(
                          expandedMemoryId === msg.id ? null : msg.id
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-[9px] py-[4px] text-[11px] font-medium text-[#A8A29E] transition hover:border-white/15 hover:text-[#F5F5F4]"
                      style={{ backgroundColor: `${persona.accentColor}16` }}
                    >
                      <Brain
                        className="h-3 w-3"
                        style={{ color: persona.accentColor }}
                      />
                      <span>
                        Recalled {recalledCount}{" "}
                        {recalledCount === 1 ? "memory" : "memories"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-3 w-3 transition-transform",
                          expandedMemoryId === msg.id && "rotate-180"
                        )}
                      />
                    </button>

                    <AnimatePresence>
                      {expandedMemoryId === msg.id && (
                        <motion.div
                          initial={{ opacity: 0, height: 0, marginTop: 0 }}
                          animate={{ opacity: 1, height: "auto", marginTop: 6 }}
                          exit={{ opacity: 0, height: 0, marginTop: 0 }}
                          className="glass-surface max-w-[min(460px,85vw)] space-y-2 overflow-hidden rounded-2xl px-3.5 py-2.5 text-[12px]"
                        >
                          {recalledList.map((rm) => (
                            <div key={rm.id}>
                              <p className="font-medium text-[#F5F5F4]">
                                &ldquo;{rm.content}&rdquo;
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#8A8580]">
                                Source: {rm.source || "Memory Vault"}
                              </p>
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                <div
                  className={cn(
                    "relative flex max-w-[78%] items-end gap-2 md:max-w-[min(540px,68%)]",
                    isUser ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  {/* Message Bubble (no avatar beside bubbles; 14.5px/1.42 mobile, 19px radius, 6px tail) */}
                  <div
                    onDoubleClick={() => reactToMessage(msg.id, "❤️")}
                    className={cn(
                      "relative select-text px-[13px] py-[10px] text-[14.5px] leading-[1.42] md:px-[14px] md:py-[8px] md:text-[14px] md:leading-[20px]",
                      isUser
                        ? "text-[#F5F5F4] shadow-[0_6px_18px_rgba(0,0,0,0.28)]"
                        : "border border-white/[0.08] bg-[#232120]/90 text-[#F5F5F4] backdrop-blur-md",
                      "rounded-[19px] md:rounded-[16px]",
                      isUser && !isFirstInGroup && "rounded-tr-[6px]",
                      isUser && "rounded-br-[6px]",
                      !isUser && !isFirstInGroup && "rounded-tl-[6px]",
                      !isUser && "rounded-bl-[6px]",
                      msg.voiceNote && "min-h-[48px]"
                    )}
                    style={
                      isUser
                        ? { background: persona.bubbleGradient }
                        : undefined
                    }
                  >
                    {msg.replyTo && (
                      <div className="mb-1.5 rounded-xl border-l-2 border-white/50 bg-black/20 px-2.5 py-1 text-xs">
                        <p className="font-semibold">
                          {msg.replyTo.sender === "user" ? "You" : persona.name}
                        </p>
                        <p className="line-clamp-1 opacity-85">
                          {msg.replyTo.text}
                        </p>
                      </div>
                    )}

                    {msg.voiceNote ? (
                      <VoiceNoteBubble
                        messageId={msg.id}
                        duration={msg.voiceNote.duration}
                        waveform={msg.voiceNote.waveform}
                        isUser={isUser}
                        accentColor={persona.accentColor}
                      />
                    ) : isUser ? (
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <MarkdownMessage text={msg.text} />
                    )}

                    {msg.reactions && msg.reactions.length > 0 && (
                      <div
                        className={cn(
                          "absolute -bottom-2.5 flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-[#222225] px-1.5 py-0.5 text-xs shadow-md",
                          isUser ? "left-2" : "right-2"
                        )}
                      >
                        {msg.reactions.map((r, i) => (
                          <span key={i}>{r}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className={cn(
                      "flex items-center gap-0.5 self-center opacity-0 transition-opacity group-hover:opacity-100",
                      activeReactionMsgId === msg.id && "opacity-100"
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setActiveReactionMsgId(
                          activeReactionMsgId === msg.id ? null : msg.id
                        )
                      }
                      aria-label="React to message"
                      className="rounded-full p-1.5 text-[#A8A29E] hover:bg-white/[0.06] hover:text-[#F5F2EF]"
                    >
                      <Smile className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReplyingTo({
                          id: msg.id,
                          sender: msg.sender,
                          text: msg.voiceNote ? "Voice note" : msg.text,
                        })
                      }
                      aria-label="Reply to message"
                      className="rounded-full p-1.5 text-[#A8A29E] hover:bg-white/[0.06] hover:text-[#F5F2EF]"
                    >
                      <Reply className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Tapback Picker */}
                  <AnimatePresence>
                    {activeReactionMsgId === msg.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          "absolute -top-11 z-20 flex items-center gap-1 rounded-full border border-white/10 bg-[#222225] px-2 py-1 shadow-xl",
                          isUser ? "right-0" : "left-0"
                        )}
                      >
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              reactToMessage(msg.id, emoji);
                              setActiveReactionMsgId(null);
                            }}
                            className="rounded-full p-1 text-base transition hover:scale-125"
                          >
                            {emoji}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div
                  className={cn(
                    "mt-1 flex items-center gap-1.5 text-[11px] text-[#8A8580] transition-opacity",
                    isLastInGroup
                      ? "opacity-90"
                      : "opacity-0 group-hover:opacity-90",
                    msg.reactions && msg.reactions.length > 0 && "mt-3"
                  )}
                >
                  <span>{msg.timestamp}</span>
                  {isUser && (
                    <span
                      className="inline-flex items-center gap-0.5"
                      style={{ color: persona.accentColor }}
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Read</span>
                    </span>
                  )}
                </div>
                </div>
              </motion.div>
            );
          })}

          {/* Typing Indicator (no avatar beside bubble) */}
          {isTyping && (
            <div className="mt-[10px] flex items-end">
              <div className="rounded-[19px] rounded-bl-[6px] border border-white/[0.08] bg-[#232120]/90 px-4 py-3 backdrop-blur-md">
                <div className="flex items-center gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#A8A29E] [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#A8A29E] [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#A8A29E]" />
                </div>
              </div>
            </div>
          )}

          {/* Dashed "Save this moment to memory?" Card */}
          <AnimatePresence>
            {pendingMemoryPrompt && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-white/15 bg-[#161616] px-4 py-3"
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: `${persona.accentColor}22`,
                      color: persona.accentColor,
                    }}
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#F5F2EF]">
                      Save this moment to memory?
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#A8A29E]">
                      &ldquo;{pendingMemoryPrompt}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={dismissPendingMemory}
                    className="rounded-full px-3 py-1 text-xs font-medium text-[#A8A29E] transition hover:bg-white/[0.06] hover:text-[#F5F2EF]"
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    onClick={confirmSavePendingMemory}
                    className="rounded-full px-3.5 py-1 text-xs font-semibold text-white transition hover:opacity-90"
                    style={{ backgroundColor: persona.accentColor }}
                  >
                    Save
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={endRef} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Floating Glass Bottom Pill Composer (52px pill mobile, 12px side margin, 10px above safe area) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 sm:px-6 md:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto relative mx-auto max-w-[700px]">
          {/* Mobile Attachment Bottom Sheet with Drag Handle */}
          <AnimatePresence>
            {attachMenuOpen && (
              <div
                key="attach-mobile"
                className="fixed inset-0 z-50 flex items-end md:hidden"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setAttachMenuOpen(false)}
                  className="fixed inset-0 bg-black/60"
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "tween", duration: 0.22 }}
                  className="glass-surface relative z-10 w-full rounded-t-3xl border-b-0 px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
                >
                  <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={handleFileAttach}
                      className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-[#161616] p-3 text-xs font-medium text-[#F5F2EF]"
                    >
                      <FileAudio className="h-5 w-5 text-[#A8A29E]" />
                      Voice Sample
                    </button>
                    <button
                      type="button"
                      onClick={handleFileAttach}
                      className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-[#161616] p-3 text-xs font-medium text-[#F5F2EF]"
                    >
                      <FileText className="h-5 w-5 text-[#A8A29E]" />
                      Chat Export
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        startRecording();
                      }}
                      className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-[#161616] p-3 text-xs font-medium text-[#F5F2EF]"
                    >
                      <Sparkles className="h-5 w-5 text-[#A8A29E]" />
                      Voice Note
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Quoted Reply Bar */}
          {replyingTo && (
            <div className="mb-2 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#181818] px-4 py-2 text-xs">
              <div
                className="min-w-0 border-l-2 pl-2.5"
                style={{ borderColor: persona.accentColor }}
              >
                <p className="font-semibold text-[#F5F2EF]">
                  Replying to{" "}
                  {replyingTo.sender === "user" ? "yourself" : persona.name}
                </p>
                <p className="truncate text-[#A8A29E]">{replyingTo.text}</p>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
                className="ml-2 rounded-full p-1 text-[#A8A29E] hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isRecording ? (
            <div className="flex items-center justify-between gap-3 rounded-[26px] border border-white/[0.1] bg-[#181818] px-3 py-2 shadow-xl">
              <Button
                variant="secondary"
                size="icon-circle"
                onClick={cancelRecording}
                aria-label="Cancel voice recording"
                className="h-8 w-8 bg-white/[0.08] text-[#A8A29E] hover:bg-[#EF4444]/20 hover:text-[#FCA5A5]"
              >
                <X className="h-4 w-4" />
              </Button>

              <div className="flex flex-1 items-center gap-3 px-1">
                <span className="flex items-center gap-1.5 font-mono text-xs text-[#F5F2EF]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#EF4444]" />
                  {formatSeconds(recordSeconds)}
                </span>
                <div className="flex flex-1 items-center justify-center gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((bar) => (
                    <motion.span
                      key={bar}
                      animate={{ height: [5, 18, 7, 20, 5] }}
                      transition={{
                        type: "tween",
                        duration: 0.65,
                        repeat: Infinity,
                        delay: bar * 0.06,
                      }}
                      className="w-1 rounded-full"
                      style={{ backgroundColor: persona.accentColor }}
                    />
                  ))}
                </div>
              </div>

              <Button
                size="icon-circle"
                onClick={sendRecordedVoiceNote}
                aria-label="Send voice note"
                className="h-8 w-8 text-white"
                style={{ backgroundColor: persona.accentColor }}
              >
                <ArrowUp className="h-4 w-4 stroke-[2.5]" />
              </Button>
            </div>
          ) : (
            <div className="glass-pill flex min-h-[52px] items-center gap-1.5 rounded-full px-2 py-1 focus-within:border-white/25 md:min-h-[44px] md:rounded-[22px]">
              {/* Desktop Popover Attach Trigger */}
              <div className="hidden md:flex">
                <Popover open={attachMenuOpen} onOpenChange={setAttachMenuOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-circle"
                      aria-label="Attachment menu"
                      className="text-[#F5F5F7]/65 hover:bg-white/[0.08] hover:text-[#F5F5F7]"
                    >
                      <Plus className="h-[18px] w-[18px]" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    side="top"
                    align="start"
                    sideOffset={10}
                    className="glass-surface w-52 rounded-2xl p-1.5"
                  >
                    <button
                      type="button"
                      onClick={handleFileAttach}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[#F5F2EF] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <FileAudio className="h-4 w-4 text-[#A8A29E]" />
                      Upload Voice Sample
                    </button>
                    <button
                      type="button"
                      onClick={handleFileAttach}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[#F5F2EF] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <FileText className="h-4 w-4 text-[#A8A29E]" />
                      Attach Chat Export
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        startRecording();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[#F5F2EF] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4 text-[#A8A29E]" />
                      Record Voice Note
                    </button>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Mobile Sheet Attach Trigger */}
              <Button
                variant="ghost"
                size="icon-circle"
                onClick={(e) => {
                  e.stopPropagation();
                  setAttachMenuOpen((o) => !o);
                }}
                aria-label="Attachment menu"
                className="flex h-9 w-9 text-[#F5F5F4]/70 hover:bg-white/[0.08] hover:text-[#F5F5F4] md:hidden"
              >
                <Plus className="h-[22px] w-[22px]" />
              </Button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Message ${persona.name}…`}
                aria-label={`Message ${persona.name}`}
                className="max-h-[112px] flex-1 resize-none bg-transparent py-1 text-[14px] leading-snug text-[#F5F5F4] placeholder:text-[#A8A29E] focus:outline-none"
              />

              {!input.trim() ? (
                <Button
                  variant="ghost"
                  size="icon-circle"
                  onClick={startRecording}
                  aria-label="Record voice note"
                  className="h-9 w-9 text-[#F5F5F4]/70 hover:bg-white/[0.08] hover:text-[#F5F5F4] md:h-8 md:w-8"
                >
                  <Mic className="h-[22px] w-[22px] md:h-[18px] md:w-[18px]" />
                </Button>
              ) : (
                <Button
                  size="icon-circle"
                  onClick={handleSend}
                  aria-label="Send message"
                  className="h-[38px] w-[38px] text-white md:h-8 md:w-8"
                  style={{ background: persona.bubbleGradient }}
                >
                  <ArrowUp className="h-[18px] w-[18px] stroke-[2.2] md:h-4 md:w-4" />
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
