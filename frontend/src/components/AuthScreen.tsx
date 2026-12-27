"use client";

import { useState } from "react";
import { Sparkles, AlertCircle, Loader2 } from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function AuthScreen() {
  const login = useEchoStore((s) => s.login);
  const register = useEchoStore((s) => s.register);
  const authError = useEchoStore((s) => s.authError);
  const clearAuthError = useEchoStore((s) => s.clearAuthError);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#101012] p-4 text-[#F5F5F7]">
      <div className="w-full max-w-[380px] rounded-2xl border border-white/[0.08] bg-[#17171A] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E1E22] text-[#E8A0B4] ring-1 ring-white/[0.08]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-[18px] font-semibold tracking-[-0.02em]">
            Echo Persona
          </h1>
          <p className="mt-1 text-[12.5px] text-[#F5F5F7]/55">
            Private AI companion &amp; living memory archive
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[#101012] p-1">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                clearAuthError();
              }}
              className={cn(
                "rounded-lg py-1.5 text-[12.5px] font-medium transition cursor-pointer",
                mode === m
                  ? "bg-[#26262C] text-[#F5F5F7]"
                  : "text-[#F5F5F7]/55 hover:text-[#F5F5F7]"
              )}
            >
              {m === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/70">
                Name
              </label>
              <Input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/70">
              Email
            </label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/70">
              Password
            </label>
            <Input
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "Min 8 characters" : "••••••••"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="w-full text-white"
            style={{
              background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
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
          className="w-full text-[12.5px] opacity-55"
        >
          Continue with Google (keys pending)
        </Button>

        <p className="mt-4 text-center text-[11px] text-[#F5F5F7]/42">
          Your memories are private and never used to train external models.
        </p>
      </div>
    </div>
  );
}
