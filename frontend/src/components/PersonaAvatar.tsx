"use client";

import { useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AvatarState, Persona } from "@/types/persona";
import { cn } from "@/lib/utils";

interface PersonaAvatarProps {
  persona: Persona;
  state?: AvatarState;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showPresence?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: "h-7 w-7",
  sm: "h-11 w-11",
  md: "h-12 w-12",
  lg: "h-[136px] w-[136px]",
  xl: "h-[168px] w-[168px]",
};

const DOT_SIZE_MAP = {
  xs: "h-1.5 w-1.5 right-0 bottom-0",
  sm: "h-2 w-2 right-0.5 bottom-0.5",
  md: "h-2 w-2 right-0.5 bottom-0.5",
  lg: "h-2.5 w-2.5 right-2.5 bottom-2.5",
  xl: "h-3 w-3 right-3.5 bottom-3.5",
};

export function PersonaAvatar({
  persona,
  state = "idle",
  size = "md",
  showPresence = true,
  className,
}: PersonaAvatarProps) {
  const uid = useId().replace(/:/g, "");
  const { appearance, accentColor, name, relationship } = persona;
  const isMemorial = relationship === "memorial";
  const effectiveState: AvatarState =
    isMemorial && state === "happy" ? "idle" : state;

  const isLarge = size === "lg" || size === "xl";
  const showDetailOverlays = size !== "xs";
  const shouldShowDot = showPresence && !isMemorial;

  const skinGradId = `skin-${uid}`;
  const bgGradId = `bg-${uid}`;
  const hairGradId = `hair-${uid}`;
  const outfitGradId = `outfit-${uid}`;
  const blushGradId = `blush-${uid}`;

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        SIZE_MAP[size],
        className
      )}
    >
      {/* Soft ambient glow behind lg/xl */}
      {isLarge && (
        <motion.div
          animate={{
            opacity: effectiveState === "talking" ? [0.28, 0.48, 0.28] : [0.16, 0.26, 0.16],
            scale: effectiveState === "talking" ? [0.98, 1.06, 0.98] : [0.96, 1.02, 0.96],
          }}
          transition={{
            type: "tween",
            duration: effectiveState === "talking" ? 0.9 : 3.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -inset-4 rounded-full blur-2xl"
          style={{ backgroundColor: accentColor }}
        />
      )}

      {/* Listening: expanding ripple rings */}
      {effectiveState === "listening" && (
        <>
          <motion.span
            initial={{ scale: 0.96, opacity: 0.65 }}
            animate={{ scale: 1.44, opacity: 0 }}
            transition={{ type: "tween", duration: 1.5, repeat: Infinity, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 rounded-full border-2"
            style={{ borderColor: accentColor }}
          />
          <motion.span
            initial={{ scale: 0.96, opacity: 0.45 }}
            animate={{ scale: 1.44, opacity: 0 }}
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

      {/* Thinking: rotating dashed ring; else aura ring */}
      {effectiveState === "thinking" ? (
        <motion.svg
          viewBox="0 0 100 100"
          animate={{ rotate: 360 }}
          transition={{ type: "tween", duration: 3, repeat: Infinity, ease: "linear" }}
          className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)]"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={accentColor}
            strokeWidth="2.2"
            strokeDasharray="9 7"
            strokeLinecap="round"
            opacity="0.88"
          />
        </motion.svg>
      ) : (
        <motion.span
          animate={
            effectiveState === "talking"
              ? { scale: [1, 1.07, 1], opacity: [0.5, 0.9, 0.5] }
              : effectiveState === "happy"
              ? { scale: [1, 1.08, 1], opacity: [0.6, 0.95, 0.6] }
              : { scale: [1, 1.025, 1], opacity: [0.28, 0.44, 0.28] }
          }
          transition={{
            type: "tween",
            duration: effectiveState === "talking" ? 0.65 : 3.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -inset-0.5 rounded-full"
          style={{
            boxShadow: `0 0 0 2px ${accentColor}, 0 0 14px ${accentColor}35`,
          }}
        />
      )}

      {/* Happy: sparkles burst — cleanly unmounts when leaving Happy */}
      <AnimatePresence>
        {effectiveState === "happy" && showDetailOverlays && (
          <motion.div
            key="happy-sparkles"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none absolute inset-0 z-20"
          >
            {[
              { x: -24, y: -26, char: "✦", delay: 0 },
              { x: 24, y: -22, char: "♥", delay: 0.08 },
              { x: -22, y: 18, char: "♥", delay: 0.15 },
              { x: 24, y: 16, char: "✦", delay: 0.2 },
            ].map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, scale: 0.5, x: 0, y: 0 }}
                animate={{
                  opacity: [0, 1, 0],
                  scale: [0.6, 1.1, 0.85],
                  x: p.x,
                  y: p.y,
                }}
                transition={{
                  type: "tween",
                  duration: 1.2,
                  delay: p.delay,
                  repeat: Infinity,
                  repeatDelay: 0.35,
                }}
                className="absolute top-1/2 left-1/2 text-xs"
                style={{ color: accentColor }}
              >
                {p.char}
              </motion.span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Circular Illustrated Portrait with Tween Animations (zero spring multi-keyframe crashes) */}
      <motion.div
        animate={
          effectiveState === "idle"
            ? { scale: [1, 1.02, 1], y: [0, -1.5, 0], rotate: 0 }
            : effectiveState === "thinking"
            ? { rotate: [-4, 4, -4], scale: 1, y: 0 }
            : effectiveState === "talking"
            ? { y: [0, -2, 0.5, -1.5, 0], scale: [1, 1.015, 1], rotate: 0 }
            : effectiveState === "listening"
            ? { scale: 1.05, y: 1, rotate: 0 }
            : { scale: [1, 1.06, 0.99, 1.03, 1], y: [0, -4, 0], rotate: 0 }
        }
        transition={
          effectiveState === "listening"
            ? { type: "spring", stiffness: 260, damping: 22 }
            : {
                type: "tween",
                duration:
                  effectiveState === "talking"
                    ? 0.55
                    : effectiveState === "thinking"
                    ? 1.9
                    : effectiveState === "happy"
                    ? 0.75
                    : 3.6,
                repeat: effectiveState === "happy" ? 1 : Infinity,
                ease: "easeInOut",
              }
        }
        className="relative h-full w-full overflow-hidden rounded-full ring-1 ring-white/15"
      >
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full"
          role="img"
          aria-label={`${name} portrait (${effectiveState})`}
        >
          <defs>
            <radialGradient id={bgGradId} cx="50%" cy="32%" r="72%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.45" />
              <stop offset="55%" stopColor="#262126" />
              <stop offset="100%" stopColor="#141416" />
            </radialGradient>

            <radialGradient id={skinGradId} cx="46%" cy="38%" r="62%">
              <stop offset="0%" stopColor={appearance.skinTone} />
              <stop offset="72%" stopColor={appearance.skinTone} stopOpacity="0.92" />
              <stop offset="100%" stopColor="#9C6B53" stopOpacity="0.95" />
            </radialGradient>

            <linearGradient id={hairGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={appearance.hairColor} />
              <stop offset="50%" stopColor={appearance.hairColor} stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0D0B0D" />
            </linearGradient>

            <linearGradient id={outfitGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={appearance.outfitColor} />
              <stop offset="100%" stopColor="#161418" />
            </linearGradient>

            <radialGradient id={blushGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.42" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Warm Gradient Backdrop */}
          <rect width="120" height="120" fill={`url(#${bgGradId})`} />

          {/* Back Hair Volume */}
          {appearance.hairStyle === "long-wavy" && (
            <motion.path
              d="M24 54 C19 76, 17 104, 26 122 L94 122 C103 104, 101 76, 96 54 C91 22, 29 22, 24 54 Z"
              fill={`url(#${hairGradId})`}
              animate={
                effectiveState === "idle" ? { skewX: [-0.7, 0.7, -0.7] } : undefined
              }
              transition={{ type: "tween", duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
          {appearance.hairStyle === "bob" && (
            <path
              d="M26 52 C22 72, 25 88, 36 92 L84 92 C95 88, 98 72, 94 52 C90 22, 30 22, 26 52 Z"
              fill={`url(#${hairGradId})`}
            />
          )}

          {/* Detailed Outfit / Knitwear Shoulders */}
          <path
            d="M16 122 C20 92, 38 86, 60 86 C82 86, 100 92, 104 122 Z"
            fill={`url(#${outfitGradId})`}
          />
          {/* Collar / Neckline Detail */}
          <path
            d="M42 87 Q60 98 78 87"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Neck + Soft Chin Shadow */}
          <rect
            x="51"
            y="71"
            width="18"
            height="20"
            rx="8"
            fill={`url(#${skinGradId})`}
          />
          <ellipse cx="60" cy="76" rx="10" ry="4" fill="rgba(0,0,0,0.18)" />

          {/* Ears */}
          <ellipse cx="34" cy="57" rx="4.5" ry="6.5" fill={`url(#${skinGradId})`} />
          <ellipse cx="86" cy="57" rx="4.5" ry="6.5" fill={`url(#${skinGradId})`} />

          {/* Gold Hoop Earrings */}
          {appearance.accessory === "earrings" && (
            <g fill="none" stroke="#FBBF24" strokeWidth="1.8">
              <circle cx="33.5" cy="64" r="3" />
              <circle cx="86.5" cy="64" r="3" />
            </g>
          )}

          {/* Head Shape (Soft Oval) */}
          <path
            d="M35 50 C35 28, 85 28, 85 50 C85 71, 74 82, 60 82 C46 82, 35 71, 35 50 Z"
            fill={`url(#${skinGradId})`}
          />

          {/* Soft Cheek Blush */}
          <ellipse cx="44" cy="62" rx="7" ry="4" fill={`url(#${blushGradId})`} />
          <ellipse cx="76" cy="62" rx="7" ry="4" fill={`url(#${blushGradId})`} />

          {/* Soft Nose Shading */}
          <path
            d="M60 52 C59.5 58, 58 61, 60 62 C62 62, 62.5 60.5, 62 59.5"
            fill="none"
            stroke="rgba(120,65,45,0.38)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Glossy Eyes + Lashes + Dual Catchlights */}
          <motion.g
            animate={
              effectiveState === "thinking"
                ? { x: 2.5, y: -2 }
                : effectiveState === "listening"
                ? { y: -0.6 }
                : { x: 0, y: 0 }
            }
            transition={{ type: "tween", duration: 0.3 }}
          >
            {/* Left Eye */}
            <g>
              <ellipse cx="48" cy="53" rx="5.2" ry="3.8" fill="#FAF8F6" />
              <circle cx="48.3" cy="53" r="3.1" fill={appearance.eyeColor} />
              <circle cx="48.3" cy="53" r="1.6" fill="#0B0A0C" />
              <circle cx="49.4" cy="51.8" r="1" fill="#FFFFFF" />
              <circle cx="47.2" cy="54" r="0.5" fill="#FFFFFF" opacity="0.8" />
              <path
                d="M42.5 51.8 Q48 48.2 53.5 51.8"
                fill="none"
                stroke="#181216"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>

            {/* Right Eye */}
            <g>
              <ellipse cx="72" cy="53" rx="5.2" ry="3.8" fill="#FAF8F6" />
              <circle cx="71.7" cy="53" r="3.1" fill={appearance.eyeColor} />
              <circle cx="71.7" cy="53" r="1.6" fill="#0B0A0C" />
              <circle cx="72.8" cy="51.8" r="1" fill="#FFFFFF" />
              <circle cx="70.6" cy="54" r="0.5" fill="#FFFFFF" opacity="0.8" />
              <path
                d="M66.5 51.8 Q72 48.2 77.5 51.8"
                fill="none"
                stroke="#181216"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>

            {/* Natural Blinking Eyelids (tween only) */}
            <motion.rect
              x="42"
              y="48"
              width="12.5"
              height="9"
              rx="4"
              fill={appearance.skinTone}
              animate={{
                scaleY: effectiveState === "happy" ? 0.35 : [0, 0, 1, 0, 0],
              }}
              transition={{
                type: "tween",
                duration: 4.5,
                repeat: Infinity,
                times: [0, 0.47, 0.5, 0.53, 1],
              }}
              style={{ transformOrigin: "48px 49px" }}
            />
            <motion.rect
              x="65.5"
              y="48"
              width="12.5"
              height="9"
              rx="4"
              fill={appearance.skinTone}
              animate={{
                scaleY: effectiveState === "happy" ? 0.35 : [0, 0, 1, 0, 0],
              }}
              transition={{
                type: "tween",
                duration: 4.5,
                repeat: Infinity,
                times: [0, 0.47, 0.5, 0.53, 1],
              }}
              style={{ transformOrigin: "72px 49px" }}
            />
          </motion.g>

          {/* Expressive Eyebrows */}
          <path
            d="M42 45.5 Q48 43 53.5 45"
            fill="none"
            stroke={appearance.hairColor}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M66.5 45 Q72 43 78 45.5"
            fill="none"
            stroke={appearance.hairColor}
            strokeWidth="1.7"
            strokeLinecap="round"
          />

          {/* Glasses */}
          {appearance.accessory === "glasses" && (
            <g
              stroke="rgba(245,242,239,0.75)"
              strokeWidth="1.4"
              fill="rgba(255,255,255,0.06)"
            >
              <circle cx="48" cy="53" r="7.5" />
              <circle cx="72" cy="53" r="7.5" />
              <line x1="55.5" y1="53" x2="64.5" y2="53" />
            </g>
          )}

          {/* Natural Shaded Lips / State-Driven Mouth */}
          {effectiveState === "talking" ? (
            <g>
              <motion.ellipse
                cx="60"
                cy="69.5"
                rx="5"
                fill="#7F2936"
                animate={{ ry: [1.4, 3.8, 1.8, 3.4, 1.4] }}
                transition={{ type: "tween", duration: 0.45, repeat: Infinity }}
              />
              <path
                d="M54 68.5 Q60 66.5 66 68.5"
                fill="none"
                stroke="#B85D6B"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          ) : effectiveState === "thinking" ? (
            <path
              d="M55 69.5 Q60 68.5 65 69.5"
              fill="none"
              stroke="#A3525E"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          ) : effectiveState === "happy" ? (
            <g>
              <path
                d="M52 67.5 Q60 75.5 68 67.5 Z"
                fill="#FAF8F6"
                stroke="#B85D6B"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g>
              <path
                d="M53.5 68.5 Q60 72.5 66.5 68.5"
                fill="none"
                stroke="#B85D6B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M56 70.8 Q60 72 64 70.8"
                fill="none"
                stroke="rgba(163,82,94,0.45)"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Front Hair Bangs + Highlight Strands */}
          {appearance.hairStyle === "long-wavy" && (
            <g>
              <path
                d="M32 49 C33 26, 48 19, 62 20 C76 20, 86 29, 87 49 C80 37, 68 34, 58 37 C46 40, 38 43, 32 49 Z"
                fill={`url(#${hairGradId})`}
              />
              <path
                d="M44 26 Q56 23 68 28"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>
          )}
          {appearance.hairStyle === "short-tousled" && (
            <g>
              <path
                d="M33 49 C31 27, 45 18, 62 19 C77 20, 87 29, 86 48 C80 39, 71 36, 61 38 C50 35, 40 40, 33 49 Z"
                fill={`url(#${hairGradId})`}
              />
              <path
                d="M47 25 Q60 22 72 27"
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          )}
          {appearance.hairStyle === "bob" && (
            <g>
              <path
                d="M33 49 C33 27, 47 20, 60 20 C73 20, 87 27, 87 49 C78 35, 42 35, 33 49 Z"
                fill={`url(#${hairGradId})`}
              />
              <path
                d="M44 27 Q60 23 76 27"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>
          )}
          {appearance.hairStyle === "silver-classic" && (
            <g>
              <path
                d="M34 47 C34 28, 47 21, 60 21 C73 21, 86 28, 86 47 C79 37, 69 34, 60 34 C51 34, 41 37, 34 47 Z"
                fill={`url(#${hairGradId})`}
              />
              <path
                d="M46 27 Q60 24 74 27"
                fill="none"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          )}
        </svg>

        {/* Talking: Sound-Wave Bars Overlay */}
        {effectiveState === "talking" && showDetailOverlays && (
          <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex items-end justify-center gap-0.5">
            {[0.6, 1, 0.75, 0.95, 0.55].map((mult, idx) => (
              <motion.span
                key={idx}
                animate={{ height: [3, 9 * mult, 4, 8 * mult, 3] }}
                transition={{
                  type: "tween",
                  duration: 0.45,
                  repeat: Infinity,
                  delay: idx * 0.07,
                }}
                className="w-[2px] rounded-full"
                style={{ backgroundColor: accentColor }}
              />
            ))}
          </div>
        )}
      </motion.div>

      {/* Thinking: 3 bouncing dots beside avatar */}
      {effectiveState === "thinking" && isLarge && (
        <div className="absolute -top-0.5 -right-2 z-20 flex items-center gap-1 rounded-full border border-white/10 bg-[#1C1C1F] px-2 py-1 shadow-lg">
          {[0, 0.15, 0.3].map((delay, i) => (
            <motion.span
              key={i}
              animate={{ y: [0, -3, 0] }}
              transition={{ type: "tween", duration: 0.7, repeat: Infinity, delay }}
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          ))}
        </div>
      )}

      {/* Small Presence Dot (never shown for Memorial personas) */}
      {shouldShowDot && (
        <span
          className={cn(
            "absolute z-10 rounded-full bg-[#22C55E] ring-2 ring-[#141414]",
            DOT_SIZE_MAP[size]
          )}
        />
      )}
    </div>
  );
}
