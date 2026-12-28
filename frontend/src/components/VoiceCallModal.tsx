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
  Video,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { AvatarState } from "@/types/persona";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const CALL_CAPTIONS: Record<"listening" | "thinking" | "talking", string> = {
  listening: "“...haan, aaj kaafi lamba din tha, bas tumse baat karni thi.”",
  thinking: "Recalling recent conversations & pinned memories…",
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
  const activeCall = useEchoStore((s) => s.activeCall);
  const setCallStatus = useEchoStore((s) => s.setCallStatus);
  const endVoiceCall = useEchoStore((s) => s.endVoiceCall);
  const addToast = useEchoStore((s) => s.addToast);

  const persona = personas.find((p) => p.id === activePersonaId) ?? personas[0];

  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [cycleIndex, setCycleIndex] = useState(0);

  useEffect(() => {
    if (callStatus === "none") {
      return;
    }
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      clearInterval(interval);
      setSeconds(0);
      setCycleIndex(0);
    };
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

  if (!persona) return null;

  return (
    <>
      {/* Fullscreen Live Voice Call (fits 640px / 720px / 839px heights cleanly) */}
      <AnimatePresence>
        {callStatus === "active" && (
          <motion.div
            key="fullscreen-call"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto bg-[#0B0B0E]/90 px-6 pt-16 pb-8 text-[#F5F5F7] backdrop-blur-2xl"
            style={{
              backgroundImage: `radial-gradient(ellipse 65% 50% at 50% 42%, ${persona.accentColor}26 0%, transparent 70%)`,
            }}
          >
            {/* Minimize 36px circle pinned top-left with 20px inset */}
            <Button
              variant="outline"
              size="icon-circle"
              onClick={() => setCallStatus("minimized")}
              aria-label="Minimize call"
              title="Minimize call"
              className="fixed top-5 left-5 z-10 h-9 w-9"
            >
              <Minimize2 className="h-4 w-4" />
            </Button>

            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <PersonaAvatar
                persona={persona}
                state={avatarState}
                size="xl"
              />

              <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-[#F5F5F7]">
                {persona.name}
              </h2>

              {/* Status Pill below the name */}
              <Badge
                variant="secondary"
                className="glass-pill mt-1.5 gap-2 px-3 py-1 text-[12px] font-medium text-[#F5F5F7]/85"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#34C77B]" />
                <span>
                  {activeCall?.provider === "mock"
                    ? "Mock audio session (LiveKit pending)"
                    : muted
                    ? "Muted"
                    : currentPhase === "talking"
                    ? "Speaking…"
                    : currentPhase === "thinking"
                    ? "Thinking…"
                    : "Listening…"}
                </span>
                <span className="text-[#F5F5F7]/35">•</span>
                <span className="font-mono tabular-nums">
                  {mins}:{secs}
                </span>
              </Badge>

              {/* Live Caption Pill */}
              <motion.div
                key={currentPhase}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="glass-pill mt-3.5 max-w-md rounded-2xl px-4 py-2.5"
              >
                <p className="text-[13px] leading-relaxed text-[#F5F5F7]/90">
                  {CALL_CAPTIONS[currentPhase]}
                </p>
              </motion.div>
            </div>

            {/* Bottom Controls Row (32px bottom safe margin via pb-8) */}
            <div className="mt-4 flex shrink-0 items-center gap-3">
              <Button
                variant="outline"
                size="icon-circle"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                className={cn(
                  "h-11 w-11",
                  muted &&
                    "border-white bg-white text-[#101012] hover:bg-white/90 hover:text-[#101012]"
                )}
              >
                {muted ? (
                  <MicOff className="h-4.5 w-4.5" />
                ) : (
                  <Mic className="h-4.5 w-4.5" />
                )}
              </Button>

              <Button
                variant="outline"
                size="icon-circle"
                onClick={() => setSpeaker((s) => !s)}
                aria-label="Toggle speaker"
                className={cn(
                  "h-11 w-11",
                  !speaker &&
                    "border-white/[0.06] bg-transparent text-[#F5F5F7]/45"
                )}
              >
                <Volume2 className="h-4.5 w-4.5" />
              </Button>

              <Button
                variant="outline"
                size="icon-circle"
                onClick={() => addToast("Video calls coming soon")}
                aria-label="Video call"
                className="h-11 w-11"
              >
                <Video className="h-4.5 w-4.5" />
              </Button>

              <Button
                onClick={() => void endVoiceCall(seconds)}
                aria-label="End voice call"
                className="h-11 w-14 rounded-full bg-[#DC2626] text-white hover:bg-[#B91C1C]"
              >
                <PhoneOff className="h-4.5 w-4.5" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimized Floating Live Orb Pill (bottom-right) */}
      <AnimatePresence>
        {callStatus === "minimized" && (
          <motion.div
            key="minimized-call-orb"
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.2 }}
            className="glass-pill fixed right-4 bottom-20 z-40 flex items-center gap-2.5 rounded-full py-1.5 pr-2 pl-2 text-[#F5F5F7] sm:right-6 sm:bottom-24"
          >
            <button
              type="button"
              onClick={() => setCallStatus("active")}
              className="flex items-center gap-2.5 text-left"
              aria-label={`Return to call with ${persona.name}`}
            >
              <PersonaAvatar persona={persona} state="talking" size="sm" />
              <div className="pr-1">
                <p className="text-[13px] font-semibold leading-none">
                  {persona.name}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[#34C77B]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#34C77B]" />
                  LIVE • {mins}:{secs}
                </span>
              </div>
            </button>

            <Button
              variant="ghost"
              size="icon-circle"
              onClick={() => setCallStatus("active")}
              aria-label="Expand call"
              className="h-8 w-8 bg-white/[0.08] text-[#F5F5F7] hover:bg-white/15"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>

            <Button
              size="icon-circle"
              onClick={() => void endVoiceCall(seconds)}
              aria-label="End call"
              className="h-8 w-8 bg-[#DC2626] text-white hover:bg-[#B91C1C]"
            >
              <PhoneOff className="h-3.5 w-3.5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
