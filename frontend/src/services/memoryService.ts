import { MemoryItem } from "@/types/persona";

export const memoryService = {
  /**
   * Heuristic check for whether a user message contains a memorable personal detail.
   * Replace with backend LLM memory-extraction pipeline later.
   */
  shouldPromptSave(text: string): boolean {
    const trimmed = text.trim();
    if (trimmed.length < 18) return false;
    const keywords = [
      "love",
      "like",
      "prefer",
      "chai",
      "coffee",
      "friday",
      "tomorrow",
      "trip",
      "pitch",
      "maa",
      "mom",
      "meeting",
      "birthday",
      "pasand",
      "kal",
      "plan",
    ];
    const lower = trimmed.toLowerCase();
    return keywords.some((k) => lower.includes(k)) || trimmed.length > 42;
  },

  createMemory(
    content: string,
    category: MemoryItem["category"] = "event",
    source = "Chat • Just now"
  ): MemoryItem {
    return {
      id: `mem-${Date.now()}`,
      content: content.trim(),
      category,
      source,
      createdAt: "Just now",
      pinned: false,
    };
  },
};
