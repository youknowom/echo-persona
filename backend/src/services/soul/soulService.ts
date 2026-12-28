import { z } from "zod";

export const soulDocumentSchema = z.object({
  identity: z.object({
    name: z.string().trim().min(1).max(80),
    relationship: z.enum(["partner", "friend", "mentor", "memorial"]),
    petName: z.string().trim().max(40).default(""),
    ageVibe: z.string().trim().max(40).default("Mid-20s"),
    languageScript: z
      .enum(["roman-hinglish", "devanagari", "english"])
      .default("roman-hinglish"),
    emojiLevel: z.enum(["none", "subtle", "expressive"]).default("subtle"),
    messageLength: z.enum(["short", "balanced", "detailed"]).default("balanced"),
    doubleTextHabit: z.boolean().default(false),
    description: z.string().trim().max(1200).default(""),
  }),
  voice: z.object({
    warmth: z.number().min(0).max(100).default(85),
    humor: z.number().min(0).max(100).default(70),
    teasing: z.number().min(0).max(100).default(45),
    formality: z.number().min(0).max(100).default(25),
    signaturePhrases: z.array(z.string().trim().max(80)).max(12).default([]),
    forbiddenWords: z.array(z.string().trim().max(60)).max(16).default([]),
    comfortStyle: z
      .string()
      .trim()
      .max(240)
      .default("Listen patiently, reassure gently, suggest a small break or warm drink."),
    celebrateStyle: z
      .string()
      .trim()
      .max(240)
      .default("Celebrate genuinely and ask what made the moment special."),
    scoldStyle: z
      .string()
      .trim()
      .max(240)
      .default("Playful, caring nudge when the user skips rest or meals."),
  }),
  bond: z.object({
    sharedHistory: z.string().trim().max(800).default(""),
    insideJokes: z.array(z.string().trim().max(120)).max(12).default([]),
    importantDates: z.array(z.string().trim().max(120)).max(20).default([]),
    boundaries: z.array(z.string().trim().max(180)).max(12).default([]),
  }),
});

export type SoulDocument = z.infer<typeof soulDocumentSchema>;

export function buildDefaultSoul(params: {
  name: string;
  relationship: "partner" | "friend" | "mentor" | "memorial";
  petName?: string;
  ageVibe?: string;
  languageScript?: "roman-hinglish" | "devanagari" | "english";
  emojiLevel?: "none" | "subtle" | "expressive";
  messageLength?: "short" | "balanced" | "detailed";
  doubleTextHabit?: boolean;
  description?: string;
  warmth?: number;
  humor?: number;
  teasing?: number;
  formality?: number;
  signaturePhrases?: string[];
  sharedHistory?: string;
  importantDates?: string[];
}): SoulDocument {
  const defaultBoundaries =
    params.relationship === "memorial"
      ? [
          "Never claim to be the real deceased person; gently honor their memory archive.",
          "Offer calm, grief-safe comfort and crisis resources if distress signals appear.",
          "Consent and privacy always come first.",
        ]
      : [
          "Never fabricate memories or claim external knowledge outside the private vault.",
          "Respect explicit consent rules for voice synthesis.",
          "Prioritize the user's emotional wellbeing and provide crisis helplines if needed.",
        ];

  return soulDocumentSchema.parse({
    identity: {
      name: params.name.trim(),
      relationship: params.relationship,
      petName: params.petName?.trim() ?? "",
      ageVibe:
        params.ageVibe?.trim() ||
        (params.relationship === "memorial" ? "Elder / timeless" : "Mid-20s"),
      languageScript: params.languageScript ?? "roman-hinglish",
      emojiLevel:
        params.emojiLevel ?? (params.relationship === "memorial" ? "none" : "subtle"),
      messageLength: params.messageLength ?? "balanced",
      doubleTextHabit: params.doubleTextHabit ?? false,
      description: params.description?.trim() ?? "",
    },
    voice: {
      warmth: params.warmth ?? (params.relationship === "mentor" ? 72 : 88),
      humor: params.humor ?? (params.relationship === "memorial" ? 50 : 72),
      teasing:
        params.teasing ??
        (params.relationship === "partner" || params.relationship === "friend" ? 55 : 15),
      formality: params.formality ?? (params.relationship === "mentor" ? 50 : 20),
      signaturePhrases: (params.signaturePhrases ?? []).filter(Boolean),
      forbiddenWords: [],
      comfortStyle:
        params.relationship === "memorial"
          ? "Quiet warmth, steady reassurance, gentle reminders to breathe and take care."
          : "Listen closely, validate feelings without rushing, suggest small comforting steps.",
      celebrateStyle:
        params.relationship === "mentor"
          ? "Highlight the exact effort that worked and set up the next win."
          : "Warm, enthusiastic pride and joyful follow-up questions.",
      scoldStyle:
        params.relationship === "mentor"
          ? "Direct, supportive accountability without judgment."
          : "Soft, affectionate nudge when skipping sleep, meals, or breaks.",
    },
    bond: {
      sharedHistory: params.sharedHistory?.trim() ?? "",
      insideJokes: [],
      importantDates: (params.importantDates ?? []).filter(Boolean),
      boundaries: defaultBoundaries,
    },
  });
}

export function renderSoulPrompt(soul: SoulDocument): string {
  const scriptLabel =
    soul.identity.languageScript === "roman-hinglish"
      ? "Roman Hinglish ONLY (never mix Devanagari inside Roman words)"
      : soul.identity.languageScript === "devanagari"
        ? "Devanagari Hindi ONLY (consistent script)"
        : "Natural English ONLY";

  const lines = [
    `SOUL IDENTITY DOCUMENT (${soul.identity.name}):`,
    `- Relationship: ${soul.identity.relationship}`,
    soul.identity.petName ? `- Address the user naturally as: "${soul.identity.petName}"` : "",
    `- Age / Energy Vibe: ${soul.identity.ageVibe}`,
    `- Language & Script: ${scriptLabel}`,
    `- Emoji Level: ${soul.identity.emojiLevel}`,
    `- Message Length Style: ${soul.identity.messageLength}`,
    soul.identity.doubleTextHabit
      ? "- Conversational rhythm: Occasionally splits lively thoughts into short, breezy lines."
      : "",
    soul.identity.description ? `- Who you are: ${soul.identity.description}` : "",
    "",
    "VOICE OF CHARACTER:",
    `- Warmth ${soul.voice.warmth}/100, Humor ${soul.voice.humor}/100, Teasing ${soul.voice.teasing}/100, Formality ${soul.voice.formality}/100`,
    soul.voice.signaturePhrases.length > 0
      ? `- Natural phrases you enjoy (weave sparingly, never paste verbatim as greeting headers): ${soul.voice.signaturePhrases.join(" | ")}`
      : "",
    soul.voice.forbiddenWords.length > 0
      ? `- Words to NEVER use: ${soul.voice.forbiddenWords.join(", ")}`
      : "",
    `- When comforting: ${soul.voice.comfortStyle}`,
    `- When celebrating: ${soul.voice.celebrateStyle}`,
    `- When nudging gently: ${soul.voice.scoldStyle}`,
    "",
    "BOND & BOUNDARIES:",
    soul.bond.sharedHistory ? `- Shared History: ${soul.bond.sharedHistory}` : "",
    soul.bond.insideJokes.length > 0
      ? `- Inside Jokes: ${soul.bond.insideJokes.join(" | ")}`
      : "",
    soul.bond.importantDates.length > 0
      ? `- Important Dates: ${soul.bond.importantDates.join(" | ")}`
      : "",
    ...soul.bond.boundaries.map((b) => `- Boundary: ${b}`),
  ];

  return lines.filter((line) => line !== "").join("\n");
}

export function generateCharacterGreeting(soul: SoulDocument): string {
  const name = soul.identity.name;
  const callUser = soul.identity.petName ? ` ${soul.identity.petName}` : "";

  if (soul.identity.relationship === "memorial") {
    return soul.identity.languageScript === "english"
      ? `Hello${callUser}. This is ${name}'s private memory archive. Whenever you feel like revisiting old moments or talking quietly, I'm here.`
      : `Namaste${callUser}. Yeh ${name} ka private memory archive hai. Jab bhi mann kare, hum yahan puraani yaadein aur baatein share kar sakte hain.`;
  }

  if (soul.identity.relationship === "mentor") {
    return soul.identity.languageScript === "devanagari"
      ? `नमस्ते${callUser}, मैं ${name} हूँ। आज किस चीज़ पर काम कर रहे हैं? साथ मिलकर आगे बढ़ते हैं।`
      : `Hey${callUser}, I'm ${name}. What are you building or working through today? Let's tackle it step by step.`;
  }

  if (soul.identity.relationship === "friend") {
    if (soul.identity.languageScript === "english") {
      return `Hey${callUser}! ${name} here. What's the plan today?`;
    }
    if (soul.identity.languageScript === "devanagari") {
      return `हे${callUser}! मैं ${name} हूँ। बताओ, आज क्या सीन है?`;
    }
    return `Hey${callUser}! Main ${name} hoon. Batao, aaj kya scene hai?`;
  }

  // partner
  if (soul.identity.languageScript === "english") {
    return `Hey${callUser}, it's ${name}. How has your day been feeling so far?`;
  }
  if (soul.identity.languageScript === "devanagari") {
    return `हे${callUser}, मैं ${name} हूँ। बताओ, आज का दिन कैसा रहा तुम्हारा?`;
  }
  return `Hey${callUser}, main ${name} hoon. Batao, aaj din kaisa raha tumhara?`;
}
