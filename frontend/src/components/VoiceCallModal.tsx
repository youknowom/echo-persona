"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  PhoneOff,
  Minimize2,
  Maximize2,
  Volume2,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { AvatarState } from "@/types/persona";
import { cn } from "@/lib/utils";

const CALL_CAPTIONS: Record<"listening" | "thinking" | "talking", string> = {
  listening: "“...haan, aaj kaafi lamba din tha, bas tumse baat karni thi.”",
  thinking: "Recalling recent conversations & pinned memories...",
  talking: "“Main yahin hoon. Aaram se batao—kya chal raha hai dimaag mein?”",
};

const CYCLE_ORDER: ("listening" | "thinking" | "talking")[] = [
  "talking",
  "listening",
  "thinking",
];

export function VoiceCallModal() {
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const callStatus = useEchoStore((s) => s.callStatus);
  const setCallStatus = useEchoStore((s) => s.setCallStatus);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];

  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [cycleIndex, setCycleIndex] = useState(0);

  useEffect(() => {
    if (callStatus === "none") {
      setSeconds(0);
      setCycleIndex(0);
      return;
    }
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [callStatus]);

  useEffect(() => {
    if (callStatus === "none" || muted) return;
    const cycle = setInterval(() => {
      setCycleIndex((i) => (i + 1) % CYCLE_ORDER.length);
    }, 4200);
    return () => clearInterval(cycle);
  }, [callStatus, muted]);

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  const currentPhase = CYCLE_ORDER[cycleIndex];
  const avatarState: AvatarState = muted ? "idle" : currentPhase;

  return (
    <>
      {/* Fullscreen Live Voice Call */}
      <AnimatePresence>
        {callStatus === "active" && (
          <motion.div
            key="fullscreen-call"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#141414] px-6 py-8 text-[#F5F2EF]"
          >
            {/* Top Bar */}
            <div className="flex w-full max-w-xl items-center justify-between">
              <button
                type="button"
                onClick={() => setCallStatus("minimized")}
                aria-label="Minimize call"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#181818] px-3.5 py-1.5 text-xs text-[#F5F2EF] transition hover:bg-white/[0.08]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                Minimize
              </button>

              <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#181818] px-3.5 py-1 text-xs font-medium">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#22C55E]" />
                {persona.voiceCloned ? "Cloned Voice" : "Studio Voice"} •{" "}
                <span className="font-mono">
                  {mins}:{secs}
                </span>
              </span>

              <div className="w-20" />
            </div>

            {/* Center Living Avatar + Audio-Reactive Aura */}
            <div className="flex flex-col items-center text-center">
              <PersonaAvatar
                persona={persona}
                state={avatarState}
                size="xl"
              />

              <h2 className="mt-6 text-2xl font-semibold text-[#F5F2EF]">
                {persona.name}
              </h2>
              <p className="mt-1 text-xs text-[#A8A29E]">
                {muted
                  ? "Microphone muted"
                  : currentPhase === "talking"
                  ? "Speaking..."
                  : currentPhase === "thinking"
                  ? "Thinking..."
                  : "Listening..."}
              </p>

              {/* Live Caption Pill */}
              <motion.div
                key={currentPhase}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 max-w-md rounded-2xl border border-white/[0.07] bg-[#161616] px-5 py-3.5 shadow-xl"
              >
                <p className="text-sm leading-relaxed text-[#F5F2EF]">
                  {CALL_CAPTIONS[currentPhase]}
                </p>
              </motion.div>
            </div>

            {/* Bottom Controls */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                className={cn(
                  "flex h-13 w-13 items-center justify-center rounded-full border transition",
                  muted
                    ? "border-white bg-white text-[#141414]"
                    : "border-white/10 bg-[#181818] text-[#F5F2EF] hover:bg-white/10"
                )}
              >
                {muted ? (
                  <MicOff className="h-5 w-5" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSpeaker((s) => !s)}
                aria-label="Toggle speaker"
                className={cn(
                  "flex h-13 w-13 items-center justify-center rounded-full border transition",
                  speaker
                    ? "border-white/10 bg-[#181818] text-[#F5F2EF] hover:bg-white/10"
                    : "border-white/5 bg-transparent text-[#A8A29E]"
                )}
              >
                <Volume2 className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setCallStatus("none")}
                aria-label="End voice call"
                className="flex h-13 w-16 items-center justify-center rounded-full bg-[#EF4444] text-white transition hover:bg-[#DC2626]"
              >
                <PhoneOff className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimized Floating Live Orb Pill (floating bottom-right, circular video) */}
      <AnimatePresence>
        {callStatus === "minimized" && (
          <motion.div
            key="minimized-call-orb"
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            className="fixed right-4 bottom-20 z-40 flex items-center gap-2.5 rounded-full border border-white/10 bg-[#181818]/95 py-1.5 pr-2 pl-2 text-[#F5F2EF] shadow-2xl backdrop-blur-md sm:right-6 sm:bottom-24"
          >
            <button
              type="button"
              onClick={() => setCallStatus("active")}
              className="flex items-center gap-2 text-left"
              aria-label={`Return to call with ${persona.name}`}
            >
              <PersonaAvatar
                persona={persona}
                state="talking"
                size="md"
              />
              <div className="pr-1">
                <p className="text-xs font-semibold leading-none">
                  {persona.name}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4ADE80]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22C55E]" />
                  LIVE • {mins}:{secs}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCallStatus("active")}
              aria-label="Expand call"
              className="rounded-full bg-white/[0.08] p-1.5 text-[#F5F2EF] hover:bg-white/15"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCallStatus("none")}
              aria-label="End call"
              className="rounded-full bg-[#EF4444] p-1.5 text-white hover:bg-[#DC2626]"
            >
              <PhoneOff className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
