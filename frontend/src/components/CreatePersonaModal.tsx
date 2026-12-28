"use client";

import { useState } from "react";
import {
  X,
  Heart,
  Users,
  Lightbulb,
  BookOpen,
  Mic,
  Check,
  Upload,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  FileText,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { echoApi } from "@/lib/apiClient";
import { AvatarState, Persona, RelationshipType } from "@/types/persona";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const TYPE_CARDS: {
  id: RelationshipType;
  label: string;
  desc: string;
  icon: typeof Heart;
  defaultAccent: string;
  defaultGradient: string;
}[] = [
  {
    id: "partner",
    label: "Partner",
    desc: "Warm, caring & emotionally attuned",
    icon: Heart,
    defaultAccent: "#E8A0B4",
    defaultGradient: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
  },
  {
    id: "friend",
    label: "Friend",
    desc: "Casual, witty & supportive buddy",
    icon: Users,
    defaultAccent: "#FBBF24",
    defaultGradient: "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
  },
  {
    id: "mentor",
    label: "Mentor",
    desc: "Sharp, grounded & honest guidance",
    icon: Lightbulb,
    defaultAccent: "#A78BFA",
    defaultGradient: "linear-gradient(135deg, #5F439E 0%, #48317C 100%)",
  },
  {
    id: "memorial",
    label: "Memorial",
    desc: "Gentle archive of shared memories",
    icon: BookOpen,
    defaultAccent: "#5EEAD4",
    defaultGradient: "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
  },
];

const LOOK_PRESETS: {
  id: string;
  label: string;
  avatarUrl: string;
  appearance: Persona["appearance"];
}[] = [
  {
    id: "look-1",
    label: "Rose",
    avatarUrl: "/avatar/portrait.png",
    appearance: {
      skinTone: "#E6B89C",
      hairColor: "#23191E",
      hairStyle: "long-wavy",
      outfitColor: "#9F1239",
      eyeColor: "#1F1619",
      accessory: "earrings",
    },
  },
  {
    id: "look-2",
    label: "Amber",
    avatarUrl: "/avatars/kabir.jpg",
    appearance: {
      skinTone: "#D9A47F",
      hairColor: "#1A1412",
      hairStyle: "short-tousled",
      outfitColor: "#B45309",
      eyeColor: "#1A1412",
      accessory: "none",
    },
  },
  {
    id: "look-3",
    label: "Violet",
    avatarUrl: "/avatars/meera.jpg",
    appearance: {
      skinTone: "#C68B6B",
      hairColor: "#1A1624",
      hairStyle: "bob",
      outfitColor: "#5B21B6",
      eyeColor: "#1A1624",
      accessory: "glasses",
    },
  },
  {
    id: "look-4",
    label: "Silver",
    avatarUrl: "/avatars/dadaji.jpg",
    appearance: {
      skinTone: "#C9A185",
      hairColor: "#B8B5B2",
      hairStyle: "silver-classic",
      outfitColor: "#334155",
      eyeColor: "#272320",
      accessory: "glasses",
    },
  },
];

const AVAILABLE_SKILLS: { id: string; label: string; memorialOnly?: boolean }[] = [
  { id: "Companion chat", label: "Companion chat" },
  { id: "Daily check-ins", label: "Daily check-ins" },
  { id: "Reminders", label: "Reminders" },
  { id: "Study buddy", label: "Study buddy" },
  { id: "Motivation coach", label: "Motivation coach" },
  { id: "Storyteller", label: "Storyteller" },
  { id: "Language practice", label: "Language practice" },
  { id: "Grief support", label: "Grief support", memorialOnly: true },
];

const STEPS = [
  "Identity",
  "Avatar",
  "Voice",
  "Memories",
  "Skills",
  "Review",
] as const;

interface LearnedMemoryDraft {
  content: string;
  type: "episodic" | "semantic" | "emotional" | "relational" | "procedural";
  category: "preference" | "event" | "person" | "habit";
  importanceScore: number;
  emotionTag: string;
  checked: boolean;
}

export function CreatePersonaModal() {
  const studioOpen = useEchoStore((s) => s.studioOpen);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const createPersona = useEchoStore((s) => s.createPersona);

  const [step, setStep] = useState(0);

  // Step 1: Identity
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<RelationshipType>("partner");
  const [petName, setPetName] = useState("");
  const [languageScript, setLanguageScript] = useState<
    "roman-hinglish" | "devanagari" | "english"
  >("roman-hinglish");
  const [description, setDescription] = useState("");
  const [warmth, setWarmth] = useState(85);
  const [humor, setHumor] = useState(72);
  const [curiosity, setCuriosity] = useState(88);

  // Step 2: Avatar
  const [selectedPresetId, setSelectedPresetId] = useState(LOOK_PRESETS[0].id);
  const [previewState, setPreviewState] = useState<AvatarState>("idle");

  // Step 3: Voice & Consent
  const [voiceSampleAttached, setVoiceSampleAttached] = useState(false);
  const [voiceVerifying, setVoiceVerifying] = useState(false);
  const [voiceVerified, setVoiceVerified] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [voiceNoteReplies, setVoiceNoteReplies] = useState(true);

  // Step 4: Memories Import
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [learnedMemories, setLearnedMemories] = useState<LearnedMemoryDraft[]>([]);
  const [learnedDates, setLearnedDates] = useState<string[]>([]);

  // Step 5: Skills
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    "Companion chat",
    "Daily check-ins",
  ]);
  const [customSkill, setCustomSkill] = useState("");

  // Errors & Submission
  const [submitted, setSubmitted] = useState(false);
  const [creating, setCreating] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedCard =
    TYPE_CARDS.find((c) => c.id === relationship) ?? TYPE_CARDS[0];
  const selectedPreset =
    LOOK_PRESETS.find((l) => l.id === selectedPresetId) ?? LOOK_PRESETS[0];

  const isNameValid = name.trim().length >= 2;
  const isConsentSatisfied =
    !voiceSampleAttached || (voiceVerified && consentChecked);

  const previewPersona: Persona = {
    id: "preview",
    name: name.trim() || "Preview",
    tagline: selectedCard.label,
    relationship,
    accentColor: selectedCard.defaultAccent,
    bubbleGradient: selectedCard.defaultGradient,
    avatarUrl: selectedPreset.avatarUrl,
    appearance: selectedPreset.appearance,
    unreadCount: 0,
    voiceCloned: voiceVerified && consentChecked,
    voiceLabel: "Preview",
    voiceMinutesUsed: 0,
    voiceMinutesLimit: 120,
    proactiveEnabled: relationship !== "memorial",
    catchphrase: "",
    skills: selectedSkills,
    traits: { warmth, humor, curiosity },
    memories: [],
    files: [],
    activities: [],
    messages: [],
  };

  const resetAll = () => {
    setStep(0);
    setName("");
    setPetName("");
    setDescription("");
    setVoiceSampleAttached(false);
    setVoiceVerifying(false);
    setVoiceVerified(false);
    setConsentChecked(false);
    setImportText("");
    setImportError(null);
    setLearnedMemories([]);
    setLearnedDates([]);
    setSelectedSkills(["Companion chat", "Daily check-ins"]);
    setCustomSkill("");
    setSubmitted(false);
    setServerError(null);
  };

  const handleAttachVoiceSample = () => {
    if (voiceSampleAttached) {
      setVoiceSampleAttached(false);
      setVoiceVerifying(false);
      setVoiceVerified(false);
      setConsentChecked(false);
      return;
    }
    setVoiceSampleAttached(true);
    setVoiceVerifying(true);
    setVoiceVerified(false);
    setTimeout(() => {
      setVoiceVerifying(false);
      setVoiceVerified(true);
    }, 450);
  };

  const handleParseImport = async () => {
    if (importText.trim().length < 10) {
      setImportError("Paste or upload at least a few lines of chat or notes.");
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const res = await echoApi.importPreview({
        personaName: name.trim() || "Persona",
        text: importText,
      });
      setLearnedMemories(
        res.memories.map((m) => ({
          content: m.content,
          type:
            m.type === "preference"
              ? "semantic"
              : (m.type as LearnedMemoryDraft["type"]),
          category: m.category,
          importanceScore: m.importanceScore,
          emotionTag: m.emotionTag,
          checked: true,
        }))
      );
      setLearnedDates(res.importantDates);
      if (!petName.trim() && res.soulHints.suggestedPetName) {
        setPetName(res.soulHints.suggestedPetName);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Could not parse text");
    } finally {
      setImporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      setImportText(txt.slice(0, 28000));
      setImportError(null);
    } catch {
      setImportError("Could not read file text. Try a .txt export.");
    }
    e.target.value = "";
  };

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleAddCustomSkill = () => {
    const clean = customSkill.trim();
    if (!clean) return;
    if (!selectedSkills.includes(clean)) {
      setSelectedSkills((prev) => [...prev, clean]);
    }
    setCustomSkill("");
  };

  const handleNext = () => {
    if (step === 0 && !isNameValid) {
      setSubmitted(true);
      return;
    }
    setServerError(null);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleFinalCreate = async () => {
    setSubmitted(true);
    setServerError(null);
    if (!isNameValid) {
      setStep(0);
      return;
    }
    if (!isConsentSatisfied) {
      setStep(2);
      return;
    }

    setCreating(true);
    const checkedMems = learnedMemories
      .filter((m) => m.checked)
      .map((m) => ({
        content: m.content,
        type: m.type,
        category: m.category,
        importanceScore: m.importanceScore,
        emotionTag: m.emotionTag,
      }));

    const res = await createPersona({
      name: name.trim(),
      relationship,
      petName: petName.trim() || undefined,
      languageScript,
      description: description.trim() || undefined,
      avatarUrl: selectedPreset.avatarUrl,
      appearance: selectedPreset.appearance,
      skills: selectedSkills,
      voiceNoteReplies,
      traits: { warmth, humor, curiosity },
      initialMemories: checkedMems,
      requestVoiceClone: voiceSampleAttached,
      consentVerified: voiceVerified && consentChecked,
    });
    setCreating(false);

    if (!res.ok) {
      setServerError(res.error ?? "Failed to create persona");
      return;
    }

    resetAll();
  };

  const checkedCount = learnedMemories.filter((m) => m.checked).length;

  return (
    <Dialog
      open={studioOpen}
      onOpenChange={(open) => {
        setStudioOpen(open);
        if (!open) setServerError(null);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="glass-surface flex h-[100dvh] w-full max-w-full flex-col overflow-hidden rounded-none border-0 p-0 text-[#F5F5F7] md:h-auto md:max-h-[88dvh] md:w-[calc(100vw-2rem)] md:max-w-[580px] md:rounded-2xl md:border md:border-white/[0.1]"
      >
        {/* Header + Step Progress */}
        <div className="shrink-0 border-b border-white/[0.08] px-5 pt-3.5 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-[16px] font-semibold tracking-[-0.01em]">
                {step === STEPS.length - 1
                  ? `Meet ${name.trim() || "your persona"}`
                  : "Create Persona"}
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[#F5F5F7]/55">
                Step {step + 1} of {STEPS.length} — {STEPS[step]}
              </DialogDescription>
            </div>
            <Button
              variant="secondary"
              size="icon-circle"
              onClick={() => setStudioOpen(false)}
              aria-label="Close studio"
              className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="mt-3 flex gap-1.5">
            {STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className="group flex flex-1 flex-col gap-1 cursor-pointer"
                aria-label={`Go to step ${idx + 1}: ${label}`}
              >
                <span
                  className="h-1 w-full rounded-full transition"
                  style={{
                    backgroundColor:
                      idx <= step
                        ? selectedCard.defaultAccent
                        : "rgba(255,255,255,0.12)",
                  }}
                />
                <span
                  className={cn(
                    "hidden text-[10px] font-medium sm:block",
                    idx === step ? "text-[#F5F5F7]" : "text-[#F5F5F7]/40"
                  )}
                >
                  {label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="studio-persona-name"
                    className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/75"
                  >
                    Persona Name <span className="text-[#FCA5A5]">*</span>
                  </label>
                  <Input
                    id="studio-persona-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarohi, Diya, Kabir…"
                    className={cn(
                      "h-10 bg-[#1E1E22] text-[13.5px]",
                      submitted && !isNameValid && "border-[#EF4444]/60"
                    )}
                  />
                  {submitted && !isNameValid && (
                    <p className="mt-1 flex items-center gap-1 text-[11.5px] text-[#FCA5A5]">
                      <AlertCircle className="h-3 w-3" /> Name must be at least 2 characters.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="studio-pet-name"
                    className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/75"
                  >
                    How she calls you (optional)
                  </label>
                  <Input
                    id="studio-pet-name"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    placeholder="e.g. Yaar, Beta, Om…"
                    className="h-10 bg-[#1E1E22] text-[13.5px]"
                  />
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#F5F5F7]/75">
                  Relationship Type
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TYPE_CARDS.map((card) => {
                    const Icon = card.icon;
                    const active = relationship === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setRelationship(card.id)}
                        className={cn(
                          "flex min-h-[66px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition cursor-pointer",
                          active
                            ? "bg-[#26262C]"
                            : "border-white/[0.08] bg-[#1E1E22] hover:border-white/20"
                        )}
                        style={
                          active
                            ? {
                                borderColor: card.defaultAccent,
                                backgroundColor: `${card.defaultAccent}14`,
                              }
                            : undefined
                        }
                      >
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `${card.defaultAccent}22`,
                            color: card.defaultAccent,
                          }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[#F5F5F7]">
                            {card.label}
                          </p>
                          <p className="text-[11.5px] leading-snug text-[#F5F5F7]/60">
                            {card.desc}
                          </p>
                        </div>
                        {active && (
                          <Check
                            className="h-4 w-4 shrink-0"
                            style={{ color: card.defaultAccent }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#F5F5F7]/75">
                  Language &amp; Script
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "roman-hinglish" as const, label: "Roman Hinglish" },
                    { id: "devanagari" as const, label: "Devanagari" },
                    { id: "english" as const, label: "English" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLanguageScript(opt.id)}
                      className={cn(
                        "rounded-xl border py-2 text-[12px] font-medium transition cursor-pointer",
                        languageScript === opt.id
                          ? "border-white/30 bg-[#26262C] text-[#F5F5F7]"
                          : "border-white/[0.08] bg-[#1E1E22] text-[#F5F5F7]/60"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/75">
                  Describe her (Soul)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Woh kaisi hai, kaise bolti hai, kya pasand hai..."
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#1E1E22] p-2.5 text-[13px] text-[#F5F5F7] placeholder:text-[#F5F5F7]/35 focus:outline-none focus:ring-1 focus:ring-white/25"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#1E1E22] p-3.5 sm:grid-cols-3">
                {[
                  { label: "Warmth", value: warmth, setter: setWarmth },
                  { label: "Humor", value: humor, setter: setHumor },
                  { label: "Curiosity", value: curiosity, setter: setCuriosity },
                ].map((s) => (
                  <div key={s.label} className="space-y-1.5">
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-[#F5F5F7]/70">{s.label}</span>
                      <span className="font-mono text-[#F5F5F7]">{s.value}</span>
                    </div>
                    <Slider
                      value={[s.value]}
                      max={100}
                      step={1}
                      onValueChange={(v) => s.setter(v[0] ?? s.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-5">
                <PersonaAvatar
                  persona={previewPersona}
                  state={previewState}
                  size="studio"
                />
                <Badge variant="secondary" className="text-[11px]">
                  Mock avatar engine (CSS/video loops)
                </Badge>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {(["idle", "thinking", "talking", "listening", "happy"] as AvatarState[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPreviewState(st)}
                        className={cn(
                          "rounded-full px-3 py-1 text-[11px] font-medium capitalize transition cursor-pointer",
                          previewState === st
                            ? "bg-[#323238] text-[#F5F5F7]"
                            : "bg-white/[0.05] text-[#F5F5F7]/55 hover:text-[#F5F5F7]"
                        )}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[12px] font-medium text-[#F5F5F7]/75">
                  Choose a base portrait look
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {LOOK_PRESETS.map((preset) => {
                    const active = selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedPresetId(preset.id)}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition cursor-pointer",
                          active
                            ? "border-white/30 bg-[#26262C]"
                            : "border-white/[0.08] bg-[#1E1E22] hover:border-white/20"
                        )}
                      >
                        <PersonaAvatar
                          persona={{
                            ...previewPersona,
                            avatarUrl: preset.avatarUrl,
                            appearance: preset.appearance,
                          }}
                          size="xs"
                          showPresence={false}
                        />
                        <span className="text-[11px] text-[#F5F5F7]/80">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13.5px] font-semibold">Voice Clone (Optional)</p>
                    <p className="text-[12px] text-[#F5F5F7]/55">
                      15–60s clear sample recommended. Mock provider active locally.
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-[10.5px]">
                    Mock audio
                  </Badge>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAttachVoiceSample}
                  className="w-full"
                >
                  <Mic className="h-4 w-4" />
                  {voiceSampleAttached
                    ? "Sample attached (click to remove)"
                    : "Attach sample audio (15–60s)"}
                </Button>

                {voiceVerifying && (
                  <p className="flex items-center gap-1.5 text-[12px] text-[#F5F5F7]/65">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Verifying sample quality…
                  </p>
                )}

                <label
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#141416] p-3 text-[12px]",
                    (!voiceSampleAttached || !voiceVerified) && "opacity-50"
                  )}
                >
                  <input
                    type="checkbox"
                    disabled={!voiceSampleAttached || !voiceVerified}
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#E8A0B4]"
                  />
                  <span className="leading-relaxed text-[#F5F5F7]/75">
                    I confirm I have explicit consent to clone this voice for
                    private personal use. Cloning stays blocked server-side (403)
                    until verified.
                  </span>
                </label>

                {submitted && !isConsentSatisfied && (
                  <p className="text-[11.5px] text-[#FCA5A5]">
                    Please verify the consent checkbox or remove the attached sample.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-4">
                <div>
                  <p className="text-[13px] font-medium">Voice-note replies</p>
                  <p className="text-[11.5px] text-[#F5F5F7]/55">
                    Let {name.trim() || "her"} reply with short voice notes
                  </p>
                </div>
                <Switch
                  checked={voiceNoteReplies}
                  onCheckedChange={setVoiceNoteReplies}
                  accentColor={selectedCard.defaultAccent}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold">
                  Import chat / journal (optional)
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1E1E22] px-2.5 py-1 text-[11.5px] text-[#F5F5F7]/80 hover:bg-[#26262C]">
                  <Upload className="h-3 w-3" />
                  Upload .txt
                  <input
                    type="file"
                    accept=".txt,.md,.csv"
                    className="hidden"
                    onChange={handleImportFile}
                  />
                </label>
              </div>

              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste a WhatsApp export snippet or memories here..."
                className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#1E1E22] p-2.5 text-[12.5px] text-[#F5F5F7] placeholder:text-[#F5F5F7]/35 focus:outline-none focus:ring-1 focus:ring-white/25"
              />

              <Button
                type="button"
                variant="outline"
                disabled={importing}
                onClick={() => void handleParseImport()}
                className="w-full"
              >
                {importing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                {importing ? "Extracting memories…" : "Analyze & preview what I learned"}
              </Button>

              {importError && (
                <p className="text-[12px] text-[#FCA5A5]">{importError}</p>
              )}

              {learnedMemories.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[12.5px] font-semibold">
                      Yeh sab seekha maine ({checkedCount} selected)
                    </p>
                    {learnedDates.length > 0 && (
                      <span className="text-[11px] text-[#F5F5F7]/55">
                        Dates: {learnedDates.join(", ")}
                      </span>
                    )}
                  </div>
                  <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1">
                    {learnedMemories.map((m, i) => (
                      <label
                        key={`${m.content}-${i}`}
                        className="flex items-start gap-2 rounded-lg bg-[#141416] p-2 text-[12px] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={m.checked}
                          onChange={(e) =>
                            setLearnedMemories((prev) =>
                              prev.map((item, idx) =>
                                idx === i
                                  ? { ...item, checked: e.target.checked }
                                  : item
                              )
                            )
                          }
                          className="mt-0.5 accent-[#E8A0B4]"
                        />
                        <span className="flex-1 text-[#F5F5F7]/85">{m.content}</span>
                        <span className="shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] capitalize text-[#F5F5F7]/60">
                          {m.type}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <p className="text-[12.5px] text-[#F5F5F7]/65">
                Choose what {name.trim() || "your persona"} can do. Skills shape
                how she replies via prompt blocks.
              </p>

              <div className="flex flex-wrap gap-2">
                {AVAILABLE_SKILLS.filter(
                  (sk) => !sk.memorialOnly || relationship === "memorial"
                ).map((sk) => {
                  const active = selectedSkills.includes(sk.id);
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => toggleSkill(sk.id)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer",
                        active
                          ? "text-white"
                          : "border-white/[0.1] bg-[#1E1E22] text-[#F5F5F7]/70 hover:text-[#F5F5F7]"
                      )}
                      style={
                        active
                          ? {
                              backgroundColor: `${selectedCard.defaultAccent}30`,
                              borderColor: selectedCard.defaultAccent,
                            }
                          : undefined
                      }
                    >
                      {sk.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <Input
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomSkill();
                    }
                  }}
                  placeholder="Add custom skill (e.g. Guitar tips)…"
                  className="bg-[#1E1E22] text-[12.5px]"
                />
                <Button type="button" variant="outline" onClick={handleAddCustomSkill}>
                  Add
                </Button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-5 text-center">
                <PersonaAvatar persona={previewPersona} state="happy" size="studio" />
                <h3 className="text-[18px] font-semibold">
                  {name.trim() || "Unnamed"}
                </h3>
                <p className="text-[12.5px] text-[#F5F5F7]/60">
                  {selectedCard.label}
                  {petName.trim() ? ` · Calls you "${petName.trim()}"` : ""}
                  {` · ${languageScript}`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                <div className="rounded-xl border border-white/[0.08] bg-[#1E1E22] p-3">
                  <p className="text-[#F5F5F7]/50">Voice Clone</p>
                  <p className="mt-0.5 font-semibold">
                    {voiceVerified && consentChecked
                      ? "Consent Verified (mock)"
                      : "Default Studio Voice"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#1E1E22] p-3">
                  <p className="text-[#F5F5F7]/50">Memories Learned</p>
                  <p className="mt-0.5 font-semibold">{checkedCount} selected</p>
                </div>
                <div className="col-span-2 rounded-xl border border-white/[0.08] bg-[#1E1E22] p-3">
                  <p className="mb-1.5 text-[#F5F5F7]/50">Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSkills.map((sk) => (
                      <Badge key={sk} variant="secondary" className="text-[11px]">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex shrink-0 items-center justify-between border-t border-white/[0.08] px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              onClick={handleNext}
              className="text-white"
              style={{ background: selectedCard.defaultGradient }}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={creating}
              onClick={() => void handleFinalCreate()}
              className="px-5 font-semibold text-white"
              style={{ background: selectedCard.defaultGradient }}
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Meet {name.trim() || "Persona"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
