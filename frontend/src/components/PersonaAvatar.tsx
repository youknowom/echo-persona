"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AvatarState, Persona } from "@/types/persona";
import { cn } from "@/lib/utils";

interface PersonaAvatarProps {
  persona: Persona;
  state?: AvatarState;
  size?: "xs" | "sm" | "md" | "list" | "header" | "mobileHeader" | "studio" | "lg" | "xl";
  showPresence?: boolean;
  className?: string;
}

type VideoKey = "idle" | "talking" | "happy" | "listening";

const VIDEO_SOURCES: Record<VideoKey, string> = {
  idle: "/avatar/avatar-idle.mp4",
  talking: "/avatar/avatar-talking.mp4",
  happy: "/avatar/avatar-happy.mp4",
  listening: "/avatar/avatar-listening.mp4",
};

const SIZE_MAP = {
  xs: "h-7 w-7",
  sm: "h-8 w-8",
  md: "h-10 w-10",
  list: "h-10 w-10",
  header: "h-9 w-9",
  mobileHeader: "h-11 w-11",
  studio: "h-24 w-24",
  lg: "h-24 w-24",
  xl: "h-[min(240px,34vh)] w-[min(240px,34vh)]",
};

const DOT_SIZE_MAP = {
  xs: "h-2 w-2 right-0 bottom-0",
  sm: "h-2 w-2 right-0 bottom-0",
  md: "h-2.5 w-2.5 right-[1px] bottom-[1px]",
  list: "h-2.5 w-2.5 right-[1px] bottom-[1px]",
  header: "h-2 w-2 right-[1px] bottom-[1px]",
  mobileHeader: "h-[11px] w-[11px] right-0 bottom-0 ring-2 ring-[#141414]",
  studio: "h-2.5 w-2.5 right-[9%] bottom-[9%]",
  lg: "h-2.5 w-2.5 right-[9%] bottom-[9%]",
  xl: "h-3 w-3 right-[11%] bottom-[11%]",
};

export function PersonaAvatar({
  persona,
  state = "idle",
  size = "md",
  showPresence = true,
  className,
}: PersonaAvatarProps) {
  const { accentColor, name, relationship, avatarUrl, appearance } = persona;
  const isMemorial = relationship === "memorial";
  const effectiveState: AvatarState =
    isMemorial && state === "happy" ? "idle" : state;

  const isLarge = size === "lg" || size === "xl" || size === "studio";
  const shouldShowDot = showPresence && !isMemorial;
  const usesVideoLoops = avatarUrl === "/avatar/portrait.png";

  const activeVideoKey: VideoKey =
    effectiveState === "thinking" ? "idle" : effectiveState;

  const videoRefs = useRef<Record<VideoKey, HTMLVideoElement | null>>({
    idle: null,
    talking: null,
    happy: null,
    listening: null,
  });

  const [videoErrors, setVideoErrors] = useState<Record<VideoKey, boolean>>({
    idle: false,
    talking: false,
    happy: false,
    listening: false,
  });
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const imgError = failedAvatarUrl === avatarUrl;
  const setImgError = (hasErr: boolean) => setFailedAvatarUrl(hasErr ? avatarUrl : null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!usesVideoLoops || prefersReducedMotion) return;
    (Object.keys(VIDEO_SOURCES) as VideoKey[]).forEach((key) => {
      const el = videoRefs.current[key];
      if (!el) return;
      if (key === activeVideoKey && !videoErrors[key]) {
        const playPromise = el.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      } else {
        el.pause();
      }
    });
  }, [usesVideoLoops, activeVideoKey, prefersReducedMotion, videoErrors]);

  const activeHasError = videoErrors[activeVideoKey];

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        SIZE_MAP[size],
        className
      )}
    >
      {/* Subtle Ambient Glow for Large / Call Avatars */}
      {isLarge && (
        <motion.div
          animate={{
            opacity:
              effectiveState === "talking" ? [0.24, 0.4, 0.24] : [0.12, 0.22, 0.12],
          }}
          transition={{
            type: "tween",
            duration: effectiveState === "talking" ? 0.8 : 3.4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -inset-4 rounded-full blur-2xl"
          style={{ backgroundColor: accentColor }}
        />
      )}

      {/* Listening: expanding ripple rings */}
      {effectiveState === "listening" && !prefersReducedMotion && (
        <>
          <motion.span
            initial={{ scale: 0.98, opacity: 0.55 }}
            animate={{ scale: 1.32, opacity: 0 }}
            transition={{
              type: "tween",
              duration: 1.5,
              repeat: Infinity,
              ease: "easeOut",
            }}
            className="pointer-events-none absolute inset-0 rounded-full border"
            style={{ borderColor: accentColor }}
          />
          <motion.span
            initial={{ scale: 0.98, opacity: 0.4 }}
            animate={{ scale: 1.32, opacity: 0 }}
            transition={{
              type: "tween",
              duration: 1.5,
              repeat: Infinity,
              ease: "easeOut",
              delay: 0.75,
            }}
            className="pointer-events-none absolute inset-0 rounded-full border"
            style={{ borderColor: accentColor }}
          />
        </>
      )}

      {/* 1px Hairline Aura Ring (no thick sticker ring) */}
      <motion.span
        animate={
          prefersReducedMotion
            ? { opacity: 0.4 }
            : effectiveState === "talking"
            ? { scale: [1, 1.03, 1], opacity: [0.6, 0.95, 0.6] }
            : effectiveState === "thinking"
            ? { scale: [1, 1.01, 1], opacity: [0.25, 0.4, 0.25] }
            : { scale: [1, 1.015, 1], opacity: [0.35, 0.55, 0.35] }
        }
        transition={{
          type: "tween",
          duration:
            effectiveState === "talking"
              ? 0.7
              : effectiveState === "thinking"
              ? 4.4
              : 3.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute inset-0 rounded-full border"
        style={{
          borderColor: `${accentColor}AA`,
          boxShadow: `0 0 12px ${accentColor}26`,
        }}
      />

      {/* Thinking: 3 soft dots above avatar */}
      {effectiveState === "thinking" && isLarge && !prefersReducedMotion && (
        <div className="absolute -top-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-[#1E1E22] px-2 py-0.5 shadow-lg">
          {[0, 0.16, 0.32].map((delay, i) => (
            <motion.span
              key={i}
              animate={{ y: [0, -2.5, 0] }}
              transition={{
                type: "tween",
                duration: 0.7,
                repeat: Infinity,
                delay,
              }}
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          ))}
        </div>
      )}

      {/* Circular Cropped Container with subtle idle breathe <= 1.02 */}
      <motion.div
        animate={
          prefersReducedMotion
            ? { rotate: 0, scale: 1, y: 0 }
            : effectiveState === "thinking"
            ? { rotate: -2, scale: 1, y: 0 }
            : effectiveState === "talking" && !usesVideoLoops
            ? { y: [0, -1.5, 0], scale: [1, 1.02, 1], rotate: 0 }
            : effectiveState === "happy" && !usesVideoLoops
            ? { y: [0, -3, 0], scale: [1, 1.03, 1], rotate: 0 }
            : { scale: [1, 1.018, 1], rotate: 0, y: 0 }
        }
        transition={{
          type: "tween",
          duration:
            effectiveState === "talking"
              ? 0.55
              : effectiveState === "happy"
              ? 0.65
              : 3.4,
          repeat: effectiveState === "thinking" ? 0 : Infinity,
          ease: "easeInOut",
        }}
        className="relative h-full w-full overflow-hidden rounded-full bg-[#1E1E22]"
      >
        {/* Video Loop System (Aarohi / video-enabled persona) */}
        {usesVideoLoops ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/avatar/portrait.png"
              alt={`${name} portrait`}
              className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
            />
            {!prefersReducedMotion &&
              !activeHasError &&
              (Object.keys(VIDEO_SOURCES) as VideoKey[]).map((key) => {
                const isActive = key === activeVideoKey;
                return (
                  <video
                    key={key}
                    ref={(el) => {
                      videoRefs.current[key] = el;
                    }}
                    src={VIDEO_SOURCES[key]}
                    poster="/avatar/portrait.png"
                    muted
                    loop
                    playsInline
                    preload="auto"
                    onError={() =>
                      setVideoErrors((prev) => ({ ...prev, [key]: true }))
                    }
                    aria-hidden={!isActive}
                    className={cn(
                      "absolute inset-0 h-full w-full object-cover object-[center_20%] transition-opacity duration-250 ease-out",
                      isActive ? "opacity-100" : "pointer-events-none opacity-0"
                    )}
                  />
                );
              })}
          </>
        ) : avatarUrl && !imgError ? (
          /* Unique Per-Persona Portrait Image + Subtle Natural Blink Overlay */
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl}
              alt={`${name} portrait`}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover object-[center_20%]"
            />
            {!prefersReducedMotion && (
              <motion.div
                animate={{ opacity: [0, 0, 0.18, 0, 0] }}
                transition={{
                  type: "tween",
                  duration: 3.4,
                  repeat: Infinity,
                  times: [0, 0.47, 0.5, 0.53, 1],
                }}
                className="pointer-events-none absolute inset-x-0 top-[28%] h-[16%] bg-gradient-to-b from-transparent via-[#101012]/70 to-transparent"
              />
            )}
          </>
        ) : (
          /* Clean Monogram Fallback */
          <div
            className="flex h-full w-full items-center justify-center font-semibold text-[#F5F5F7]"
            style={{
              background: `radial-gradient(circle at 35% 25%, ${accentColor}55, ${appearance.outfitColor} 80%)`,
            }}
          >
            <span className={isLarge ? "text-3xl" : "text-sm"}>
              {name
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
          </div>
        )}
      </motion.div>

      {/* Small Presence Dot attached directly on the ring (hidden for Memorial) */}
      {shouldShowDot && (
        <span
          className={cn(
            "absolute z-10 rounded-full bg-[#34C77B] ring-2 ring-[#101012]",
            DOT_SIZE_MAP[size]
          )}
        />
      )}
    </div>
  );
}
