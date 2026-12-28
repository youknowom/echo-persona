"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEchoStore } from "@/store/useEchoStore";
import { LandingPage } from "@/components/LandingPage";
import { AuthScreen } from "@/components/AuthScreen";
import { UpgradePromptDialog } from "@/components/UpgradePromptDialog";
import { LeftIconRail } from "@/components/LeftIconRail";
import { PersonaSidebar } from "@/components/PersonaSidebar";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { RightProfilePanel } from "@/components/RightProfilePanel";
import { VoiceCallModal } from "@/components/VoiceCallModal";
import { CreatePersonaModal } from "@/components/CreatePersonaModal";
import { SettingsModal } from "@/components/SettingsModal";
import {
  MobileBottomNav,
  MobileChatList,
  MobileMemoriesView,
  MobileCallsView,
  MobileProfileView,
} from "@/components/MobileViews";
import { cn } from "@/lib/utils";

export default function Home() {
  const authStatus = useEchoStore((s) => s.authStatus);
  const bootstrapSession = useEchoStore((s) => s.bootstrapSession);
  const toasts = useEchoStore((s) => s.toasts);
  const dismissToast = useEchoStore((s) => s.dismissToast);
  const mobileScreen = useEchoStore((s) => s.mobileScreen);
  const personas = useEchoStore((s) => s.personas);
  const [authView, setAuthView] = useState<"landing" | "login" | "register">("landing");

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#101012]">
      {authStatus === "loading" && (
        <div className="flex h-full w-full items-center justify-center bg-[#101012] p-6">
          <div className="w-full max-w-md space-y-3">
            <div className="h-10 w-40 animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-24 w-full animate-pulse rounded-2xl bg-white/[0.05]" />
            <div className="h-24 w-full animate-pulse rounded-2xl bg-white/[0.04]" />
          </div>
        </div>
      )}

      {authStatus === "unauthenticated" &&
        (authView === "landing" ? (
          <LandingPage onOpenAuth={(mode) => setAuthView(mode)} />
        ) : (
          <AuthScreen
            key={authView}
            initialMode={authView}
            onBack={() => setAuthView("landing")}
          />
        ))}

      {authStatus === "authenticated" && (
        <>
          {/* Desktop & Tablet (>=768px): 3-Column + Rail */}
          <div className="hidden h-full w-full md:flex">
            <LeftIconRail />
            <PersonaSidebar />
            <ChatWorkspace />
            {personas.length > 0 && <RightProfilePanel />}
          </div>

          {/* Mobile (<768px): WhatsApp-Grade One-Screen-at-a-Time Stack */}
          <div className="relative flex h-full w-full flex-col md:hidden">
            {mobileScreen === "list" && <MobileChatList />}
            {mobileScreen === "memories" && <MobileMemoriesView />}
            {mobileScreen === "calls" && <MobileCallsView />}
            {mobileScreen === "profile" && <MobileProfileView />}

            <AnimatePresence>
              {mobileScreen === "chat" && (
                <motion.div
                  key="mobile-chat-screen"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 z-40 flex h-[100dvh] w-full flex-col bg-[#141414]"
                >
                  <ChatWorkspace />
                </motion.div>
              )}
            </AnimatePresence>

            {mobileScreen !== "chat" && <MobileBottomNav />}
            {mobileScreen === "chat" && personas.length > 0 && <RightProfilePanel />}
          </div>

          <VoiceCallModal />
          <CreatePersonaModal />
          <SettingsModal />
          <UpgradePromptDialog />
        </>
      )}

      {/* Toast Notifications (top-center, never overlaps composer) */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-[100] flex -translate-x-1/2 flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.button
              key={t.id}
              type="button"
              onClick={() => dismissToast(t.id)}
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className={cn(
                "pointer-events-auto rounded-full border px-4 py-1.5 text-[12px] font-medium shadow-xl cursor-pointer",
                t.variant === "error"
                  ? "border-red-500/40 bg-[#2A1719] text-red-200"
                  : t.variant === "success"
                  ? "border-[#34C77B]/35 bg-[#16241E] text-[#A7F3D0]"
                  : "border-white/10 bg-[#222225] text-[#F5F2EF]"
              )}
            >
              {t.message}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
