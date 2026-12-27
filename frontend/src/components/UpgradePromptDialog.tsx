"use client";

import { Sparkles } from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function UpgradePromptDialog() {
  const upgradePrompt = useEchoStore((s) => s.upgradePrompt);
  const setUpgradePrompt = useEchoStore((s) => s.setUpgradePrompt);
  const checkoutPlan = useEchoStore((s) => s.checkoutPlan);
  const setSettingsOpen = useEchoStore((s) => s.setSettingsOpen);

  return (
    <Dialog
      open={Boolean(upgradePrompt)}
      onOpenChange={(open) => {
        if (!open) setUpgradePrompt(null);
      }}
    >
      <DialogContent className="max-w-sm rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-5 text-[#F5F5F7]">
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8A0B4]/15 text-[#E8A0B4]">
          <Sparkles className="h-4 w-4" />
        </div>
        <DialogTitle className="text-[16px] font-semibold">
          Plan limit reached
        </DialogTitle>
        <DialogDescription className="mt-1.5 text-[13px] text-[#F5F5F7]/70">
          {upgradePrompt?.message}
        </DialogDescription>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setUpgradePrompt(null);
              setSettingsOpen(true, "billing");
            }}
          >
            View usage
          </Button>
          <Button
            size="sm"
            className="text-white"
            style={{
              background: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
            }}
            onClick={() => void checkoutPlan("pro")}
          >
            Upgrade to Pro ($18/mo)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
