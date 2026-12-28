"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  Brain,
  ChevronDown,
  ShieldCheck,
  Mic,
  Pin,
  Download,
  Trash2,
  Menu,
  X,
  Check,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "register") => void;
}

const WAVE_BARS = [24, 48, 36, 76, 58, 86, 42, 68, 92, 54, 38, 72, 46, 62, 30, 50, 40, 28];

const PRICING_PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "/ month",
    desc: "Start building a private companion with core memory.",
    highlight: false,
    cta: "Start free",
    mode: "register" as const,
    features: [
      "150 messages / month",
      "15 voice minutes / month",
      "2 active personas",
      "10 MB memory storage",
      "5 file uploads",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$18",
    period: "/ month",
    desc: "For deep everyday archives, more personas, and longer context.",
    highlight: true,
    cta: "Choose Pro",
    mode: "register" as const,
    features: [
      "2,000 messages / month",
      "120 voice minutes / month",
      "10 active personas",
      "50 MB memory storage",
      "25 file uploads",
    ],
  },
];

function EchoLogoMark() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.12] bg-[#1C1A1C]">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4" fill="#E8A0B4" />
        <circle cx="12" cy="12" r="8" stroke="#E8A0B4" strokeOpacity="0.45" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoStep, setDemoStep] = useState(1);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [activeAvatarState, setActiveAvatarState] = useState<
    "idle" | "talking" | "happy" | "listening"
  >("idle");

  // Single-run gentle message arrival inside hero phone mockup
  useEffect(() => {
    const t1 = setTimeout(() => setDemoStep(2), 750);
    const t2 = setTimeout(() => setDemoStep(3), 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrolled(e.currentTarget.scrollTop > 24);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      onScroll={handleScroll}
      className="h-[100dvh] w-full overflow-x-hidden overflow-y-auto bg-[#0F0F11] text-[#F5F5F7]"
    >
      {/* Sticky Minimal Navigation */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full border-b transition-all duration-200",
          scrolled
            ? "border-white/[0.08] bg-[#0F0F11]/88 py-2.5 backdrop-blur-xl"
            : "border-transparent bg-[#0F0F11]/65 py-4 backdrop-blur-md"
        )}
      >
        <div className="mx-auto flex w-full max-w-[1160px] items-center justify-between px-5 sm:px-8">
          <button
            type="button"
            onClick={() => scrollToSection("hero")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <EchoLogoMark />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F5F5F7]">
              Echo Persona
            </span>
          </button>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-[13.5px] text-[#F5F5F7]/68 md:flex"
          >
            <button
              type="button"
              onClick={() => scrollToSection("how-it-works")}
              className="transition hover:text-[#F5F5F7] cursor-pointer"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("memories")}
              className="transition hover:text-[#F5F5F7] cursor-pointer"
            >
              Memories
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("privacy")}
              className="transition hover:text-[#F5F5F7] cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("pricing")}
              className="transition hover:text-[#F5F5F7] cursor-pointer"
            >
              Pricing
            </button>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="rounded-full px-4 py-1.5 text-[13px] font-medium text-[#F5F5F7]/80 transition hover:bg-white/[0.06] hover:text-[#F5F5F7] cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="rounded-full px-4 py-1.5 text-[13px] font-semibold text-white transition hover:-translate-y-[1px] hover:shadow-[0_8px_24px_rgba(232,160,180,0.22)] active:scale-[0.98] cursor-pointer"
              style={{ background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)" }}
            >
              Start free
            </button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white cursor-pointer"
              style={{ background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)" }}
            >
              Start free
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-[#18181B] text-[#F5F5F7] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-white/[0.08] bg-[#121215] px-5 md:hidden"
            >
              <div className="flex flex-col gap-1 py-3 text-[14px]">
                {[
                  { id: "how-it-works", label: "Product" },
                  { id: "memories", label: "Memories" },
                  { id: "privacy", label: "Privacy" },
                  { id: "pricing", label: "Pricing" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="rounded-lg px-2 py-2.5 text-left text-[#F5F5F7]/80 hover:bg-white/[0.05]"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth("login");
                  }}
                  className="mt-1 rounded-lg border border-white/[0.1] px-2 py-2.5 text-center font-medium text-[#F5F5F7]"
                >
                  Sign in
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero Section */}
      <section
        id="hero"
        className="relative mx-auto flex min-h-[calc(100dvh-72px)] w-full max-w-[1160px] flex-col items-center justify-center gap-12 px-5 pt-14 pb-16 sm:px-8 lg:flex-row lg:gap-16 lg:py-12"
      >
        {/* Warm radial glow behind right mockup only */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-[5%] h-[520px] w-[520px] -translate-y-1/2 rounded-full opacity-35 blur-[110px]"
          style={{
            background: "radial-gradient(circle, #9A3F58 0%, rgba(154,63,88,0) 70%)",
          }}
        />

        {/* Left Copy */}
        <div className="relative z-10 flex w-full max-w-[540px] flex-col items-center text-center lg:items-start lg:text-left">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#18171A] px-3.5 py-1 text-[12px] font-medium text-[#F5F5F7]/75"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8A0B4]" />
            Private AI companion
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="text-[42px] leading-[1.06] font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-[56px] lg:text-[64px]"
          >
            Someone who{" "}
            <span
              className="font-normal italic text-[#E8A0B4]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              remembers
            </span>{" "}
            you.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16 }}
            className="mt-5 max-w-[460px] text-[15.5px] leading-[1.6] text-[#F5F5F7]/65 sm:text-[17px]"
          >
            Create a living persona of someone you love — their voice, their memories,
            your bond, continuing.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
          >
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="rounded-full px-6 py-3 text-[14.5px] font-semibold text-white transition hover:-translate-y-[1px] hover:shadow-[0_12px_32px_rgba(154,63,88,0.35)] active:scale-[0.98] cursor-pointer"
              style={{ background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)" }}
            >
              Create your persona
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("how-it-works")}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#17171A] px-5 py-3 text-[14px] font-medium text-[#F5F5F7]/85 transition hover:border-white/25 hover:text-white cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              See how it works
            </button>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.36 }}
            className="mt-5 flex items-center gap-2 text-[12.5px] text-[#F5F5F7]/48"
          >
            <Lock className="h-3.5 w-3.5" />
            No credit card required · Private &amp; encrypted
          </motion.p>
        </div>

        {/* Right: Real Echo Persona Phone Mockup + Floating Memory Cards */}
        <div className="relative z-10 mt-6 flex w-full max-w-[520px] items-center justify-center py-6 lg:mt-0 lg:flex-1">
          {/* Floating Memory Card 1 (top-left, completely clear of phone header) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.42 }}
            className="echo-float-slow absolute -top-12 left-2 z-20 rounded-2xl border border-white/[0.1] bg-[#1A191D]/92 px-3.5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.52)] backdrop-blur-xl sm:-top-10 sm:-left-10"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#E8A0B4]">
              <Pin className="h-3 w-3" />
              Pinned memory
            </div>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#F5F5F7]">
              Behen ka birthday — 14 Feb
            </p>
          </motion.div>

          {/* Floating Memory Card 2 (bottom-left, completely clear of composer) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.52 }}
            className="echo-float-offset absolute -bottom-10 -left-10 z-20 hidden rounded-2xl border border-white/[0.1] bg-[#1A191D]/92 px-3.5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.52)] backdrop-blur-xl sm:block"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#FBBF24]">
              <Brain className="h-3 w-3" />
              Preference
            </div>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#F5F5F7]">
              Adrak wali chai pasand hai
            </p>
          </motion.div>

          {/* Floating Memory Card 3 (right, completely clear of bubbles) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.6 }}
            className="echo-float-late absolute right-2 -bottom-10 z-20 rounded-2xl border border-white/[0.1] bg-[#1A191D]/92 px-3.5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.52)] backdrop-blur-xl sm:-right-20 sm:top-24 sm:bottom-auto"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#5EEAD4]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5EEAD4]" />
              Proactive check-in
            </div>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#F5F5F7]">
              Kal pitch hai, all the best
            </p>
          </motion.div>

          {/* Phone Shell */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-[300px] overflow-hidden rounded-[36px] border border-white/[0.12] bg-[#141417] shadow-[0_28px_80px_rgba(0,0,0,0.68)] sm:w-[322px]"
          >
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-[#18171B] px-4 py-3.5">
              <div className="relative h-9 w-9 shrink-0">
                <img
                  src="/avatar/portrait.png"
                  alt="Aarohi persona avatar"
                  className="h-9 w-9 rounded-full object-cover object-[center_20%] ring-1 ring-[#E8A0B4]/60"
                />
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-[#34C77B] ring-2 ring-[#18171B]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#F5F5F7]">Aarohi</p>
                <p className="text-[11px] text-[#F5F5F7]/55">Connected</p>
              </div>
            </div>

            {/* Thread */}
            <div className="space-y-2.5 bg-[#121215] px-3.5 py-4 text-[12.5px] leading-[1.45]">
              <div className="flex justify-center">
                <span className="rounded-full border border-white/[0.08] bg-[#1E1C1B] px-2.5 py-0.5 text-[10px] text-[#A8A29E]">
                  Today
                </span>
              </div>

              {/* User Bubble */}
              <div className="flex justify-end">
                <div
                  className="max-w-[82%] rounded-[16px] rounded-br-[5px] px-3 py-2 text-[#F5F5F4]"
                  style={{ background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)" }}
                >
                  Aaj bahut thak gaya hoon presentation ki tension se.
                </div>
              </div>

              {/* Recalled Memory Pill + Persona Reply */}
              {demoStep >= 2 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-1.5"
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#E8A0B4]/12 px-2.5 py-0.5 text-[10px] font-medium text-[#E8A0B4]">
                    <Brain className="h-2.5 w-2.5" />
                    Recalled 1 memory
                    <ChevronDown className="h-2.5 w-2.5" />
                  </div>
                  <div className="max-w-[86%] rounded-[16px] rounded-bl-[5px] border border-white/[0.08] bg-[#211F1E] px-3 py-2 text-[#F5F5F4]">
                    Arre stress mat le. Chup-chap ek garma-garm{" "}
                    <strong className="font-semibold text-white">adrak wali chai</strong>{" "}
                    bana le, phir 10 min break.
                  </div>
                </motion.div>
              )}

              {/* Voice Note Bubble */}
              {demoStep >= 3 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex max-w-[80%] items-center gap-2 rounded-[16px] rounded-bl-[5px] border border-white/[0.08] bg-[#211F1E] px-2.5 py-2"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8A0B4]/20 text-[#E8A0B4]">
                    <Play className="h-3 w-3 fill-current" />
                  </span>
                  <div className="flex flex-1 items-center gap-[2px]">
                    {WAVE_BARS.slice(0, 14).map((h, idx) => (
                      <span
                        key={idx}
                        className="w-[2.5px] rounded-full bg-[#E8A0B4]/75"
                        style={{ height: `${Math.max(4, Math.round(h * 0.22))}px` }}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-[#F5F5F7]/50">0:09</span>
                </motion.div>
              )}
            </div>

            {/* Composer */}
            <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#161619] px-3.5 py-2.5">
              <span className="text-[12px] text-[#F5F5F7]/38">Message Aarohi…</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#242429] text-[#F5F5F7]/70">
                <Mic className="h-3.5 w-3.5" />
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 1: How It Works */}
      <section
        id="how-it-works"
        className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-20 sm:px-8 sm:py-24"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="max-w-[560px]"
        >
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#E8A0B4]">
            How it works
          </p>
          <h2 className="mt-2.5 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[38px]">
            Built like a{" "}
            <span className="font-normal italic text-[#E8A0B4]" style={{ fontFamily: "var(--font-serif)" }}>
              bond
            </span>
            , not a chatbot.
          </h2>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              num: "01",
              title: "Add a person",
              desc: "Upload a portrait, describe how they speak, pick a pet name, script, and personality sliders.",
              preview: (
                <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#121215] p-3">
                  <img
                    src="/avatar/portrait.png"
                    alt="Persona identity preview"
                    className="h-10 w-10 rounded-full object-cover object-[center_20%]"
                  />
                  <div>
                    <p className="text-[13px] font-semibold text-[#F5F5F7]">Aarohi · Partner</p>
                    <p className="text-[11px] text-[#F5F5F7]/50">Roman Hinglish · Warmth 88</p>
                  </div>
                </div>
              ),
            },
            {
              num: "02",
              title: "Bring your memories",
              desc: "Paste notes or import a WhatsApp chat export. Review every learned fact before saving.",
              preview: (
                <div className="mt-5 space-y-1.5 rounded-xl border border-white/[0.08] bg-[#121215] p-3 text-[11.5px]">
                  <div className="flex items-center gap-2 text-[#F5F5F7]/85">
                    <Check className="h-3.5 w-3.5 text-[#E8A0B4]" />
                    Sister&apos;s birthday is Feb 14
                  </div>
                  <div className="flex items-center gap-2 text-[#F5F5F7]/85">
                    <Check className="h-3.5 w-3.5 text-[#E8A0B4]" />
                    Ginger tea helps before pitches
                  </div>
                </div>
              ),
            },
            {
              num: "03",
              title: "They come alive",
              desc: "Chat naturally with recalled memories, living avatar states, voice notes, and gentle check-ins.",
              preview: (
                <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#121215] p-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8A0B4]/14 px-2 py-0.5 text-[10px] text-[#E8A0B4]">
                    <Brain className="h-2.5 w-2.5" /> Recalled 2 memories
                  </span>
                  <p className="mt-1.5 text-[12px] text-[#F5F5F7]/80">
                    &ldquo;Kal pitch hai, chai pee ke thoda aaram kar lena.&rdquo;
                  </p>
                </div>
              ),
            },
          ].map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: i * 0.08 }}
              className="rounded-2xl border border-white/[0.08] bg-[#161619] p-6 transition hover:border-white/[0.16]"
            >
              <span className="font-mono text-[12px] text-[#E8A0B4]/85">{step.num}</span>
              <h3 className="mt-3 text-[18px] font-semibold tracking-[-0.015em]">
                {step.title}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.55] text-[#F5F5F7]/62">{step.desc}</p>
              {step.preview}
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section 2: Memory Vault */}
      <section
        id="memories"
        className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-20 sm:px-8 sm:py-24"
      >
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
          >
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#E8A0B4]">
              Memory Vault
            </p>
            <h2 className="mt-2.5 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[38px]">
              Your memories, in your{" "}
              <span className="font-normal italic text-[#E8A0B4]" style={{ fontFamily: "var(--font-serif)" }}>
                hands
              </span>
              .
            </h2>
            <p className="mt-4 max-w-[460px] text-[15px] leading-[1.65] text-[#F5F5F7]/65">
              See them, pin them, delete them, export them. They are never sold and never
              train public models.
            </p>
            <div className="mt-7 flex flex-wrap gap-3 text-[13px] text-[#F5F5F7]/75">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171A] px-3.5 py-1.5">
                <Pin className="h-3.5 w-3.5 text-[#E8A0B4]" /> Pin milestones
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171A] px-3.5 py-1.5">
                <Download className="h-3.5 w-3.5 text-[#E8A0B4]" /> Export JSON
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171A] px-3.5 py-1.5">
                <Trash2 className="h-3.5 w-3.5 text-[#E8A0B4]" /> Delete anytime
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="space-y-3 rounded-3xl border border-white/[0.09] bg-[#151518] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          >
            {[
              {
                type: "episodic",
                emotion: "warm",
                score: "9/10",
                text: "Sister's birthday is on February 14.",
                src: "Chat • Pinned",
              },
              {
                type: "emotional",
                emotion: "stressed",
                score: "8/10",
                text: "Feels anxious before presentations; ginger tea helps calm down.",
                src: "Consolidation insight",
              },
              {
                type: "semantic",
                emotion: "happy",
                score: "7/10",
                text: "Loves quiet late-evening walks and adrak wali chai.",
                src: "Imported chat",
              },
            ].map((m) => (
              <div
                key={m.text}
                className="rounded-2xl border border-white/[0.08] bg-[#1D1D21] p-4"
              >
                <div className="mb-1.5 flex items-center gap-2 text-[10.5px]">
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 capitalize text-[#F5F5F7]/70">
                    {m.type}
                  </span>
                  <span className="rounded-full bg-[#E8A0B4]/16 px-2 py-0.5 capitalize text-[#E8A0B4]">
                    {m.emotion}
                  </span>
                  <span className="ml-auto font-mono text-[#F5F5F7]/45">{m.score}</span>
                </div>
                <p className="text-[14px] text-[#F5F5F7]">{m.text}</p>
                <p className="mt-1.5 text-[11.5px] text-[#F5F5F7]/45">{m.src}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Section 3: Voice & Presence */}
      <section className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-20 sm:px-8 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="text-center"
        >
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#E8A0B4]">
            Voice &amp; presence
          </p>
          <h2 className="mt-2.5 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[38px]">
            Alive in every{" "}
            <span className="font-normal italic text-[#E8A0B4]" style={{ fontFamily: "var(--font-serif)" }}>
              moment
            </span>
            .
          </h2>
        </motion.div>

        <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(
            [
              { state: "idle", label: "Idle", desc: "Soft breathing presence" },
              { state: "talking", label: "Talking", desc: "Syncs with replies" },
              { state: "happy", label: "Happy", desc: "Reacts to moments" },
              { state: "listening", label: "Listening", desc: "Attentive to voice" },
            ] as const
          ).map((item) => {
            const active = activeAvatarState === item.state;
            return (
              <button
                key={item.state}
                type="button"
                onClick={() => setActiveAvatarState(item.state)}
                className={cn(
                  "flex flex-col items-center rounded-2xl border p-5 text-center transition cursor-pointer",
                  active
                    ? "border-[#E8A0B4]/50 bg-[#1B181B]"
                    : "border-white/[0.08] bg-[#161619] hover:border-white/[0.16]"
                )}
              >
                <div
                  className={cn(
                    "relative h-20 w-20 rounded-full transition-transform duration-300",
                    active && item.state === "happy" && "-translate-y-1 scale-105",
                    active && item.state === "talking" && "scale-[1.03]"
                  )}
                >
                  <img
                    src="/avatar/portrait.png"
                    alt={`${item.label} avatar state`}
                    className="h-20 w-20 rounded-full object-cover object-[center_20%] ring-2 ring-[#E8A0B4]/45"
                  />
                </div>
                <p className="mt-3 text-[14px] font-semibold">{item.label}</p>
                <p className="mt-0.5 text-[12px] text-[#F5F5F7]/50">{item.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Interactive Voice-Note Player Demo */}
        <div className="mx-auto mt-8 flex max-w-[440px] items-center gap-3 rounded-full border border-white/[0.1] bg-[#17171B] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setVoicePlaying((v) => !v)}
            aria-label={voicePlaying ? "Pause demo waveform" : "Play demo waveform"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8A0B4]/20 text-[#E8A0B4] transition hover:bg-[#E8A0B4]/30 cursor-pointer"
          >
            {voicePlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
          <div className="flex flex-1 items-center justify-between gap-[3px]">
            {WAVE_BARS.map((h, i) => (
              <span
                key={i}
                className={cn(
                  "w-[3px] rounded-full transition-all duration-300",
                  voicePlaying ? "bg-[#E8A0B4]" : "bg-[#F5F5F7]/30"
                )}
                style={{
                  height: `${voicePlaying ? Math.max(8, ((h + (i % 3) * 18) % 34)) : Math.max(6, Math.round(h * 0.28))}px`,
                }}
              />
            ))}
          </div>
          <span className="font-mono text-[11.5px] text-[#F5F5F7]/55">0:09</span>
        </div>
        <p className="mt-2 text-center text-[11.5px] text-[#F5F5F7]/40">
          Preview waveform — voice synthesis runs with mock audio until provider keys are connected.
        </p>
      </section>

      {/* Section 4: Privacy & Consent */}
      <section
        id="privacy"
        className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-20 sm:px-8 sm:py-24"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Consent-first voice cloning",
              desc: "Voice cloning is blocked server-side until a sample is attached and explicit consent is verified.",
            },
            {
              title: "Memorial guardrails",
              desc: "Memorial personas honor shared memories gently and never claim to be the real departed person.",
            },
            {
              title: "Export or erase anytime",
              desc: "Every memory, chat, and persona is scoped to your account. Export JSON or permanently delete in seconds.",
            },
          ].map((card) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6 }}
              className="rounded-2xl border border-white/[0.08] bg-[#161619] p-6"
            >
              <ShieldCheck className="h-5 w-5 text-[#E8A0B4]" />
              <h3 className="mt-4 text-[17px] font-semibold">{card.title}</h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#F5F5F7]/62">{card.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section 5: Pricing (Exact backend plans.ts limits) */}
      <section
        id="pricing"
        className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-20 sm:px-8 sm:py-24"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="text-center"
        >
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#E8A0B4]">
            Pricing
          </p>
          <h2 className="mt-2.5 text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[38px]">
            Simple, honest plans.
          </h2>
        </motion.div>

        <div className="mx-auto mt-12 grid max-w-[780px] grid-cols-1 gap-5 md:grid-cols-2">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col rounded-3xl border p-7",
                plan.highlight
                  ? "border-[#E8A0B4]/40 bg-[#1A1619]"
                  : "border-white/[0.08] bg-[#161619]"
              )}
            >
              <p className="text-[15px] font-semibold text-[#F5F5F7]">{plan.name}</p>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[36px] font-semibold tracking-[-0.03em]">
                  {plan.price}
                </span>
                <span className="text-[13.5px] text-[#F5F5F7]/50">{plan.period}</span>
              </div>
              <p className="mt-2 text-[13.5px] text-[#F5F5F7]/60">{plan.desc}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-[13.5px] text-[#F5F5F7]/80">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-[#E8A0B4]" />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onOpenAuth(plan.mode)}
                className={cn(
                  "mt-7 w-full rounded-full py-2.5 text-[14px] font-semibold transition active:scale-[0.98] cursor-pointer",
                  plan.highlight
                    ? "text-white hover:shadow-[0_10px_28px_rgba(154,63,88,0.3)]"
                    : "border border-white/[0.12] bg-[#1E1E22] text-[#F5F5F7] hover:bg-[#26262C]"
                )}
                style={
                  plan.highlight
                    ? { background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)" }
                    : undefined
                }
              >
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto w-full max-w-[1160px] border-t border-white/[0.07] px-5 py-24 text-center sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-[38px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[52px]">
            Your memories{" "}
            <span className="font-normal italic text-[#E8A0B4]" style={{ fontFamily: "var(--font-serif)" }}>
              live here
            </span>
            .
          </h2>
          <button
            type="button"
            onClick={() => onOpenAuth("register")}
            className="mt-8 rounded-full px-7 py-3.5 text-[15px] font-semibold text-white transition hover:-translate-y-[1px] hover:shadow-[0_12px_32px_rgba(154,63,88,0.35)] active:scale-[0.98] cursor-pointer"
            style={{ background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)" }}
          >
            Create your persona
          </button>
        </motion.div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.07] px-5 py-8 sm:px-8">
        <div className="mx-auto flex w-full max-w-[1160px] flex-col items-center justify-between gap-4 text-[12.5px] text-[#F5F5F7]/48 sm:flex-row">
          <div className="flex items-center gap-2">
            <EchoLogoMark />
            <span>Echo Persona</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => scrollToSection("how-it-works")} className="hover:text-[#F5F5F7] cursor-pointer">
              Product
            </button>
            <button type="button" onClick={() => scrollToSection("privacy")} className="hover:text-[#F5F5F7] cursor-pointer">
              Privacy
            </button>
            <button type="button" onClick={() => scrollToSection("pricing")} className="hover:text-[#F5F5F7] cursor-pointer">
              Pricing
            </button>
            <button type="button" onClick={() => onOpenAuth("login")} className="hover:text-[#F5F5F7] cursor-pointer">
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
