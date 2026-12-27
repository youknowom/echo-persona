"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { cn } from "@/lib/utils";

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
  "#E59A3E",
  "#9B72CF",
  "#3FA67E",
  "#5B8DEF",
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
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white",
        !checked && "bg-[#3A3A3C]"
      )}
      style={checked ? { backgroundColor: accent } : undefined}
    >
      <span
        className={cn(
          "block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-5.5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function SettingsModal() {
  const settingsOpen = useEchoStore((s) => s.settingsOpen);
  const setSettingsOpen = useEchoStore((s) => s.setSettingsOpen);
  const shortcutsOpen = useEchoStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useEchoStore((s) => s.setShortcutsOpen);
  const personas = useEchoStore((s) => s.personas);
  const activePersonaId = useEchoStore((s) => s.activePersonaId);
  const userSettings = useEchoStore((s) => s.userSettings);

  const updateUserSettings = useEchoStore((s) => s.updateUserSettings);
  const setThemeAccentColor = useEchoStore((s) => s.setThemeAccentColor);
  const clearAllMemories = useEchoStore((s) => s.clearAllMemories);
  const deleteVoiceForPersona = useEchoStore((s) => s.deleteVoiceForPersona);
  const setActivePersona = useEchoStore((s) => s.setActivePersona);
  const setInspectorTab = useEchoStore((s) => s.setInspectorTab);
  const setInspectorOpen = useEchoStore((s) => s.setInspectorOpen);
  const resetDemoData = useEchoStore((s) => s.resetDemoData);
  const addToast = useEchoStore((s) => s.addToast);

  const [section, setSection] = useState<SettingsSection>("general");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // Sub-interactions & dialogs
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(userSettings.profile.name);
  const [draftEmail, setDraftEmail] = useState(userSettings.profile.email);
  const [showCancelSubDialog, setShowCancelSubDialog] = useState(false);
  const [showDeleteMemoriesDialog, setShowDeleteMemoriesDialog] =
    useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [showConsentWarningDialog, setShowConsentWarningDialog] =
    useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = useState(false);

  const contentScrollRef = useRef<HTMLDivElement>(null);

  const activePersona =
    personas.find((p) => p.id === activePersonaId) ?? personas[0];
  const accent = userSettings.appearance.accentColor || activePersona.accentColor;

  useEffect(() => {
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [section]);

  useEffect(() => {
    if (!settingsOpen) {
      setMobileDetailOpen(false);
    }
  }, [settingsOpen]);

  useEffect(() => {
    if (!settingsOpen && !shortcutsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, shortcutsOpen, setSettingsOpen, setShortcutsOpen]);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: userSettings.profile,
      personas: personas.map((p) => ({
        name: p.name,
        relationship: p.relationship,
        memories: p.memories,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "echo-persona-archive.json";
    a.click();
    URL.revokeObjectURL(url);
    addToast("Downloaded echo-persona-archive.json");
  };

  const totalMemories = personas.reduce((acc, p) => acc + p.memories.length, 0);
  const memoryMetric = userSettings.billing.metrics.find(
    (m) => m.id === "memory"
  );
  const memorySizeLabel = memoryMetric
    ? `${memoryMetric.used} ${memoryMetric.unit ?? "MB"}`
    : "0 MB";
  const enabledMemoryPersonas = personas.filter(
    (p) => !userSettings.memoryControls.disabledPersonaIds.includes(p.id)
  ).length;
  const clonedVoices = personas.filter((p) => p.voiceCloned);

  const activeNavMeta =
    NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const renderSectionContent = () => {
    switch (section) {
      case "general":
        return (
          <div className="space-y-4">
            {/* Profile Card */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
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
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Display name"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-2 text-sm text-[#F5F5F7] focus:outline-none"
                  />
                  <input
                    type="email"
                    value={draftEmail}
                    onChange={(e) => setDraftEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-2 text-sm text-[#F5F5F7] focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="rounded-xl px-3 py-1.5 text-xs text-[#F5F5F7]/70 hover:bg-white/[0.06]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!draftName.trim()) return;
                        updateUserSettings((prev) => ({
                          ...prev,
                          profile: {
                            ...prev.profile,
                            name: draftName.trim(),
                            email: draftEmail.trim() || prev.profile.email,
                          },
                        }));
                        setEditingProfile(false);
                        addToast("Profile updated");
                      }}
                      className="rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Save
                    </button>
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
                  className="flex min-h-[48px] w-full items-center justify-between px-4 text-left text-[15px] transition hover:bg-white/[0.04]"
                >
                  <span>Edit profile</span>
                  <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
                </button>
              )}
            </div>

            {/* Preferences Card */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
                <span className="text-[15px]">Language</span>
                <select
                  aria-label="Language"
                  value={userSettings.profile.language}
                  onChange={(e) => {
                    updateUserSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, language: e.target.value },
                    }));
                    addToast(`Language set to ${e.target.value}`);
                  }}
                  className="rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-1.5 text-[13px] text-[#F5F5F7] focus:outline-none"
                >
                  <option value="English (India)">English (India)</option>
                  <option value="English (US)">English (US)</option>
                  <option value="Hinglish">Hinglish</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>

              <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
                <span className="text-[15px]">Default persona</span>
                <select
                  aria-label="Default persona"
                  value={userSettings.profile.defaultPersonaId}
                  onChange={(e) => {
                    updateUserSettings((prev) => ({
                      ...prev,
                      profile: {
                        ...prev.profile,
                        defaultPersonaId: e.target.value,
                      },
                    }));
                    addToast("Default startup persona updated");
                  }}
                  className="rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-1.5 text-[13px] text-[#F5F5F7] focus:outline-none"
                >
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
                <span className="text-[15px]">Timezone</span>
                <select
                  aria-label="Timezone"
                  value={userSettings.profile.timezone}
                  onChange={(e) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, timezone: e.target.value },
                    }))
                  }
                  className="max-w-[200px] truncate rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-1.5 text-[13px] text-[#F5F5F7] focus:outline-none"
                >
                  <option value="Asia/Kolkata (IST, UTC+5:30)">
                    Asia/Kolkata (IST)
                  </option>
                  <option value="America/Los_Angeles (PST)">
                    America/Los_Angeles
                  </option>
                  <option value="Europe/London (GMT)">Europe/London</option>
                </select>
              </div>
            </div>
          </div>
        );

      case "account":
        return (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex min-h-[52px] items-center justify-between px-4">
                <span className="text-[15px]">Email</span>
                <span className="text-[13px] text-[#F5F5F7]/62">
                  {userSettings.profile.email}
                </span>
              </div>
              <div className="flex min-h-[52px] items-center justify-between px-4">
                <span className="text-[15px]">Passkey &amp; 2FA</span>
                <span className="rounded-full bg-[#30D158]/15 px-2.5 py-0.5 text-xs font-medium text-[#30D158]">
                  Enabled
                </span>
              </div>
              <button
                type="button"
                onClick={() => addToast("Signed out other sessions")}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] transition hover:bg-white/[0.04]"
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[17px] font-semibold">
                    {userSettings.billing.planName} Plan
                  </span>
                  <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium">
                    {userSettings.billing.priceLabel}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-[#F5F5F7]/62">
                  {userSettings.billing.subscriptionCancelled
                    ? `Ends on ${userSettings.billing.renewalDate}`
                    : `Renews on ${userSettings.billing.renewalDate}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextPlan =
                    userSettings.billing.planName === "Pro" ? "Free" : "Pro";
                  updateUserSettings((prev) => ({
                    ...prev,
                    billing: {
                      ...prev.billing,
                      planName: nextPlan,
                      priceLabel:
                        nextPlan === "Pro" ? "$18 / month" : "$0 / month",
                      subscriptionCancelled: false,
                    },
                  }));
                  addToast(`Switched to ${nextPlan} plan`);
                }}
                className="min-h-[40px] rounded-full px-4 text-[13px] font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: accent }}
              >
                {userSettings.billing.planName === "Pro"
                  ? "Manage plan"
                  : "Upgrade to Pro"}
              </button>
            </div>

            {/* Usage Card with Progress Bars */}
            <div className="space-y-4 rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
              {userSettings.billing.metrics.map((m) => {
                const pct = Math.min(100, Math.round((m.used / m.limit) * 100));
                const barColor =
                  pct >= 100 ? "#EF4444" : pct >= 80 ? "#F59E0B" : accent;
                return (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="font-medium text-[#F5F5F7]">
                        {m.label}
                      </span>
                      <span className="font-mono text-[#F5F5F7]/75">
                        {m.used.toLocaleString()} / {m.limit.toLocaleString()}
                        {m.unit ? ` ${m.unit}` : ""} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <p className="text-xs text-[#F5F5F7]/42">
                      {pct >= 100
                        ? "Limit reached — upgrade to continue"
                        : m.caption}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Payment Method */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex min-h-[52px] items-center justify-between px-4">
                <div>
                  <p className="text-[15px] font-medium">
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
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {userSettings.billing.invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex min-h-[48px] items-center justify-between px-4 text-[13px]"
                >
                  <span className="text-[#F5F5F7]/85">{inv.date}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono">{inv.amount}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs",
                        inv.status === "Paid"
                          ? "bg-[#30D158]/15 text-[#30D158]"
                          : "bg-[#EF4444]/15 text-[#FCA5A5]"
                      )}
                    >
                      {inv.status}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addToast(`Downloaded invoice for ${inv.date}`)
                      }
                      aria-label={`Download invoice ${inv.date}`}
                      className="rounded-lg p-1.5 text-[#F5F5F7]/60 hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Cancel Subscription */}
            {!userSettings.billing.subscriptionCancelled && (
              <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22]">
                <button
                  type="button"
                  onClick={() => setShowCancelSubDialog(true)}
                  className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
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
            <div className="grid grid-cols-3 gap-2 rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4 text-center">
              <div>
                <p className="text-[20px] font-semibold">
                  {totalMemories.toLocaleString()}
                </p>
                <p className="text-xs text-[#F5F5F7]/55">Memories stored</p>
              </div>
              <div>
                <p className="text-[20px] font-semibold">{memorySizeLabel}</p>
                <p className="text-xs text-[#F5F5F7]/55">Total size</p>
              </div>
              <div>
                <p className="text-[20px] font-semibold">
                  {enabledMemoryPersonas} / {personas.length}
                </p>
                <p className="text-xs text-[#F5F5F7]/55">Memory enabled</p>
              </div>
            </div>

            {/* Per-Persona Memory List */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {personas.map((p) => {
                const enabled =
                  !userSettings.memoryControls.disabledPersonaIds.includes(
                    p.id
                  );
                return (
                  <div key={p.id} className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <PersonaAvatar
                          persona={p}
                          state="idle"
                          size="xs"
                          showPresence={false}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-medium">
                            {p.name}
                          </p>
                          <p className="text-xs text-[#F5F5F7]/55">
                            {p.memories.length} memories • Updated today
                          </p>
                        </div>
                      </div>
                      <Toggle
                        checked={enabled}
                        accent={accent}
                        label={`Enable memory for ${p.name}`}
                        onChange={(next) => {
                          updateUserSettings((prev) => ({
                            ...prev,
                            memoryControls: {
                              ...prev.memoryControls,
                              disabledPersonaIds: next
                                ? prev.memoryControls.disabledPersonaIds.filter(
                                    (id) => id !== p.id
                                  )
                                : [
                                    ...prev.memoryControls.disabledPersonaIds,
                                    p.id,
                                  ],
                            },
                          }));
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
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[15px]">Remember new conversations</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Save preferences &amp; dates automatically
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.rememberNewConversations}
                  accent={accent}
                  label="Remember new conversations"
                  onChange={(v) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      memoryControls: {
                        ...prev.memoryControls,
                        rememberNewConversations: v,
                      },
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[15px]">Proactive follow-ups</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Let personas ask follow-up questions
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.proactiveFollowUps}
                  accent={accent}
                  label="Proactive follow-ups"
                  onChange={(v) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      memoryControls: {
                        ...prev.memoryControls,
                        proactiveFollowUps: v,
                      },
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-[15px]">Use memories across personas</p>
                  <p className="text-xs text-[#F5F5F7]/55">
                    Default OFF — personas stay separate
                  </p>
                </div>
                <Toggle
                  checked={userSettings.memoryControls.crossPersonaMemory}
                  accent={accent}
                  label="Use memories across personas"
                  onChange={(v) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      memoryControls: {
                        ...prev.memoryControls,
                        crossPersonaMemory: v,
                      },
                    }))
                  }
                />
              </div>
            </div>

            {/* Export + Delete All */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] transition hover:bg-white/[0.04]"
              >
                <span>Export my data (JSON)</span>
                <Download className="h-4 w-4 text-[#F5F5F7]/60" />
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteMemoriesDialog(true)}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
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
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              {clonedVoices.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#F5F5F7]/55">
                  No cloned voices in your archive yet.
                </div>
              ) : (
                clonedVoices.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[15px] font-medium">
                          {p.voiceLabel}
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs",
                            p.consentVerifiedAt
                              ? "bg-[#30D158]/15 text-[#30D158]"
                              : "bg-[#F59E0B]/15 text-[#FBBF24]"
                          )}
                        >
                          {p.consentVerifiedAt ? "Verified" : "Pending"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#F5F5F7]/55">
                        {p.name} • {p.consentVerifiedAt ?? "Awaiting consent"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deleteVoiceForPersona(p.id);
                        addToast(`Removed cloned voice for ${p.name}`);
                      }}
                      aria-label={`Delete voice for ${p.name}`}
                      className="rounded-xl p-2 text-[#FCA5A5] hover:bg-[#EF4444]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
              <div>
                <p className="text-[15px]">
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
                    updateUserSettings((prev) => ({
                      ...prev,
                      voiceControls: { requireConsentCheck: true },
                    }));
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
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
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
                        updateUserSettings((prev) => ({
                          ...prev,
                          appearance: { ...prev.appearance, mode: m.id },
                        }));
                        addToast(`Theme mode: ${m.label}`);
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

            {/* Theme Color Swatches */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
              <p className="mb-3 text-[13px] font-medium text-[#F5F5F7]/65">
                Accent Color
              </p>
              <div className="flex items-center gap-3">
                {ACCENT_SWATCHES.map((swatch) => {
                  const selected =
                    userSettings.appearance.accentColor === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Select accent ${swatch}`}
                      onClick={() => {
                        setThemeAccentColor(swatch);
                        addToast("Accent color updated");
                      }}
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full transition",
                        selected &&
                          "ring-2 ring-[#F5F5F7] ring-offset-2 ring-offset-[#1E1E22]"
                      )}
                      style={{ backgroundColor: swatch }}
                    >
                      {selected && <Check className="h-4 w-4 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat Bubble Style */}
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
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
                      onClick={() =>
                        updateUserSettings((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            bubbleStyle: style,
                          },
                        }))
                      }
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
                        style={{ backgroundColor: accent }}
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
          <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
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
                  <p className="text-[15px]">{item.title}</p>
                  <p className="text-xs text-[#F5F5F7]/55">{item.desc}</p>
                </div>
                <Toggle
                  checked={userSettings.notifications[item.key]}
                  accent={accent}
                  label={item.title}
                  onChange={(v) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      notifications: { ...prev.notifications, [item.key]: v },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        );

      case "privacy":
        return (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/[0.04]"
              >
                <span>Download my data</span>
                <Download className="h-4 w-4 text-[#F5F5F7]/60" />
              </button>
              <button
                type="button"
                onClick={() => addToast("No blocked personas")}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/[0.04]"
              >
                <span>Blocked personas</span>
                <span className="text-xs text-[#F5F5F7]/50">0</span>
              </button>
              <button
                type="button"
                onClick={() => addToast("Local browser archive only")}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/[0.04]"
              >
                <span>Connected accounts</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            </div>

            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px]">Data retention</span>
                <select
                  aria-label="Data retention"
                  value={userSettings.privacy.dataRetention}
                  onChange={(e) =>
                    updateUserSettings((prev) => ({
                      ...prev,
                      privacy: {
                        dataRetention: e.target.value as
                          | "forever"
                          | "1y"
                          | "30d",
                      },
                    }))
                  }
                  className="rounded-xl border border-white/[0.08] bg-[#17171A] px-3 py-1.5 text-[13px] text-[#F5F5F7] focus:outline-none"
                >
                  <option value="forever">Keep forever</option>
                  <option value="1y">1 year</option>
                  <option value="30d">30 days</option>
                </select>
              </div>
              <p className="mt-2 text-xs text-[#F5F5F7]/55">
                Controls how long inactive conversation transcripts are kept.
              </p>
            </div>

            <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22]">
              <button
                type="button"
                onClick={() => setShowDeleteAccountDialog(true)}
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] font-medium text-[#FCA5A5] hover:bg-[#EF4444]/10"
              >
                <span>Delete my account</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        );

      case "help":
        return (
          <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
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
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/[0.04]"
              >
                <span>{row.label}</span>
                <ChevronRight className="h-4 w-4 text-[#F5F5F7]/42" />
              </button>
            ))}
          </div>
        );

      case "legal":
        return (
          <div className="rounded-[20px] border border-white/[0.08] bg-[#1E1E22] divide-y divide-white/[0.08]">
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
                className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/[0.04]"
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
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center md:p-6">
            <motion.div
              key="settings-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSettingsOpen(false)}
              className="fixed inset-0 hidden bg-black/65 backdrop-blur-sm md:block"
            />

            <motion.div
              key="settings-modal"
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-[100dvh] w-full overflow-hidden bg-[#17171A] text-[#F5F5F7] shadow-[0_12px_40px_rgba(0,0,0,0.55)] md:h-[85dvh] md:max-h-[720px] md:max-w-[920px] md:rounded-3xl md:border md:border-white/[0.08]"
            >
              {/* Left Sidebar (Desktop always visible; Mobile visible when !mobileDetailOpen) */}
              <aside
                className={cn(
                  "flex h-full w-full shrink-0 flex-col border-r border-white/[0.08] bg-[#141416] md:w-[240px]",
                  mobileDetailOpen ? "hidden md:flex" : "flex"
                )}
              >
                <div className="flex items-center justify-between px-5 pt-5 pb-3">
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                    Settings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Close settings"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F7]/60 hover:bg-white/[0.06] md:hidden"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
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
                          "flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-[15px] transition duration-150",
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
                        <span className="flex items-center gap-3">
                          <Icon
                            className="h-4 w-4"
                            style={active ? { color: accent } : undefined}
                          />
                          {item.label}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#F5F5F7]/35 md:hidden" />
                      </button>
                    );
                  })}
                </div>

                {/* Pinned Log out */}
                <div className="border-t border-white/[0.08] p-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      addToast("Logged out of local session");
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              </aside>

              {/* Right Content Column */}
              <div
                className={cn(
                  "flex min-w-0 flex-1 flex-col bg-[#17171A]",
                  mobileDetailOpen ? "flex" : "hidden md:flex"
                )}
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5 md:px-6 md:py-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileDetailOpen(false)}
                      aria-label="Back to settings menu"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F7]/75 hover:bg-white/[0.06] md:hidden"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <h3 className="text-[17px] font-semibold tracking-[-0.02em]">
                      {activeNavMeta.label}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Close settings"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F7]/60 hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div
                  ref={contentScrollRef}
                  className="flex-1 overflow-y-auto p-4 md:p-6"
                >
                  {renderSectionContent()}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Dialogs */}
      <AnimatePresence>
        {showCancelSubDialog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7] shadow-2xl">
              <h4 className="text-base font-semibold">Cancel subscription?</h4>
              <p className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
                You will keep Pro access until {userSettings.billing.renewalDate}
                . Your personas and memories will not be deleted.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCancelSubDialog(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#F5F5F7]/75 hover:bg-white/[0.06]"
                >
                  Keep plan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateUserSettings((prev) => ({
                      ...prev,
                      billing: { ...prev.billing, subscriptionCancelled: true },
                    }));
                    setShowCancelSubDialog(false);
                    addToast("Subscription cancelled");
                  }}
                  className="rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white"
                >
                  Confirm cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeleteMemoriesDialog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7] shadow-2xl">
              <h4 className="text-base font-semibold text-[#FCA5A5]">
                Delete all memories?
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
                Type <strong>DELETE</strong> to permanently erase all saved
                memories across every persona.
              </p>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="mt-3 w-full rounded-xl border border-white/[0.1] bg-[#17171A] px-3 py-2 text-xs text-[#F5F5F7] focus:outline-none"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteMemoriesDialog(false);
                    setDeleteConfirmText("");
                  }}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#F5F5F7]/75 hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmText !== "DELETE"}
                  onClick={() => {
                    clearAllMemories();
                    setShowDeleteMemoriesDialog(false);
                    setDeleteConfirmText("");
                    addToast("All memories deleted");
                  }}
                  className="rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  Delete all
                </button>
              </div>
            </div>
          </div>
        )}

        {showConsentWarningDialog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7] shadow-2xl">
              <div className="flex items-center gap-2 text-[#FBBF24]">
                <AlertTriangle className="h-4 w-4" />
                <h4 className="text-base font-semibold">
                  Disable consent verification?
                </h4>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
                Voice cloning without explicit consent verification increases
                misuse risk. Are you sure you want to disable this check?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConsentWarningDialog(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#F5F5F7]/75 hover:bg-white/[0.06]"
                >
                  Keep ON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateUserSettings((prev) => ({
                      ...prev,
                      voiceControls: { requireConsentCheck: false },
                    }));
                    setShowConsentWarningDialog(false);
                  }}
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#101012]"
                >
                  Disable
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeleteAccountDialog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-3xl border border-white/[0.08] bg-[#1E1E22] p-6 text-[#F5F5F7] shadow-2xl">
              <h4 className="text-base font-semibold text-[#FCA5A5]">
                Delete account?
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-[#F5F5F7]/65">
                This resets your local Echo Persona archive and removes all
                custom personas.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteAccountDialog(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#F5F5F7]/75 hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setShowDeleteAccountDialog(false);
                    setSettingsOpen(false);
                    addToast("Local archive reset");
                  }}
                  className="rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Modal */}
      <AnimatePresence>
        {shortcutsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              key="shortcuts-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShortcutsOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />

            <motion.div
              key="shortcuts-modal"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-white/[0.08] bg-[#17171A] text-[#F5F5F7] shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
                <span className="flex items-center gap-2 text-[17px] font-semibold">
                  <Keyboard className="h-5 w-5 text-[#F5F5F7]/75" />
                  Keyboard shortcuts
                </span>
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(false)}
                  aria-label="Close shortcuts"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F7]/60 hover:bg-white/[0.06] hover:text-[#F5F5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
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
                    className="flex items-center justify-between py-3 text-[15px]"
                  >
                    <span className="text-[#F5F5F7]/85">{row.label}</span>
                    <kbd className="rounded-lg border border-white/[0.1] bg-[#242428] px-2.5 py-1 font-mono text-xs text-[#F5F5F7]/75">
                      {row.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
