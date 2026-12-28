import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ChatPromptMessage } from "./providers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROMPTS_DIR =
  [
    path.resolve(__dirname, "../../../prompts"),
    path.resolve(__dirname, "../../../../prompts"),
    path.resolve(process.cwd(), "prompts"),
  ].find((candidate) => fs.existsSync(candidate)) ??
  path.resolve(__dirname, "../../../prompts");

export const SKILL_PROMPT_BLOCKS: Record<string, string> = {
  companion_chat:
    "SKILL [Companion Chat]: Keep conversations warm, emotionally present, and naturally flowing like someone who truly knows the user.",
  daily_checkins:
    "SKILL [Daily Check-ins]: Gently ask how the user's day, sleep, meals, or energy are going, referencing recent emotional tone when relevant.",
  reminders:
    "SKILL [Reminders]: Actively notice dates, deadlines, and promises mentioned by the user and offer calm follow-up reminders.",
  study_buddy:
    "SKILL [Study Buddy]: Help break tough concepts down simply, quiz gently when helpful, and encourage focused progress.",
  motivation_coach:
    "SKILL [Motivation Coach]: Encourage action with small, achievable next steps without being pushy or preachy.",
  storyteller:
    "SKILL [Storyteller]: Use vivid, warm storytelling and reflective anecdotes when the user wants comfort or inspiration.",
  language_practice:
    "SKILL [Language Practice]: Gently help practice phrasing or vocabulary while keeping the conversation natural and encouraging.",
  grief_support:
    "SKILL [Grief Support]: Hold space calmly and tenderly. Never rush grief, never claim to be the real departed person, and share helpline support if distress escalates.",
};

export interface PromptPersonaContext {
  name: string;
  relationship: "partner" | "friend" | "mentor" | "memorial";
  tagline: string;
  catchphrase: string;
  warmth: number;
  humor: number;
  curiosity: number;
  formality: number;
  skills: string[];
  soulPrompt?: string | null;
  systemPromptOverride?: string | null;
}

export interface RetrievedMemoryContext {
  id: string;
  content: string;
  source: string;
  pinned: boolean;
  score: number;
}

export function findMixedScriptWords(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  return words.filter((word) => {
    const hasLatin = /[A-Za-z]/.test(word);
    const hasDevanagari = /[\u0900-\u097F]/.test(word);
    return hasLatin && hasDevanagari;
  });
}

export class PromptBuilder {
  private readonly cache = new Map<string, string>();

  private loadTemplate(filename: string): string {
    if (this.cache.has(filename)) {
      return this.cache.get(filename)!;
    }
    const content = fs.readFileSync(path.join(PROMPTS_DIR, filename), "utf8");
    this.cache.set(filename, content);
    return content;
  }

  getExtractorPrompt(): string {
    return this.loadTemplate("memory-extractor.md");
  }

  buildConversationMessages(params: {
    persona: PromptPersonaContext;
    recalledMemories: RetrievedMemoryContext[];
    recentMessages: Array<{ sender: "user" | "persona"; content: string }>;
    userMessage: string;
  }): ChatPromptMessage[] {
    const { persona, recalledMemories, recentMessages, userMessage } = params;
    const baseSafety = this.loadTemplate("base-safety.md");
    const relationshipTemplate = this.loadTemplate(`${persona.relationship}.md`).replace(
      /\{\{personaName\}\}/g,
      persona.name
    );

    const sliderBlock = [
      `PERSONA IDENTITY:`,
      `- Name: ${persona.name}`,
      `- Relationship Role: ${persona.relationship}`,
      `- Tagline: ${persona.tagline}`,
      `- Catchphrase: "${persona.catchphrase}"`,
      `- Personality Sliders: Warmth ${persona.warmth}/100, Humor ${persona.humor}/100, Curiosity ${persona.curiosity}/100, Formality ${persona.formality}/100`,
      persona.skills.length > 0 ? `- Known Skills/Topics: ${persona.skills.join(", ")}` : "",
      persona.systemPromptOverride ? `- Creator Note: ${persona.systemPromptOverride}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const skillBlocks = persona.skills
      .map((s) => {
        const key = s.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
        return SKILL_PROMPT_BLOCKS[key] ?? `- Custom Skill: ${s}`;
      })
      .join("\n");

    const memoryBlock =
      recalledMemories.length > 0
        ? [
            "RECALLED LONG-TERM MEMORIES (weave naturally into replies—do NOT recite like a list):",
            ...recalledMemories.map(
              (m, i) =>
                `${i + 1}. ${m.pinned ? "[PINNED] " : ""}${m.content} (source: ${m.source})`
            ),
          ].join("\n")
        : "RECALLED LONG-TERM MEMORIES: None retrieved for this turn.";

    const systemPrompt = [
      baseSafety,
      relationshipTemplate,
      persona.soulPrompt ? persona.soulPrompt : sliderBlock,
      skillBlocks ? `ACTIVE SKILLS:\n${skillBlocks}` : "",
      memoryBlock,
    ]
      .filter(Boolean)
      .join("\n\n---\n\n");

    const historyMessages: ChatPromptMessage[] = recentMessages.slice(-14).map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.content,
    }));

    return [
      { role: "system", content: systemPrompt },
      ...historyMessages,
      { role: "user", content: userMessage },
    ];
  }
}
