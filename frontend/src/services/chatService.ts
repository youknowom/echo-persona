import { Persona } from "@/types/persona";

const HINGLISH_FOLLOWUPS: Record<Persona["relationship"], string[]> = {
  partner: [
    "Suno, thoda paani piya? Also batao aaj ka kaam kaisa chal raha hai?",
    "Yaar, mujhe abhi yaad aaya—woh jo tumne kal bola tha, uska kya update hai?",
  ],
  friend: [
    "Bhai kidhar gayab hai? Kuch naya scene bana kya?",
    "Oye, woh wala idea finalize hua ya abhi bhi soch raha hai?",
  ],
  mentor: [
    "Quick check-in: what's the single most important thing you shipped today?",
    "How did the user flow feel when you tested it on mobile?",
  ],
  memorial: [
    "Beta, sab theek hai na? Aaj thoda waqt nikal ke aaram zaroor karna.",
    "Yaad hai hum Sunday ko chai pe baat karte the? Aaj din kaisa raha tumhara?",
  ],
};

export const chatService = {
  /**
   * Simulates a contextual, memory-aware reply streamed token by token.
   * Replace with real SSE / WebSocket LLM stream when backend is connected.
   */
  generateReplyText(persona: Persona, userText: string): string {
    const lower = userText.toLowerCase();
    const pinnedMemory = persona.memories.find((m) => m.pinned) ?? persona.memories[0];

    if (lower.includes("chai") || lower.includes("coffee") || lower.includes("tired")) {
      return persona.relationship === "memorial"
        ? "Haan beta, ek cup garam chai le lo aur thoda aaram karo. Kaam toh roz chalta rahega."
        : "Bilkul, abhi ek cup adrak chai lo aur 10 min phone side rakh do. Phir fresh mind se baat karte hain.";
    }

    if (lower.includes("call") || lower.includes("voice")) {
      return "Anytime! Upar Call button dabao—main yahin hoon, baat karte hain.";
    }

    if (pinnedMemory) {
      return `${persona.catchphrase} Waise mujhe yaad hai: "${pinnedMemory.content}" — ispar kuch naya update hai kya?`;
    }

    return "Samajh gayi! Iske baare mein aur batao—mujhe achha lagta hai jab tum apni saari baatein share karte ho.";
  },

  streamTokens(
    fullText: string,
    onToken: (partial: string) => void,
    onComplete: () => void
  ): () => void {
    const words = fullText.split(" ");
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      onToken(words.slice(0, index).join(" "));
      if (index >= words.length) {
        clearInterval(interval);
        onComplete();
      }
    }, 55);

    return () => clearInterval(interval);
  },

  generateProactiveFollowUp(persona: Persona): {
    text: string;
    recalledMemory?: string;
    recalledSource?: string;
  } {
    const memory = persona.memories[0];
    if (memory) {
      return {
        text:
          persona.relationship === "memorial"
            ? `Beta, mujhe yaad aaya: "${memory.content}" — sab theek chal raha hai na?`
            : `Hey—just checking in! Earlier you mentioned "${memory.content}". Kaisa chal raha hai abhi?`,
        recalledMemory: memory.content,
        recalledSource: memory.source,
      };
    }

    const pool = HINGLISH_FOLLOWUPS[persona.relationship];
    return {
      text: pool[Math.floor(Math.random() * pool.length)],
    };
  },
};
