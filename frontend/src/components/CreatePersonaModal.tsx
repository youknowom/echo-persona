"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Heart,
  Users,
  Lightbulb,
  BookOpen,
  Mic,
  Check,
} from "lucide-react";
import { useEchoStore } from "@/store/useEchoStore";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { AvatarAppearance, Persona, RelationshipType } from "@/types/persona";
import { cn } from "@/lib/utils";

const TYPE_CARDS: {
  id: RelationshipType;
  label: string;
  desc: string;
  icon: typeof Heart;
  defaultAccent: string;
}[] = [
  {
    id: "partner",
    label: "Partner",
    desc: "Warm, affectionate & playful",
    icon: Heart,
    defaultAccent: "#D96B82",
  },
  {
    id: "friend",
    label: "Friend",
    desc: "Casual, witty & supportive",
    icon: Users,
    defaultAccent: "#E59A3E",
  },
  {
    id: "mentor",
    label: "Mentor",
    desc: "Sharp, grounded & insightful",
    icon: Lightbulb,
    defaultAccent: "#9B72CF",
  },
  {
    id: "memorial",
    label: "Memorial",
    desc: "Preserve a loved one's voice",
    icon: BookOpen,
    defaultAccent: "#3FA67E",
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

  const [relationship, setRelationship] = useState<RelationshipType>("partner");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    AVATAR_PRESETS[0].id
  );
  const [name, setName] = useState("");
  const [catchphrase, setCatchphrase] = useState("");
  const [warmth, setWarmth] = useState(85);
  const [humor, setHumor] = useState(72);
  const [curiosity, setCuriosity] = useState(88);
  const [voiceSampleAttached, setVoiceSampleAttached] = useState(true);
  const [photoUploaded, setPhotoUploaded] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [touchedName, setTouchedName] = useState(false);

  const selectedCard =
    TYPE_CARDS.find((c) => c.id === relationship) ?? TYPE_CARDS[0];
  const selectedPreset =
    AVATAR_PRESETS.find((p) => p.id === selectedPresetId) ?? AVATAR_PRESETS[0];

  const isNameValid = name.trim().length >= 2;

  const previewPersona: Persona = {
    id: "preview",
    name: name.trim() || "Preview",
    tagline: selectedCard.label,
    relationship,
    accentColor: selectedCard.defaultAccent,
    avatarUrl: selectedPreset.avatarUrl,
    appearance: selectedPreset.appearance,
    unreadCount: 0,
    voiceCloned: voiceSampleAttached,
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedName(true);
    if (!isNameValid) return;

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
      tagline: `${selectedCard.label} • ${
        voiceSampleAttached ? "Voice Cloned" : "Studio Voice"
      }`,
      relationship,
      accentColor: selectedCard.defaultAccent,
      avatarUrl: selectedPreset.avatarUrl,
      appearance: selectedPreset.appearance,
      unreadCount: 0,
      voiceCloned: voiceSampleAttached,
      voiceLabel: voiceSampleAttached
        ? `${cleanName} (Cloned 30s sample)`
        : "Studio Voice (Default)",
      voiceMinutesUsed: 0,
      voiceMinutesLimit: 120,
      consentVerifiedAt: voiceSampleAttached ? "Dec 27, 2026" : undefined,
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
      files: voiceSampleAttached
        ? [
            {
              id: `f-${Date.now()}`,
              name: `${cleanName.toLowerCase().replace(/\s+/g, "_")}_voice.wav`,
              type: "audio",
              size: "3.2 MB",
              uploadedAt: nowTime,
            },
          ]
        : [],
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
    setTouchedName(false);
  };

  return (
    <AnimatePresence>
      {studioOpen && (
        <div
          key="persona-studio-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center md:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setStudioOpen(false)}
            className="fixed inset-0 hidden bg-black/70 backdrop-blur-xs md:block"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "tween", duration: 0.22 }}
            className="relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#181818] text-[#F5F2EF] shadow-2xl md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border md:border-white/[0.08]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold">Persona Studio</h2>
                <p className="text-xs text-[#A8A29E]">
                  Shape their character, voice, and personality
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStudioOpen(false)}
                aria-label="Close Persona Studio"
                className="rounded-xl p-1.5 text-[#A8A29E] hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {/* Live Avatar Preview + Avatar Picker */}
              <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#161616] p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
                <div className="flex justify-center sm:justify-start">
                  <PersonaAvatar
                    persona={previewPersona}
                    state="idle"
                    size="studio"
                    showPresence={relationship !== "memorial"}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="mb-2 text-xs font-medium text-[#A8A29E]">
                    Choose Character Look
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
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
                          aria-label={`Select ${preset.label} avatar`}
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-xl border p-1.5 transition",
                            active
                              ? "border-white/30 bg-[#242428]"
                              : "border-white/[0.06] bg-[#141414] hover:border-white/15"
                          )}
                        >
                          <PersonaAvatar
                            persona={miniPersona}
                            size="xs"
                            showPresence={false}
                          />
                          <span className="truncate text-[10px] text-[#A8A29E]">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Type Cards */}
              <div>
                <p className="mb-2 text-xs font-medium text-[#A8A29E]">
                  Relationship Type
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {TYPE_CARDS.map((card) => {
                    const Icon = card.icon;
                    const active = relationship === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setRelationship(card.id)}
                        className={cn(
                          "relative flex items-start gap-2.5 rounded-2xl border p-3 text-left transition",
                          active
                            ? "bg-[#222225]"
                            : "border-white/[0.07] bg-[#161616] hover:border-white/15"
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
                          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: `${card.defaultAccent}22`,
                            color: card.defaultAccent,
                          }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#F5F2EF]">
                            {card.label}
                          </p>
                          <p className="text-[11px] text-[#A8A29E]">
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

              {/* Name & Catchphrase */}
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#A8A29E]">
                    Name <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onBlur={() => setTouchedName(true)}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter a name (min 2 characters)"
                    className={cn(
                      "w-full rounded-xl border bg-[#141414] px-3.5 py-2.5 text-sm text-[#F5F2EF] placeholder:text-[#A8A29E]/60 focus:outline-none",
                      touchedName && !isNameValid
                        ? "border-[#EF4444]"
                        : "border-white/[0.07] focus:border-white/25"
                    )}
                  />
                  {touchedName && !isNameValid && (
                    <p className="mt-1 text-[11px] text-[#FCA5A5]">
                      Please enter at least 2 characters for the persona name.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#A8A29E]">
                    Catchphrase / Speaking Style
                  </label>
                  <input
                    type="text"
                    value={catchphrase}
                    onChange={(e) => setCatchphrase(e.target.value)}
                    placeholder="e.g., Chai piya ya bas kaam mein lage ho?"
                    className="w-full rounded-xl border border-white/[0.07] bg-[#141414] px-3.5 py-2.5 text-sm text-[#F5F2EF] placeholder:text-[#A8A29E]/60 focus:border-white/25 focus:outline-none"
                  />
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#161616] p-4">
                {[
                  { label: "Warmth", value: warmth, setter: setWarmth },
                  { label: "Humor", value: humor, setter: setHumor },
                  { label: "Curiosity", value: curiosity, setter: setCuriosity },
                ].map((s) => (
                  <div key={s.label} className="flex items-center gap-3">
                    <span className="w-20 text-xs text-[#A8A29E]">
                      {s.label}
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={s.value}
                      onChange={(e) => s.setter(Number(e.target.value))}
                      className="flex-1"
                      style={{ accentColor: selectedCard.defaultAccent }}
                    />
                    <span className="w-9 text-right font-mono text-xs text-[#F5F2EF]">
                      {s.value}%
                    </span>
                  </div>
                ))}
              </div>

              {/* Voice Sample Toggle */}
              <button
                type="button"
                onClick={() => setVoiceSampleAttached((v) => !v)}
                className="flex w-full items-center justify-between rounded-2xl border border-white/[0.07] bg-[#161616] px-4 py-3 text-left transition hover:border-white/15"
              >
                <div className="flex items-center gap-2.5">
                  <Mic
                    className="h-4 w-4"
                    style={{ color: selectedCard.defaultAccent }}
                  />
                  <div>
                    <p className="text-xs font-medium text-[#F5F2EF]">
                      Attach 30s Voice Clone Sample
                    </p>
                    <p className="text-[11px] text-[#A8A29E]">
                      Consent verified for private archive
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border",
                    voiceSampleAttached
                      ? "border-transparent text-white"
                      : "border-white/20"
                  )}
                  style={
                    voiceSampleAttached
                      ? { backgroundColor: selectedCard.defaultAccent }
                      : undefined
                  }
                >
                  {voiceSampleAttached && <Check className="h-3 w-3" />}
                </span>
              </button>
              {/* Photo Upload + Consent */}
              <div className="space-y-2 rounded-2xl border border-white/[0.07] bg-[#161616] p-3.5">
                <button
                  type="button"
                  onClick={() => setPhotoUploaded((p) => !p)}
                  className="flex min-h-[44px] w-full items-center justify-between text-left"
                >
                  <span className="text-xs font-medium text-[#F5F2EF]">
                    {photoUploaded
                      ? "Reference photo attached (portrait_ref.png)"
                      : "Upload reference photo (optional)"}
                  </span>
                  <span className="text-xs font-medium text-[#A8A29E]">
                    {photoUploaded ? "Attached" : "Browse"}
                  </span>
                </button>
                <label className="flex items-start gap-2.5 text-xs text-[#A8A29E]">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4"
                    style={{ accentColor: selectedCard.defaultAccent }}
                  />
                  <span>
                    I confirm consent or family stewardship for this voice and
                    likeness.
                  </span>
                </label>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-white/[0.07] bg-[#181818] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
              <button
                type="button"
                onClick={() => setStudioOpen(false)}
                className="min-h-[44px] rounded-xl px-4 text-xs font-medium text-[#A8A29E] hover:bg-white/[0.06] hover:text-[#F5F2EF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isNameValid || !consentChecked}
                className="min-h-[44px] rounded-xl px-5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: selectedCard.defaultAccent }}
              >
                Create &amp; Open Chat
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
