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
  systemPromptOverride?: string | null;
}

export interface RetrievedMemoryContext {
  id: string;
  content: string;
  source: string;
  pinned: boolean;
  score: number;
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

    const memoryBlock =
      recalledMemories.length > 0
        ? [
            "RECALLED LONG-TERM MEMORIES (ordered by relevance & pinned priority):",
            ...recalledMemories.map(
              (m, i) =>
                `${i + 1}. ${m.pinned ? "[PINNED] " : ""}${m.content} (source: ${m.source})`
            ),
          ].join("\n")
        : "RECALLED LONG-TERM MEMORIES: None retrieved for this turn.";

    const systemPrompt = [baseSafety, relationshipTemplate, sliderBlock, memoryBlock].join(
      "\n\n---\n\n"
    );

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
