"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  X,
  Sliders,
  User,
  CreditCard,
  Brain,
  Mic,
  Palette,
  Bell,
  Shield,
  HelpCircle,
  FileText,
  LogOut,
  ChevronRight,
  ArrowLeft,
  Download,
  Sun,
  Moon,
  Monitor,
  Trash2,
  Check,
  AlertTriangle,
  Keyboard,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { SettingsSection } from "@/data/settingsMock";
import { echoApi } from "@/lib/apiClient";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NAV_ITEMS: {
  id: SettingsSection;
  label: string;
  icon: typeof Sliders;
}[] = [
  { id: "general", label: "General", icon: Sliders },
  { id: "account", label: "Account", icon: User },
  { id: "billing", label: "Billing & Usage", icon: CreditCard },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "voice", label: "Voice & Consent", icon: Mic },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy & Data", icon: Shield },
  { id: "help", label: "Help & Support", icon: HelpCircle },
  { id: "legal", label: "Legal", icon: FileText },
];

const ACCENT_SWATCHES = [
  "#E8A0B4",
  "#A78BFA",
  "#5EEAD4",
  "#FBBF24",
  "#93C5FD",
  "#FCA5A5",
];

function Toggle({
  checked,
  onChange,
  accent,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  accent: string;
  label: string;
}) {
  return (
    <Switch
      checked={checked}
      onCheckedChange={onChange}
      accentColor={accent}
      aria-label={label}
    />
  );
}

export function SettingsModal() {
  const settingsOpen = useEchoStore((s) => s.settingsOpen);
  const setSettingsOpen = useEchoStore((s) => s.setSettingsOpen);
  const section = useEchoStore((s) => s.settingsSection);
  const setSection = useEchoStore((s) => s.setSettingsSection);
  const shortcutsOpen = useEchoStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useEchoStore((s) => s.setShortcutsOpen);
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const userSettings = useEchoStore((s) => s.userSettings);
  const settingsLoading = useEchoStore((s) => s.settingsLoading);
  const settingsError = useEchoStore((s) => s.settingsError);
  const loadSettings = useEchoStore((s) => s.loadSettings);
  const voices = useEchoStore((s) => s.voices);
  const memoryOverview = useEchoStore((s) => s.memoryOverview);

  const updateGeneralSettings = useEchoStore((s) => s.updateGeneralSettings);
  const updateMemoryControls = useEchoStore((s) => s.updateMemoryControls);
  const updateVoiceControls = useEchoStore((s) => s.updateVoiceControls);
  const updateAppearance = useEchoStore((s) => s.updateAppearance);
  const updateNotifications = useEchoStore((s) => s.updateNotifications);
  const updatePrivacy = useEchoStore((s) => s.updatePrivacy);
  const setThemeAccentColor = useEchoStore((s) => s.setThemeAccentColor);
  const checkoutPlan = useEchoStore((s) => s.checkoutPlan);
  const cancelSubscription = useEchoStore((s) => s.cancelSubscription);
  const exportUserData = useEchoStore((s) => s.exportUserData);
  const clearAllMemories = useEchoStore((s) => s.clearAllMemories);
  const deleteClonedVoice = useEchoStore((s) => s.deleteClonedVoice);
  const deleteUserAccount = useEchoStore((s) => s.deleteUserAccount);
  const logout = useEchoStore((s) => s.logout);
  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setInspectorTab = useEchoStore((s) => s.setInspectorTab);
  const setInspectorOpen = useEchoStore((s) => s.setInspectorOpen);
  const addToast = useEchoStore((s) => s.addToast);

  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // Sub-interactions & dialogs
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(userSettings?.profile.name ?? "");
  const [draftEmail, setDraftEmail] = useState(userSettings?.profile.email ?? "");
  const [showCancelSubDialog, setShowCancelSubDialog] = useState(false);
  const [showDeleteMemoriesDialog, setShowDeleteMemoriesDialog] =
    useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteMemoriesError, setDeleteMemoriesError] = useState<string | null>(null);
  const [showConsentWarningDialog, setShowConsentWarningDialog] =
    useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = useState(false);
  const [accountDeleteConfirmText, setAccountDeleteConfirmText] = useState("");
  const [accountDeleteError, setAccountDeleteError] = useState<string | null>(null);

  const contentScrollRef = useRef<HTMLDivElement>(null);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const accent =
    userSettings?.appearance.accentColor || activePersona?.accentColor || "#E8A0B4";
  const previewBubbleGradient =
    activePersona?.bubbleGradient ||
    "linear-gradient(135deg, #C96F8A 0%, #9E4C66 100%)";

  useEffect(() => {
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [section]);

  const handleCloseSettings = (open: boolean) => {
    if (!open) setMobileDetailOpen(false);
    setSettingsOpen(open);
  };

  const handleExportJson = async () => {
    await exportUserData();
  };

  const totalMemories =
    memoryOverview?.totalMemories ??
    personas.reduce((acc, p) => acc + p.memories.length, 0);
  const memoryMetric = userSettings?.billing.metrics.find(
    (m) => m.id === "memory"
  );
  const memorySizeLabel = memoryOverview
    ? `${memoryOverview.totalSizeMb} MB`
    : memoryMetric
      ? `${memoryMetric.used} ${memoryMetric.unit ?? "MB"}`
      : "0 MB";
  const enabledMemoryPersonas =
    memoryOverview?.enabledPersonasCount ??
    (userSettings
      ? personas.filter(
          (p) => !userSettings.memoryControls.disabledPersonaIds.includes(p.id)
        ).length
      : 0);
  const clonedVoices = voices;

  const activeNavMeta =
    NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const renderSectionContent = () => {
    if (!userSettings) {
      if (settingsError) {
        return (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-8 text-center">
            <p className="text-[13.5px] text-[#FCA5A5]">{settingsError}</p>
            <Button
              size="sm"
              onClick={() => void loadSettings()}
              className="rounded-xl px-4 text-xs font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              Retry
            </Button>
          </div>
        );
      }
      return (
        <div className="space-y-3" aria-busy={settingsLoading}>
          <div className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-[#1E1E22]" />
          <div className="h-36 animate-pulse rounded-2xl border border-white/[0.06] bg-[#1E1E22]" />
          <div className="h-24 animate-pulse rounded-2xl border border-white/[0.06] bg-[#1E1E22]" />
        </div>
      );
    }

    switch (section) {
      case "general":
        return (
          <div className="space-y-4">
            {/* Profile Card */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex items-center gap-4 p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26262C] text-sm font-semibold text-[#F5F5F7]">
                  {userSettings.profile.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold">
                    {userSettings.profile.name}
                  </p>
                  <p className="truncate text-[13px] text-[#F5F5F7]/62">
                    {userSettings.profile.email}
                  </p>
                </div>
              </div>

              {editingProfile ? (
                <div className="space-y-3 p-4">
                  <Input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Display name"
                    className="bg-[#17171A]"
                  />
                  <Input
                    type="email"
                    value={draftEmail}
                    onChange={(e) => setDraftEmail(e.target.value)}
                    placeholder="Email address"
                    className="bg-[#17171A]"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingProfile(false)}
                      className="text-xs text-[#F5F5F7]/70"
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={async () => {
                        if (!draftName.trim()) return;
                        await updateGeneralSettings({
                          name: draftName.trim(),
                          email: draftEmail.trim() || userSettings.profile.email,
                        });
                        setEditingProfile(false);
                      }}
                      className="rounded-xl px-3.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(userSettings.profile.name);
                      setDraftEmail(userSettings.profile.email);
                      setEditingProfile(true);
                    }}
                    className="flex min-h-[42px] w-full items-center justify-between px-3.5 text-left text-[13.5px] transition hover:bg-white/[0.04] cursor-pointer"
                  >
                    <span>Edit profile</span>
                    <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
                  </button>
                )}
              </div>

              {/* Preferences Card */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
                <div className="flex min-h-[44px] items-center justify-between gap-3 px-3.5">
                  <span className="text-[13.5px]">Language</span>
                  <Select
                    value={userSettings.profile.language}
                    onValueChange={(val) => {
                      void updateGeneralSettings({ language: val });
                    }}
                  >
                    <SelectTrigger
                      aria-label="Language"
                      className="h-8 w-auto min-w-[145px] bg-[#17171A] text-[12.5px]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="English (India)">English (India)</SelectItem>
                      <SelectItem value="English (US)">English (US)</SelectItem>
                      <SelectItem value="Hinglish">Hinglish</SelectItem>
                      <SelectItem value="Hindi">Hindi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex min-h-[44px] items-center justify-between gap-3 px-3.5">
                  <span className="text-[13.5px]">Default persona</span>
                  <Select
                    value={userSettings.profile.defaultPersonaId || "none"}
                    onValueChange={(val) => {
                      void updateGeneralSettings({
                        defaultPersonaId: val === "none" ? null : val,
                      });
                    }}
                  >
                    <SelectTrigger
                      aria-label="Default persona"
                      className="h-8 w-auto min-w-[130px] bg-[#17171A] text-[12.5px]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Last active</SelectItem>
                      {personas.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex min-h-[44px] items-center justify-between gap-3 px-3.5">
                  <span className="text-[13.5px]">Timezone</span>
                  <Select
                    value={userSettings.profile.timezone}
                    onValueChange={(val) => {
                      void updateGeneralSettings({ timezone: val });
                    }}
                  >
                    <SelectTrigger
                      aria-label="Timezone"
                      className="h-8 w-auto max-w-[200px] bg-[#17171A] text-[12.5px]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Asia/Kolkata (IST, UTC+5:30)">
                        Asia/Kolkata (IST)
                      </SelectItem>
                      <SelectItem value="America/Los_Angeles (PST)">
                        America/Los_Angeles
                      </SelectItem>
                      <SelectItem value="Europe/London (GMT)">
                        Europe/London
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
          </div>
        );

      case "account":
        return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex min-h-[44px] items-center justify-between px-4">
                <span className="text-[13.5px]">Email</span>
                <span className="text-[13px] text-[#F5F5F7]/62">
                  {userSettings.profile.email}
                </span>
              </div>
              <div className="flex min-h-[44px] items-center justify-between px-4">
                <span className="text-[13.5px]">Passkey &amp; 2FA</span>
                <span className="rounded-full bg-[#30D158]/15 px-2.5 py-0.5 text-xs font-medium text-[#30D158]">
                  Enabled
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await echoApi.revokeOtherSessions();
                    addToast("Signed out of other devices", "success");
                  } catch (err) {
                    addToast(
                      err instanceof Error ? err.message : "Could not revoke sessions",
                      "error"
                    );
                  }
                }}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] transition hover:bg-white/[0.04]"
              >
                <span>Sign out of other devices</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            </div>
          </div>
        );

      case "billing":
        return (
          <div className="space-y-4">
            {/* Current Plan Card */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-semibold">
                    {userSettings.billing.planName} Plan
                  </span>
                  <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium">
                    {userSettings.billing.priceLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#F5F5F7]/62">
                  {userSettings.billing.subscriptionCancelled
                    ? `Ends on ${userSettings.billing.renewalDate}`
                    : `Renews on ${userSettings.billing.renewalDate}`}
                </p>
              </div>
              <Button
                size="pill"
                onClick={() => {
                  const nextPlan =
                    userSettings.billing.planName === "Pro" ? "free" : "pro";
                  void checkoutPlan(nextPlan);
                }}
                className="text-[12.5px] font-semibold text-white hover:opacity-90"
                style={{ background: previewBubbleGradient }}
              >
                {userSettings.billing.planName === "Pro"
                  ? "Manage plan"
                  : "Upgrade to Pro"}
              </Button>
            </div>

            {/* Usage Card with 5px Progress Bars + Tabular Numbers */}
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5">
              {userSettings.billing.metrics.map((m) => {
                const pct =
                  typeof m.percent === "number"
                    ? m.percent
                    : Math.min(100, Math.round((m.used / Math.max(1, m.limit)) * 100));
                const barColor =
                  m.thresholdStatus === "red" || pct >= 100
                    ? "#EF4444"
                    : m.thresholdStatus === "amber" || pct >= 80
                      ? "#F59E0B"
                      : accent;
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-baseline justify-between text-[12.5px]">
                      <span className="font-medium text-[#F5F5F7]">
                        {m.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#F5F5F7]/75">
                        {m.displayUsed
                          ? `${m.displayUsed} / ${m.limit.toLocaleString()}${m.unit ? ` ${m.unit}` : ""}`
                          : `${m.used.toLocaleString()} / ${m.limit.toLocaleString()}${m.unit ? ` ${m.unit}` : ""}`}{" "}
                        ({pct}%)
                      </span>
                    </div>
                    <Progress
                      value={pct}
                      indicatorStyle={{ backgroundColor: barColor }}
                    />
                    <p className="text-[11px] text-[#F5F5F7]/45">
                      {pct >= 100
                        ? "Limit reached — upgrade to continue"
                        : m.caption}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Payment Method */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex min-h-[44px] items-center justify-between px-4">
                <div>
                  <p className="text-[13.5px] font-medium">
                    {userSettings.billing.cardBrand} ••••{" "}
                    {userSettings.billing.cardLast4}
                  </p>
                  <p className="text-xs text-[#F5F5F7]/50">
                    Expires {userSettings.billing.cardExpiry}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addToast("Payment method update opened")}
                  className="text-[13px] font-medium hover:underline"
                  style={{ color: accent }}
                >
                  Update
                </button>
              </div>
            </div>

            {/* Invoices List */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {userSettings.billing.invoices.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#F5F5F7]/50">
                  No invoices yet.
                </div>
              ) : (
                userSettings.billing.invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex min-h-[48px] items-center justify-between px-4 text-[13px]"
                  >
                    <span className="text-[#F5F5F7]/85">{inv.date}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono">{inv.amount}</span>
                      <Badge
                        variant={inv.status === "Paid" ? "success" : "destructive"}
                      >
                        {inv.status}
                      </Badge>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const invoice = await echoApi.downloadInvoice(inv.id);
                            const blob = new Blob([JSON.stringify(invoice, null, 2)], {
                              type: "application/json",
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `invoice-${inv.id}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                            addToast(`Downloaded invoice for ${inv.date}`, "success");
                          } catch (err) {
                            addToast(
                              err instanceof Error ? err.message : "Download failed",
                              "error"
                            );
                          }
                        }}
                        aria-label={`Download invoice ${inv.date}`}
                        className="rounded-lg p-1.5 text-[#F5F5F7]/60 hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cancel Subscription */}
            {!userSettings.billing.subscriptionCancelled && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22]">
                <button
                  type="button"
                  onClick={() => setShowCancelSubDialog(true)}
                  className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
                >
                  <span>Cancel subscription</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        );

      case "memory":
        return (
          <div className="space-y-4">
            {/* Overview Card */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5 text-center">
              <div>
                <p className="text-[17px] font-semibold">
                  {totalMemories.toLocaleString()}
                </p>
                <p className="text-[11.5px] text-[#F5F5F7]/55">Memories stored</p>
              </div>
              <div>
                <p className="text-[17px] font-semibold">{memorySizeLabel}</p>
                <p className="text-[11.5px] text-[#F5F5F7]/55">Total size</p>
              </div>
              <div>
                <p className="text-[17px] font-semibold">
                  {enabledMemoryPersonas} / {personas.length}
                </p>
                <p className="text-[11.5px] text-[#F5F5F7]/55">Memory enabled</p>
              </div>
            </div>

            {/* Per-Persona Memory List */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {personas.map((p) => {
                const enabled =
                  !userSettings.memoryControls.disabledPersonaIds.includes(
                    p.id
                  );
                return (
                  <div key={p.id} className="space-y-1.5 p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PersonaAvatar
                          persona={p}
                          state="idle"
                          size="xs"
                          showPresence={false}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-medium">
                            {p.name}
                          </p>
                          <p className="text-[11.5px] text-[#F5F5F7]/55">
                            {p.memories.length}{" "}
                            {p.memories.length === 1 ? "memory" : "memories"} •
                            Updated today
                          </p>
                        </div>
                      </div>
                      <Toggle
                        checked={enabled}
                        accent={accent}
                        label={`Enable memory for ${p.name}`}
                        onChange={(next) => {
                          const disabledPersonaIds = next
                            ? userSettings.memoryControls.disabledPersonaIds.filter(
                                (id) => id !== p.id
                              )
                            : [
                                ...userSettings.memoryControls.disabledPersonaIds,
                                p.id,
                              ];
                          void updateMemoryControls({ disabledPersonaIds });
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePersona(p.id);
                        setInspectorTab("memory");
                        setSettingsOpen(false);
                        setInspectorOpen(true);
                      }}
                      className="flex items-center gap-1 text-xs font-medium hover:underline"
                      style={{ color: accent }}
                    >
                      <span>View Memory Vault</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Memory Controls */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[13.5px]">Remember new conversations</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Save preferences &amp; dates automatically
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.rememberNewConversations}
                  accent={accent}
                  label="Remember new conversations"
                  onChange={(v) => {
                    void updateMemoryControls({ rememberNewConversations: v });
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[13.5px]">Proactive follow-ups</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Let personas ask follow-up questions
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.proactiveFollowUps}
                  accent={accent}
                  label="Proactive follow-ups"
                  onChange={(v) => {
                    void updateMemoryControls({ proactiveFollowUps: v });
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[13.5px]">Use memories across personas</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Default OFF — personas stay separate
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.crossPersonaMemory}
                  accent={accent}
                  label="Use memories across personas"
                  onChange={(v) => {
                    void updateMemoryControls({ crossPersonaMemory: v });
                  }}
                />
              </div>
            </div>

            {/* Export + Delete All */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] transition hover:bg-white/[0.04]"
              >
                <span>Export my data (JSON)</span>
                <Download className="h-4 w-4 text-[#F5F5F7]/60" />
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteMemoriesDialog(true)}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
              >
                <span>Delete all memories</span>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <p className="px-1 text-xs leading-relaxed text-[#F5F5F7]/45">
              Your memories are private. They are never sold or used to train
              public models.
            </p>
          </div>
        );

      case "voice":
        return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {clonedVoices.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#F5F5F7]/55">
                  No cloned voices in your archive yet.
                </div>
              ) : (
                clonedVoices.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13.5px] font-medium">
                          {v.voiceLabel || v.voiceName}
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs",
                            v.consentStatus === "verified"
                              ? "bg-[#30D158]/15 text-[#30D158]"
                              : "bg-[#F59E0B]/15 text-[#FBBF24]"
                          )}
                        >
                          {v.consentStatus === "verified" ? "Verified" : "Pending"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#F5F5F7]/55">
                        {v.personaName} • {v.consentVerifiedAt ?? "Awaiting consent"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void deleteClonedVoice(v.id);
                      }}
                      aria-label={`Delete voice for ${v.personaName}`}
                      className="rounded-xl p-2 text-[#FCA5A5] hover:bg-[#EF4444]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
              <div>
                <p className="text-[13.5px]">
                  Require consent check before voice clone
                </p>
                <p className="text-xs text-[#F5F5F7]/55">
                  Recommended ON for ethical voice stewardship
                </p>
              </div>
              <Toggle
                checked={userSettings.voiceControls.requireConsentCheck}
                accent={accent}
                label="Require consent check"
                onChange={(next) => {
                  if (!next) {
                    setShowConsentWarningDialog(true);
                  } else {
                    void updateVoiceControls(true);
                  }
                }}
              />
            </div>
          </div>
        );

      case "appearance":
        return (
          <div className="space-y-4">
            {/* Mode Segmented Control */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
              <p className="mb-3 text-[13px] font-medium text-[#F5F5F7]/65">
                Theme Mode
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/[0.08] bg-[#17171A] p-1">
                {[
                  { id: "light" as const, label: "Light", icon: Sun },
                  { id: "dark" as const, label: "Dark", icon: Moon },
                  { id: "system" as const, label: "System", icon: Monitor },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = userSettings.appearance.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        void updateAppearance({ mode: m.id });
                      }}
                      className={cn(
                        "relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium transition",
                        active
                          ? "text-[#F5F5F7]"
                          : "text-[#F5F5F7]/55 hover:text-[#F5F5F7]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="appearance-mode-pill"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-xl bg-[#26262C]"
                        />
                      )}
                      <Icon className="relative z-10 h-4 w-4" />
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Color Swatches (32px circles + 11px hex label) */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5">
              <p className="mb-2.5 text-[12.5px] font-medium text-[#F5F5F7]/65">
                Accent Color
              </p>
              <div className="flex flex-wrap items-center gap-3.5">
                {ACCENT_SWATCHES.map((swatch) => {
                  const selected =
                    userSettings.appearance.accentColor === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Select accent ${swatch}`}
                      onClick={() => {
                        void setThemeAccentColor(swatch);
                      }}
                      className="flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-full transition",
                          selected &&
                            "ring-2 ring-[#F5F5F7] ring-offset-2 ring-offset-[#1E1E22]"
                        )}
                        style={{ backgroundColor: swatch }}
                      >
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-[#101012]" />
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-[#F5F5F7]/55">
                        {swatch}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat Bubble Style */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
              <p className="mb-3 text-[13px] font-medium text-[#F5F5F7]/65">
                Chat Bubble Style
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(["soft", "classic"] as const).map((style) => {
                  const active = userSettings.appearance.bubbleStyle === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => {
                        void updateAppearance({ bubbleStyle: style });
                      }}
                      className={cn(
                        "rounded-2xl border p-3 text-left transition",
                        active
                          ? "border-white/25 bg-[#26262C]"
                          : "border-white/[0.08] bg-[#17171A]"
                      )}
                    >
                      <div
                        className={cn(
                          "mb-2 h-6 w-20 px-2 text-[11px] leading-6 text-white",
                          style === "soft" ? "rounded-2xl" : "rounded-lg"
                        )}
                        style={{ background: previewBubbleGradient }}
                      >
                        Hey!
                      </div>
                      <p className="text-xs font-medium capitalize">{style}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case "notifications":
        return (
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
            {[
              {
                key: "proactiveMessages" as const,
                title: "Proactive messages",
                desc: "Notify when a persona sends an unprompted check-in",
              },
              {
                key: "memoryReminders" as const,
                title: "Memory reminders",
                desc: "Surface upcoming dates and milestones from your vault",
              },
              {
                key: "productUpdates" as const,
                title: "Product updates",
                desc: "Occasional notes on new voice and memory capabilities",
              },
              {
                key: "emailSummaries" as const,
                title: "Email summaries",
                desc: "Weekly digest of saved moments and archive activity",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-[13.5px]">{item.title}</p>
                  <p className="text-xs text-[#F5F5F7]/55">{item.desc}</p>
                </div>
                <Toggle
                  checked={userSettings.notifications[item.key]}
                  accent={accent}
                  label={item.title}
                  onChange={(v) => {
                    void updateNotifications({ [item.key]: v });
                  }}
                />
              </div>
            ))}
          </div>
        );

      case "privacy":
        return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] hover:bg-white/[0.04]"
              >
                <span>Download my data</span>
                <Download className="h-4 w-4 text-[#F5F5F7]/60" />
              </button>
              <button
                type="button"
                onClick={() => addToast("No blocked personas")}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] hover:bg-white/[0.04]"
              >
                <span>Blocked personas</span>
                <span className="text-xs text-[#F5F5F7]/50">0</span>
              </button>
              <button
                type="button"
                onClick={() => addToast("Local browser archive only")}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] hover:bg-white/[0.04]"
              >
                <span>Connected accounts</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px]">Data retention</span>
                <Select
                  value={userSettings.privacy.dataRetention}
                  onValueChange={(val) => {
                    void updatePrivacy(val as "forever" | "1y" | "30d");
                  }}
                >
                  <SelectTrigger
                    aria-label="Data retention"
                    className="h-9 w-auto min-w-[140px] bg-[#17171A] text-[13px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="forever">Keep forever</SelectItem>
                    <SelectItem value="1y">1 year</SelectItem>
                    <SelectItem value="30d">30 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="mt-2 text-xs text-[#F5F5F7]/55">
                Controls how long inactive conversation transcripts are kept.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22]">
              <button
                type="button"
                onClick={() => setShowDeleteAccountDialog(true)}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] font-medium text-[#FCA5A5] hover:bg-[#EF4444]/10"
              >
                <span>Delete my account</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        );

      case "help":
        return (
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
            {[
              { label: "Help center", msg: "Help center articles opened" },
              {
                label: "Contact support",
                msg: "Support email: support@echopersona.app",
              },
              { label: "Report a bug", msg: "Bug report template ready" },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => addToast(row.msg)}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] hover:bg-white/[0.04]"
              >
                <span>{row.label}</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            ))}
          </div>
        );

      case "legal":
        return (
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
            {[
              { label: "Terms of Service", msg: "Terms of Service v1.0" },
              {
                label: "Privacy Policy",
                msg: "Zero-training private archive policy",
              },
              {
                label: "Voice consent policy",
                msg: "Explicit consent required for voice cloning",
              },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => addToast(row.msg)}
                className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[13.5px] hover:bg-white/[0.04]"
              >
                <span>{row.label}</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            ))}
          </div>
        );
    }
  };

  return (
    <>
      <Dialog open={settingsOpen} onOpenChange={handleCloseSettings}>
        <DialogContent
          showCloseButton={false}
          className="glass-surface flex h-[100dvh] w-full max-w-full flex-row overflow-hidden rounded-none border-0 p-0 text-[#F5F5F7] md:h-[min(580px,84dvh)] md:w-[calc(100vw-3rem)] md:max-w-[840px] md:rounded-2xl md:border md:border-white/[0.1]"
        >
          <DialogTitle className="sr-only">Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Manage Echo Persona settings, billing, memory, voice consent, and privacy.
          </DialogDescription>

          {/* Left Sidebar (216px desktop, all 10 items + Log out fit cleanly without clipping) */}
          <aside
            className={cn(
              "flex h-full w-full shrink-0 flex-col border-r border-white/[0.08] bg-[#101014]/55 backdrop-blur-xl md:w-[216px]",
              mobileDetailOpen ? "hidden md:flex" : "flex"
            )}
          >
            <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em]">
                Settings
              </h2>
              <Button
                variant="secondary"
                size="icon-circle"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] md:hidden"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileDetailOpen(true);
                    }}
                    className={cn(
                      "flex min-h-[36px] w-full items-center justify-between rounded-lg px-2.5 text-left text-[13px] transition duration-150 cursor-pointer",
                      active
                        ? "bg-[#222226] font-medium text-[#F5F5F7]"
                        : "text-[#F5F5F7]/70 hover:bg-white/[0.04] hover:text-[#F5F5F7]"
                    )}
                    style={
                      active
                        ? { outline: `1px solid ${accent}45` }
                        : undefined
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className="h-4 w-4"
                        style={active ? { color: accent } : undefined}
                      />
                      {item.label}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#F5F5F7]/35 md:hidden" />
                  </button>
                );
              })}
            </div>

            {/* Pinned Log out */}
            <div className="border-t border-white/[0.08] p-2">
              <button
                type="button"
                onClick={async () => {
                  setSettingsOpen(false);
                  await logout();
                }}
                className="flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-[#FCA5A5] transition hover:bg-[#EF4444]/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </aside>

          {/* Right Content Column */}
          <div
            className={cn(
              "flex min-w-0 flex-1 flex-col bg-transparent",
              mobileDetailOpen ? "flex" : "hidden md:flex"
            )}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5 md:px-5 md:py-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="icon-circle"
                  onClick={() => setMobileDetailOpen(false)}
                  aria-label="Back to settings menu"
                  className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] md:hidden"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Button>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em]">
                  {activeNavMeta.label}
                </h3>
              </div>

              <Button
                variant="secondary"
                size="icon-circle"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div
              ref={contentScrollRef}
              className="flex-1 overflow-y-auto p-4 md:p-5"
            >
              {renderSectionContent()}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialogs */}
      <Dialog open={showCancelSubDialog} onOpenChange={setShowCancelSubDialog}>
        <DialogContent
          showCloseButton={false}
          className="z-[60] max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7]"
        >
          <DialogTitle className="text-base font-semibold">
            Cancel subscription?
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
            You will keep Pro access until{" "}
            {userSettings?.billing.renewalDate ?? "the end of your billing cycle"}.
            Your personas and memories will not be deleted.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowCancelSubDialog(false)}
              className="text-xs text-[#F5F5F7]/75"
            >
              Keep plan
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                await cancelSubscription();
                setShowCancelSubDialog(false);
              }}
              className="rounded-xl bg-[#EF4444] text-xs font-semibold text-white hover:bg-[#EF4444]/90"
            >
              Confirm cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showDeleteMemoriesDialog}
        onOpenChange={(open) => {
          setShowDeleteMemoriesDialog(open);
          if (!open) setDeleteConfirmText("");
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="z-[60] max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7]"
        >
          <DialogTitle className="text-base font-semibold text-[#FCA5A5]">
            Delete all memories?
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
            Type <strong>DELETE</strong> to permanently erase all saved memories
            across every persona.
          </DialogDescription>
          <Input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => {
              setDeleteConfirmText(e.target.value);
              setDeleteMemoriesError(null);
            }}
            placeholder="Type DELETE"
            className="mt-3 h-9 bg-[#17171A] text-xs"
          />
          {deleteMemoriesError && (
            <p className="mt-2 text-xs text-[#FCA5A5]">{deleteMemoriesError}</p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowDeleteMemoriesDialog(false);
                setDeleteConfirmText("");
                setDeleteMemoriesError(null);
              }}
              className="text-xs text-[#F5F5F7]/75"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                if (deleteConfirmText !== "DELETE") {
                  setDeleteMemoriesError("Please type DELETE to confirm.");
                  return;
                }
                const res = await clearAllMemories(deleteConfirmText);
                if (!res.ok) {
                  setDeleteMemoriesError(res.error || "Could not delete memories");
                  return;
                }
                setShowDeleteMemoriesDialog(false);
                setDeleteConfirmText("");
                setDeleteMemoriesError(null);
              }}
              className="rounded-xl bg-[#EF4444] text-xs font-semibold text-white hover:bg-[#EF4444]/90"
            >
              Delete all
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showConsentWarningDialog}
        onOpenChange={setShowConsentWarningDialog}
      >
        <DialogContent
          showCloseButton={false}
          className="z-[60] max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7]"
        >
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-[#FBBF24]">
            <AlertTriangle className="h-4 w-4" />
            Disable consent verification?
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
            Voice cloning without explicit consent verification increases misuse
            risk. Are you sure you want to disable this check?
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowConsentWarningDialog(false)}
              className="text-xs text-[#F5F5F7]/75"
            >
              Keep ON
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                await updateVoiceControls(false);
                setShowConsentWarningDialog(false);
              }}
              className="rounded-xl bg-[#F59E0B] text-xs font-semibold text-[#101012] hover:bg-[#F59E0B]/90"
            >
              Disable
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showDeleteAccountDialog}
        onOpenChange={(open) => {
          setShowDeleteAccountDialog(open);
          if (!open) {
            setAccountDeleteConfirmText("");
            setAccountDeleteError(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="z-[60] max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7]"
        >
          <DialogTitle className="text-base font-semibold text-[#FCA5A5]">
            Delete account?
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
            Type <strong>DELETE</strong> to permanently delete your account,
            personas, memories, messages, and cloned voices.
          </DialogDescription>
          <Input
            type="text"
            value={accountDeleteConfirmText}
            onChange={(e) => {
              setAccountDeleteConfirmText(e.target.value);
              setAccountDeleteError(null);
            }}
            placeholder="Type DELETE"
            className="mt-3 h-9 bg-[#17171A] text-xs"
          />
          {accountDeleteError && (
            <p className="mt-2 text-xs text-[#FCA5A5]">{accountDeleteError}</p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowDeleteAccountDialog(false);
                setAccountDeleteConfirmText("");
                setAccountDeleteError(null);
              }}
              className="text-xs text-[#F5F5F7]/75"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                if (accountDeleteConfirmText !== "DELETE") {
                  setAccountDeleteError("Please type DELETE to confirm.");
                  return;
                }
                const res = await deleteUserAccount(accountDeleteConfirmText);
                if (!res.ok) {
                  setAccountDeleteError(res.error || "Could not delete account");
                  return;
                }
                setShowDeleteAccountDialog(false);
                setAccountDeleteConfirmText("");
                setAccountDeleteError(null);
                setSettingsOpen(false);
              }}
              className="rounded-xl bg-[#EF4444] text-xs font-semibold text-white hover:bg-[#EF4444]/90"
            >
              Delete account
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Keyboard Shortcuts Modal */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-w-sm overflow-hidden rounded-3xl border border-white/[0.08] bg-[#17171A] p-0 text-[#F5F5F7] shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
        >
          <DialogDescription className="sr-only">
            Available keyboard shortcuts in Echo Persona.
          </DialogDescription>
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
            <DialogTitle className="flex items-center gap-2 text-[17px] font-semibold">
              <Keyboard className="h-5 w-5 text-[#F5F5F7]/75" />
              Keyboard shortcuts
            </DialogTitle>
            <Button
              variant="secondary"
              size="icon-circle"
              onClick={() => setShortcutsOpen(false)}
              aria-label="Close shortcuts"
              className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="divide-y divide-white/[0.08] p-4">
            {[
              { label: "Send message", keys: "Enter" },
              { label: "New line in message", keys: "Shift + Enter" },
              { label: "Open Settings", keys: "Ctrl + ," },
              { label: "Keyboard shortcuts", keys: "Ctrl + /" },
              { label: "Close active modal", keys: "Esc" },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-3 text-[13.5px]"
              >
                <span className="text-[#F5F5F7]/85">{row.label}</span>
                <kbd className="rounded-lg border border-white/[0.1] bg-[#242428] px-2.5 py-1 font-mono text-xs text-[#F5F5F7]/75">
                  {row.keys}
                </kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
