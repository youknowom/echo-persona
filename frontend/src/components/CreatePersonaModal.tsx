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
  ShieldCheck,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { AvatarAppearance, Persona, RelationshipType } from "@/types/persona";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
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
  bubbleGradient: string;
}[] = [
  {
    id: "partner",
    label: "Partner",
    desc: "Warm, affectionate & playful",
    icon: Heart,
    defaultAccent: "#E8A0B4",
    bubbleGradient: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
  },
  {
    id: "friend",
    label: "Friend",
    desc: "Casual, witty & supportive",
    icon: Users,
    defaultAccent: "#FBBF24",
    bubbleGradient: "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
  },
  {
    id: "mentor",
    label: "Mentor",
    desc: "Sharp, grounded & insightful",
    icon: Lightbulb,
    defaultAccent: "#A78BFA",
    bubbleGradient: "linear-gradient(135deg, #5F439E 0%, #48317C 100%)",
  },
  {
    id: "memorial",
    label: "Memorial",
    desc: "Preserve a loved one's voice",
    icon: BookOpen,
    defaultAccent: "#5EEAD4",
    bubbleGradient: "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
  },
];

const AVATAR_PRESETS: {
  id: string;
  label: string;
  avatarUrl: string;
  appearance: AvatarAppearance;
}[] = [
  {
    id: "preset-1",
    label: "Aarohi",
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
    id: "preset-2",
    label: "Kabir",
    avatarUrl: "/avatars/kabir.jpg",
    appearance: {
      skinTone: "#D9A382",
      hairColor: "#1C1917",
      hairStyle: "short-tousled",
      outfitColor: "#B45309",
      eyeColor: "#292524",
      accessory: "none",
    },
  },
  {
    id: "preset-3",
    label: "Meera",
    avatarUrl: "/avatars/meera.jpg",
    appearance: {
      skinTone: "#E0AE8E",
      hairColor: "#27212B",
      hairStyle: "bob",
      outfitColor: "#5B21B6",
      eyeColor: "#1E1B24",
      accessory: "glasses",
    },
  },
  {
    id: "preset-4",
    label: "Dada Ji",
    avatarUrl: "/avatars/dadaji.jpg",
    appearance: {
      skinTone: "#D6A88A",
      hairColor: "#D6D3D1",
      hairStyle: "silver-classic",
      outfitColor: "#065F46",
      eyeColor: "#292524",
      accessory: "glasses",
    },
  },
];

export function CreatePersonaModal() {
  const studioOpen = useEchoStore((s) => s.studioOpen);
  const setStudioOpen = useEchoStore((s) => s.setStudioOpen);
  const createPersona = useEchoStore((s) => s.createPersona);

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<RelationshipType>("partner");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    AVATAR_PRESETS[0].id
  );
  const [catchphrase, setCatchphrase] = useState("");
  const [warmth, setWarmth] = useState(85);
  const [humor, setHumor] = useState(72);
  const [curiosity, setCuriosity] = useState(88);

  // Voice cloning & consent: UNCHECKED by default, disabled until sample attached & verified
  const [voiceSampleAttached, setVoiceSampleAttached] = useState(false);
  const [voiceVerifying, setVoiceVerifying] = useState(false);
  const [voiceVerified, setVoiceVerified] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const selectedCard =
    TYPE_CARDS.find((c) => c.id === relationship) ?? TYPE_CARDS[0];
  const selectedPreset =
    AVATAR_PRESETS.find((p) => p.id === selectedPresetId) ?? AVATAR_PRESETS[0];

  const isNameValid = name.trim().length >= 2;
  const isConsentSatisfied = voiceVerified && consentChecked;

  const previewPersona: Persona = {
    id: "preview",
    name: name.trim() || "Preview",
    tagline: selectedCard.label,
    relationship,
    accentColor: selectedCard.defaultAccent,
    bubbleGradient: selectedCard.bubbleGradient,
    avatarUrl: selectedPreset.avatarUrl,
    appearance: selectedPreset.appearance,
    unreadCount: 0,
    voiceCloned: voiceVerified,
    voiceLabel: "Preview",
    voiceMinutesUsed: 0,
    voiceMinutesLimit: 120,
    proactiveEnabled: true,
    catchphrase: catchphrase.trim() || "Hey, how are you?",
    skills: [],
    traits: { warmth, humor, curiosity },
    memories: [],
    files: [],
    activities: [],
    messages: [],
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
    }, 500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!isNameValid || !isConsentSatisfied) return;

    const cleanName = name.trim();
    const cleanPhrase =
      catchphrase.trim() || "Batao, aaj din kaisa raha tumhara?";
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    const newPersona: Persona = {
      id: `persona-${Date.now()}`,
      name: cleanName,
      tagline: `${selectedCard.label} • Voice Cloned`,
      relationship,
      accentColor: selectedCard.defaultAccent,
      bubbleGradient: selectedCard.bubbleGradient,
      avatarUrl: selectedPreset.avatarUrl,
      appearance: selectedPreset.appearance,
      unreadCount: 0,
      voiceCloned: true,
      voiceLabel: `${cleanName} (Cloned 30s sample)`,
      voiceMinutesUsed: 0,
      voiceMinutesLimit: 120,
      consentVerifiedAt: "Dec 27, 2026",
      proactiveEnabled: relationship !== "memorial",
      catchphrase: cleanPhrase,
      skills: ["Active listening", "Remembering milestones", "Voice calls"],
      traits: { warmth, humor, curiosity },
      memories: [
        {
          id: `m-${Date.now()}`,
          content: `${cleanName}'s private archive created.`,
          category: "event",
          source: "Persona Studio",
          createdAt: nowTime,
          pinned: true,
        },
      ],
      files: [
        {
          id: `f-${Date.now()}`,
          name: `${cleanName.toLowerCase().replace(/\s+/g, "_")}_voice.wav`,
          type: "audio",
          size: "3.2 MB",
          uploadedAt: nowTime,
        },
      ],
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Created ${cleanName}`,
          subtitle: `${selectedCard.label} persona initialized`,
          time: nowTime,
          group: "Today",
          done: true,
        },
      ],
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: "persona",
          text: `${cleanPhrase} Main yahin hoon—kuch bhi share karna ho toh bolo.`,
          timestamp: nowTime,
          dateGroup: "Today",
        },
      ],
    };

    createPersona(newPersona);
    setName("");
    setCatchphrase("");
    setVoiceSampleAttached(false);
    setVoiceVerified(false);
    setConsentChecked(false);
    setSubmitted(false);
  };

  return (
    <Dialog open={studioOpen} onOpenChange={setStudioOpen}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] w-full max-w-full flex-col overflow-hidden rounded-none border-0 bg-[#17171A] p-0 text-[#F5F5F7] shadow-[0_12px_40px_rgba(0,0,0,0.55)] md:h-auto md:max-h-[86dvh] md:w-[calc(100vw-2rem)] md:max-w-[520px] md:rounded-2xl md:border md:border-white/[0.08]"
      >
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
            <div>
              <DialogTitle className="text-[16px] font-semibold tracking-[-0.01em]">
                Persona Studio
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[#F5F5F7]/60">
                Shape their character, voice, and personality
              </DialogDescription>
            </div>
            <Button
              variant="secondary"
              size="icon-circle"
              onClick={() => setStudioOpen(false)}
              aria-label="Close Persona Studio"
              className="bg-[#242428] text-[#F5F5F7]/80 hover:bg-[#2E2E34] hover:text-[#F5F5F7]"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
            {/* 1. Persona Name FIRST (40px tall) */}
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/75">
                Persona Name <span className="text-[#EF4444]">*</span>
              </label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter a name (min 2 characters)"
                className={cn(
                  "h-10 bg-[#141416] px-3.5 text-[13.5px]",
                  submitted && !isNameValid
                    ? "border-[#EF4444] focus-visible:border-[#EF4444]"
                    : "border-white/[0.08]"
                )}
              />
              {submitted && !isNameValid && (
                <p className="mt-1 text-[12px] text-[#FCA5A5]">
                  Please enter a persona name (at least 2 characters).
                </p>
              )}
            </div>

              {/* 2. Avatar Preview (96px) + Style Thumbs (50x58px) */}
              <div className="flex flex-col gap-3.5 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3.5 sm:flex-row sm:items-center">
                <div className="flex justify-center sm:justify-start">
                  <PersonaAvatar
                    persona={previewPersona}
                    state="idle"
                    size="studio"
                    showPresence={relationship !== "memorial"}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="mb-1.5 text-[12px] font-medium text-[#F5F5F7]/70">
                    Choose Character Look
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATAR_PRESETS.map((preset) => {
                      const active = selectedPresetId === preset.id;
                      const miniPersona: Persona = {
                        ...previewPersona,
                        avatarUrl: preset.avatarUrl,
                        appearance: preset.appearance,
                      };
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSelectedPresetId(preset.id)}
                          aria-label={`Select ${preset.label} look`}
                          className={cn(
                            "flex h-[58px] w-[50px] flex-col items-center justify-center gap-1 rounded-xl border transition cursor-pointer",
                            active
                              ? "border-white/30 bg-[#26262C]"
                              : "border-white/[0.08] bg-[#17171A] hover:border-white/20"
                          )}
                        >
                          <PersonaAvatar
                            persona={miniPersona}
                            size="xs"
                            showPresence={false}
                          />
                          <span className="truncate text-[10.5px] text-[#F5F5F7]/75">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Relationship Type Cards (62px height) */}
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
                          "relative flex h-[62px] items-center gap-2.5 rounded-xl border px-3 text-left transition cursor-pointer",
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
                          <p className="text-[13.5px] font-semibold text-[#F5F5F7]">
                            {card.label}
                          </p>
                          <p className="truncate text-[11.5px] text-[#F5F5F7]/60">
                            {card.desc}
                          </p>
                        </div>
                        {active && (
                          <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: card.defaultAccent }}
                          >
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Catchphrase */}
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#F5F5F7]/75">
                  Catchphrase / Speaking Style
                </label>
                <Input
                  type="text"
                  value={catchphrase}
                  onChange={(e) => setCatchphrase(e.target.value)}
                  placeholder="e.g., Chai piya ya bas kaam mein lage ho?"
                  className="h-9 bg-[#141416] text-[13px]"
                />
              </div>

              {/* 5. Sliders */}
              <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3">
                {[
                  { label: "Warmth", value: warmth, setter: setWarmth },
                  { label: "Humor", value: humor, setter: setHumor },
                  { label: "Curiosity", value: curiosity, setter: setCuriosity },
                ].map((s) => (
                  <div key={s.label} className="flex items-center gap-3">
                    <span className="w-16 text-[12px] text-[#F5F5F7]/70">
                      {s.label}
                    </span>
                    <Slider
                      min={10}
                      max={100}
                      step={1}
                      value={[s.value]}
                      onValueChange={(vals) => s.setter(vals[0] ?? 50)}
                      accentColor={selectedCard.defaultAccent}
                      aria-label={s.label}
                      className="flex-1"
                    />
                    <span className="w-9 text-right font-mono text-[12px] tabular-nums text-[#F5F5F7]">
                      {s.value}%
                    </span>
                  </div>
                ))}
              </div>

              {/* 6. Voice Sample Upload + Custom Unchecked Consent Checkbox */}
              <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#1E1E22] p-3">
                <button
                  type="button"
                  onClick={handleAttachVoiceSample}
                  className="flex w-full items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${selectedCard.defaultAccent}20`,
                        color: selectedCard.defaultAccent,
                      }}
                    >
                      <Mic className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-[13px] font-semibold text-[#F5F5F7]">
                        {voiceVerified
                          ? "Voice sample attached (sample_30s.wav)"
                          : voiceVerifying
                          ? "Verifying audio clarity…"
                          : "Attach 30s Voice Clone Sample"}
                      </p>
                      <p className="text-[11.5px] text-[#F5F5F7]/55">
                        {voiceVerified
                          ? "Audio quality verified — ready for consent"
                          : "Required before voice cloning can be enabled"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/[0.1] bg-[#17171A] px-2.5 py-0.5 text-[11.5px] font-medium text-[#F5F5F7]">
                    {voiceSampleAttached ? "Remove" : "Upload"}
                  </span>
                </button>

                <div className="h-px bg-white/[0.08]" />

                {/* Custom Product-Style Consent Checkbox (never native white) */}
                <div>
                  <div
                    className={cn(
                      "flex items-start gap-2.5 transition",
                      !voiceVerified && "opacity-50"
                    )}
                  >
                    <Checkbox
                      id="studio-voice-consent"
                      disabled={!voiceVerified}
                      checked={consentChecked}
                      onCheckedChange={(checked) => {
                        if (!voiceVerified) return;
                        setConsentChecked(checked === true);
                      }}
                      accentColor={selectedCard.defaultAccent}
                      className="mt-0.5"
                    />
                    <label
                      htmlFor="studio-voice-consent"
                      className={cn(
                        "select-none",
                        voiceVerified ? "cursor-pointer" : "cursor-not-allowed"
                      )}
                    >
                      <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#F5F5F7]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#34C77B]" />
                        Consent verified for private voice cloning
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#F5F5F7]/55">
                        You confirm explicit permission or family stewardship to
                        synthesize this voice strictly inside your private archive.
                      </p>
                    </label>
                  </div>

                  {submitted && !isConsentSatisfied && (
                    <p className="mt-1.5 text-[12px] text-[#FCA5A5]">
                      {!voiceVerified
                        ? "Attach a voice sample first, then confirm voice consent."
                        : "Please confirm the voice consent checkbox before creating."}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Footer CTA (40px tall, clickable to reveal inline errors) */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/[0.08] bg-[#17171A] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <Button
                variant="ghost"
                size="default"
                onClick={() => setStudioOpen(false)}
                className="h-10 rounded-full px-4 text-[13px] font-semibold text-[#F5F5F7]/70"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="lg"
                className="rounded-full px-5 text-[13.5px] font-semibold text-white hover:opacity-95"
                style={{ background: selectedCard.bubbleGradient }}
              >
                Create &amp; Open Chat
              </Button>
            </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
