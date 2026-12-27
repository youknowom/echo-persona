"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEchoStore } from "@/store/useEchoStore";
import { LeftIconRail } from "@/components/LeftIconRail";
import { PersonaSidebar } from "@/components/PersonaSidebar";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { RightProfilePanel } from "@/components/RightProfilePanel";
import { VoiceCallModal } from "@/components/VoiceCallModal";
import { CreatePersonaModal } from "@/components/CreatePersonaModal";

export default function Home() {
  const toasts = useEchoStore((s) => s.toasts);
  const dismissToast = useEchoStore((s) => s.dismissToast);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#141414]">
      <LeftIconRail />
      <PersonaSidebar />
      <ChatWorkspace />
      <RightProfilePanel />

      <VoiceCallModal />
      <CreatePersonaModal />

      {/* Toast Notifications (top-center, never overlaps composer) */}
      <div className="pointer-events-none fixed top-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.button
              key={t.id}
              type="button"
              onClick={() => dismissToast(t.id)}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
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
