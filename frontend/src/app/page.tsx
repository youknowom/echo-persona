"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEchoStore } from "@/store/useEchoStore";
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

export default function Home() {
  const toasts = useEchoStore((s) => s.toasts);
  const dismissToast = useEchoStore((s) => s.dismissToast);
  const mobileScreen = useEchoStore((s) => s.mobileScreen);

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#141414]">
      {/* Desktop & Tablet (>=768px): 3-Column + Rail */}
      <div className="hidden h-full w-full md:flex">
        <LeftIconRail />
        <PersonaSidebar />
        <ChatWorkspace />
        <RightProfilePanel />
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
        {mobileScreen === "chat" && <RightProfilePanel />}
      </div>

      <VoiceCallModal />
      <CreatePersonaModal />
      <SettingsModal />

      {/* Toast Notifications (top-center, never overlaps composer) */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.button
              key={t.id}
              type="button"
              onClick={() => dismissToast(t.id)}
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="pointer-events-auto rounded-full border border-white/10 bg-[#222225] px-4 py-2 text-xs font-medium text-[#F5F2EF] shadow-xl"
            >
              {t.message}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
