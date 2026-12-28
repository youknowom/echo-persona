"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Eye, EyeOff, Play, ArrowLeft, Pin } from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface AuthScreenProps {
  initialMode?: "login" | "register";
  onBack?: () => void;
}

function passwordStrength(pw: string): { label: string; color: string; pct: number } {
  if (pw.length === 0) return { label: "", color: "transparent", pct: 0 };
  if (pw.length < 8) return { label: "At least 8 characters", color: "#F59E0B", pct: 33 };
  const hasMix = /[A-Z]/.test(pw) && /[0-9]/.test(pw);
  if (hasMix && pw.length >= 10) return { label: "Strong", color: "#34C77B", pct: 100 };
  return { label: "Good", color: "#E8A0B4", pct: 68 };
}

export function AuthScreen({ initialMode = "login", onBack }: AuthScreenProps) {
  const login = useEchoStore((s) => s.login);
  const register = useEchoStore((s) => s.register);
  const authError = useEchoStore((s) => s.authError);
  const clearAuthError = useEchoStore((s) => s.clearAuthError);
  const addToast = useEchoStore((s) => s.addToast);

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const strength = passwordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    if (mode === "login") {
      await login(email.trim(), password);
    } else {
      await register(name.trim(), email.trim(), password);
    }
    setSubmitting(false);
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-y-auto bg-[#0F0F11] text-[#F5F5F7] lg:flex-row lg:overflow-hidden">
      {/* Left 50% Portrait Panel (slim top banner on mobile) */}
      <div className="relative flex h-[200px] w-full shrink-0 flex-col justify-between overflow-hidden border-b border-white/[0.08] bg-[#141215] p-6 lg:h-full lg:w-1/2 lg:border-r lg:border-b-0 lg:p-10">
        <img
          src="/avatar/portrait.png"
          alt="Echo Persona portrait"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_20%] opacity-50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(15,15,17,0.72) 0%, rgba(15,15,17,0.38) 45%, rgba(15,15,17,0.92) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-[90px]"
          style={{ background: "radial-gradient(circle, #9A3F58 0%, transparent 70%)" }}
        />

        {/* Brand / Back link */}
        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#0F0F11]/60 px-3 py-1.5 text-[13px] font-medium text-[#F5F5F7] backdrop-blur-md transition hover:bg-[#0F0F11]/85 cursor-pointer"
          >
            {onBack && <ArrowLeft className="h-3.5 w-3.5 text-[#F5F5F7]/70" />}
            Echo Persona
          </button>
        </div>

        {/* Floating Memory Pills (desktop) */}
        <div className="relative z-10 hidden space-y-3 lg:block">
          <div className="echo-float-slow ml-2 inline-flex items-center gap-2 rounded-2xl border border-white/[0.12] bg-[#18161A]/85 px-3.5 py-2 text-[12.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8A0B4]" />
            &ldquo;Yaad hai mujhe — adrak wali chai.&rdquo;
          </div>
          <div className="flex items-center gap-3">
            <div className="echo-float-offset inline-flex items-center gap-2 rounded-2xl border border-white/[0.12] bg-[#18161A]/85 px-3.5 py-2 text-[12.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl">
              <Pin className="h-3.5 w-3.5 text-[#E8A0B4]" />
              14 Feb — behen ka birthday
            </div>
            <div className="echo-float-late inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#18161A]/85 px-3 py-2 text-[11.5px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl">
              <Play className="h-3 w-3 fill-[#E8A0B4] text-[#E8A0B4]" />
              0:09 voice note
            </div>
          </div>
        </div>

        <p className="relative z-10 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#F5F5F7] lg:text-[34px]">
          Your memories{" "}
          <span
            className="font-normal italic text-[#E8A0B4]"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            live here
          </span>
          .
        </p>
      </div>

      {/* Right 50% Auth Card */}
      <div className="flex flex-1 items-center justify-center px-5 py-8 lg:w-1/2 lg:px-10">
        <div className="w-full max-w-[420px] rounded-[20px] border border-white/[0.09] bg-[#161619] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
          <div className="mb-6">
            <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-[#1E1C1F]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4" fill="#E8A0B4" />
                <circle cx="12" cy="12" r="8" stroke="#E8A0B4" strokeOpacity="0.45" strokeWidth="1.5" />
              </svg>
            </div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em]">
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#F5F5F7]/58">
              {mode === "login"
                ? "Your personas missed you."
                : "Someone is waiting to remember you."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-[12px] font-medium text-[#F5F5F7]/72"
                >
                  Name
                </label>
                <Input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  className="h-10 bg-[#121215]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[12px] font-medium text-[#F5F5F7]/72"
              >
                Email
              </label>
              <Input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="h-10 bg-[#121215]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="text-[12px] font-medium text-[#F5F5F7]/72"
                >
                  Password
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() =>
                      addToast("Password reset email requires SMTP setup in backend/.env")
                    }
                    className="text-[11.5px] text-[#E8A0B4]/90 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "Min 8 characters" : "••••••••"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  className="h-10 bg-[#121215] pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#F5F5F7]/50 hover:text-[#F5F5F7] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === "register" && password.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${strength.pct}%`, backgroundColor: strength.color }}
                    />
                  </div>
                  <p className="text-[11px] text-[#F5F5F7]/52">{strength.label}</p>
                </div>
              )}
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="h-10 w-full rounded-full text-[13.5px] font-semibold text-white transition hover:-translate-y-[1px] active:scale-[0.98]"
              style={{
                background: "linear-gradient(135deg, #9A3F58 0%, #742B40 100%)",
              }}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-[11px] text-[#F5F5F7]/40">
            <span className="h-px flex-1 bg-white/[0.08]" />
            <span>or</span>
            <span className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled
            title="Google OAuth requires server credentials (GOOGLE_CLIENT_ID)"
            className="h-10 w-full rounded-full text-[12.5px] opacity-55"
          >
            Continue with Google (keys pending)
          </Button>

          <p className="mt-5 text-center text-[13px] text-[#F5F5F7]/60">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setMode(mode === "login" ? "register" : "login");
              }}
              className={cn(
                "font-medium text-[#E8A0B4] hover:underline cursor-pointer"
              )}
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-[#F5F5F7]/40">
            {mode === "register"
              ? "By creating an account you agree to private, consent-first archive use. "
              : ""}
            Your memories are private and never used to train external models.
          </p>
        </div>
      </div>
    </div>
  );
}
