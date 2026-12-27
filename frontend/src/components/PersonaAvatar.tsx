"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AvatarState, Persona } from "@/types/persona";
import { cn } from "@/lib/utils";

interface PersonaAvatarProps {
  persona: Persona;
  state?: AvatarState;
  size?: "xs" | "sm" | "md" | "list" | "header" | "studio" | "lg" | "xl";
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
  xs: "h-9 w-9",
  sm: "h-11 w-11",
  md: "h-14 w-14",
  list: "h-14 w-14",
  header: "h-16 w-16",
  studio: "h-40 w-40",
  lg: "h-[208px] w-[208px]",
  xl: "h-[min(420px,55vh)] w-[min(420px,55vh)]",
};

const DOT_SIZE_MAP = {
  xs: "h-2 w-2 right-0 bottom-0",
  sm: "h-2.5 w-2.5 right-0 bottom-0",
  md: "h-3 w-3 right-0.5 bottom-0.5",
  list: "h-3 w-3 right-0.5 bottom-0.5",
  header: "h-3 w-3 right-0.5 bottom-0.5",
  studio: "h-3.5 w-3.5 right-2.5 bottom-2.5",
  lg: "h-4 w-4 right-3.5 bottom-3.5",
  xl: "h-5 w-5 right-6 bottom-6",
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
  const [imgError, setImgError] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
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
      {/* Radial Ambient Backdrop for Panel / Call / Studio */}
      {isLarge && (
        <motion.div
          animate={{
            opacity:
              effectiveState === "talking" ? [0.3, 0.5, 0.3] : [0.16, 0.28, 0.16],
            scale: effectiveState === "talking" ? [0.98, 1.06, 0.98] : [0.96, 1.02, 0.96],
          }}
          transition={{
            type: "tween",
            duration: effectiveState === "talking" ? 0.85 : 3.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -inset-5 rounded-full blur-2xl"
          style={{ backgroundColor: accentColor }}
        />
      )}

      {/* Listening: expanding ripple rings */}
      {effectiveState === "listening" && !prefersReducedMotion && (
        <>
          <motion.span
            initial={{ scale: 0.96, opacity: 0.65 }}
            animate={{ scale: 1.38, opacity: 0 }}
            transition={{
              type: "tween",
              duration: 1.5,
              repeat: Infinity,
              ease: "easeOut",
            }}
            className="pointer-events-none absolute inset-0 rounded-full border-2"
            style={{ borderColor: accentColor }}
          />
          <motion.span
            initial={{ scale: 0.96, opacity: 0.45 }}
            animate={{ scale: 1.38, opacity: 0 }}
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

      {/* 2px Gradient Aura Ring */}
      <motion.span
        animate={
          prefersReducedMotion
            ? { opacity: 0.45 }
            : effectiveState === "talking"
            ? { scale: [1, 1.05, 1], opacity: [0.65, 1, 0.65] }
            : effectiveState === "thinking"
            ? { scale: [1, 1.02, 1], opacity: [0.22, 0.36, 0.22] }
            : { scale: [1, 1.025, 1], opacity: [0.35, 0.55, 0.35] }
        }
        transition={{
          type: "tween",
          duration:
            effectiveState === "talking"
              ? 0.7
              : effectiveState === "thinking"
              ? 4.6
              : 3.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute -inset-[3px] rounded-full"
        style={{
          background: `linear-gradient(135deg, ${accentColor}, rgba(245,245,247,0.35), ${accentColor})`,
          padding: "2px",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />

      {/* Thinking: 3 soft dots above avatar */}
      {effectiveState === "thinking" && isLarge && !prefersReducedMotion && (
        <div className="absolute -top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-[#1E1E22] px-2.5 py-1 shadow-lg">
          {[0, 0.16, 0.32].map((delay, i) => (
            <motion.span
              key={i}
              animate={{ y: [0, -3, 0] }}
              transition={{
                type: "tween",
                duration: 0.75,
                repeat: Infinity,
                delay,
              }}
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          ))}
        </div>
      )}

      {/* Circular Cropped Container */}
      <motion.div
        animate={
          prefersReducedMotion
            ? { rotate: 0, scale: 1, y: 0 }
            : effectiveState === "thinking"
            ? { rotate: -2, scale: 1, y: 0 }
            : effectiveState === "talking" && !usesVideoLoops
            ? { y: [0, -2, 0], scale: [1, 1.02, 1], rotate: 0 }
            : effectiveState === "happy" && !usesVideoLoops
            ? { y: [0, -4, 0], scale: [1, 1.04, 1], rotate: 0 }
            : { rotate: 0, scale: 1, y: 0 }
        }
        transition={{
          type: "tween",
          duration: effectiveState === "talking" ? 0.55 : 0.3,
          repeat:
            !usesVideoLoops &&
            (effectiveState === "talking" || effectiveState === "happy")
              ? Infinity
              : 0,
          ease: "easeInOut",
        }}
        className="relative h-full w-full overflow-hidden rounded-full bg-[#1E1E22] ring-1 ring-white/10"
      >
        {/* Video Loop System (for Aarohi / video-enabled avatar) */}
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
          /* Unique Per-Persona Portrait Image */
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={avatarUrl}
            alt={`${name} portrait`}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-[center_20%]"
          />
        ) : (
          /* Clean Monogram + Gradient Fallback if image unavailable */
          <div
            className="flex h-full w-full items-center justify-center font-semibold text-[#F5F5F7]"
            style={{
              background: `radial-gradient(circle at 35% 25%, ${accentColor}66, ${appearance.outfitColor} 80%)`,
            }}
          >
            <span className={isLarge ? "text-4xl" : "text-sm"}>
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

      {/* Small Presence Dot with Surface-Coloured Ring (hidden for Memorial) */}
      {shouldShowDot && (
        <span
          className={cn(
            "absolute z-10 rounded-full bg-[#30D158] ring-2 ring-[#101012]",
            DOT_SIZE_MAP[size]
          )}
        />
      )}
    </div>
  );
}
