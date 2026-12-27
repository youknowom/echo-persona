import { describe, it, expect } from "vitest";
import {
  PLANS,
  evaluateThresholdStatus,
  getPlanLimitForMeter,
} from "../../src/config/plans.js";
import {
  cosineSimilarity,
  scoreMemoryCandidate,
} from "../../src/services/memory/memoryService.js";
import { PromptBuilder } from "../../src/services/ai/promptBuilder.js";
import { parseWhatsAppTextToChunks } from "../../src/services/files/ingestionService.js";
import {
  DefaultVirusScanner,
  stripImageMetadata,
} from "../../src/lib/uploadSecurity.js";
import { isWithinQuietHours } from "../../src/services/lifecycle/lifecycleService.js";

describe("Billing & Plan Metering Unit Tests", () => {
  it("defines matching Free and Pro limits in central plans config", () => {
    expect(PLANS.free.limits.personasTotal).toBe(2);
    expect(PLANS.pro.limits.personasTotal).toBe(10);
    expect(getPlanLimitForMeter("pro", "messages")).toBe(2000);
    expect(getPlanLimitForMeter("free", "voice")).toBe(15);
  });

  it("flags amber at >=80% and red at 100%", () => {
    expect(evaluateThresholdStatus(50, 100)).toEqual({ percent: 50, thresholdStatus: "ok" });
    expect(evaluateThresholdStatus(80, 100)).toEqual({ percent: 80, thresholdStatus: "amber" });
    expect(evaluateThresholdStatus(100, 120)).toEqual({ percent: 83, thresholdStatus: "amber" });
    expect(evaluateThresholdStatus(100, 100)).toEqual({ percent: 100, thresholdStatus: "red" });
  });
});

describe("Memory Cosine & Ranking Unit Tests", () => {
  it("computes cosine similarity accurately", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 5);
  });

  it("weights pinned and recent important memories higher", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    const pinnedScore = scoreMemoryCandidate({
      cosine: 0.6,
      importance: 0.8,
      pinned: true,
      createdAt: now,
      now,
    });
    const unpinnedScore = scoreMemoryCandidate({
      cosine: 0.6,
      importance: 0.8,
      pinned: false,
      createdAt: now,
      now,
    });
    expect(pinnedScore).toBeGreaterThan(unpinnedScore);
  });
});

describe("PromptBuilder & Safety Guardrails Unit Tests", () => {
  it("assembles memorial prompt with strict non-impersonation and helpline guardrails", () => {
    const builder = new PromptBuilder();
    const msgs = builder.buildConversationMessages({
      persona: {
        name: "Dada Ji",
        relationship: "memorial",
        tagline: "Memorial Archive",
        catchphrase: "Sab theek ho jayega beta",
        warmth: 95,
        humor: 70,
        curiosity: 80,
        formality: 40,
        skills: ["Family stories"],
      },
      recalledMemories: [
        {
          id: "m1",
          content: "Always reminded you to call Maa",
          source: "Family Archive",
          pinned: true,
          score: 0.99,
        },
      ],
      recentMessages: [{ sender: "user", content: "Missed you today" }],
      userMessage: "Tell me a story",
    });

    expect(msgs[0].role).toBe("system");
    expect(msgs[0].content).toContain("NEVER claim to be literally alive");
    expect(msgs[0].content).toContain("KIRAN 1800-599-0019");
    expect(msgs[0].content).toContain("[PINNED] Always reminded you to call Maa");
    expect(msgs.at(-1)?.content).toBe("Tell me a story");
  });
});

describe("WhatsApp Parser, EXIF Strip, Virus Scan & Quiet Hours Unit Tests", () => {
  it("parses WhatsApp export lines into readable chunks", () => {
    const sample = [
      "24/12/2026, 2:42 pm - Messages and calls are end-to-end encrypted.",
      "24/12/2026, 2:43 pm - Aarohi: Adrak chai peene chalein?",
      "24/12/2026, 2:44 pm - Om: Haan 5 baje milte hain Marine Drive pe.",
      "24/12/2026, 2:45 pm - Aarohi: <Media omitted>",
    ].join("\n");

    const chunks = parseWhatsAppTextToChunks(sample, 200);
    expect(chunks.length).toBe(1);
    expect(chunks[0]).toContain("Aarohi: Adrak chai peene chalein?");
    expect(chunks[0]).toContain("Marine Drive");
    expect(chunks[0]).not.toContain("<Media omitted>");
  });

  it("strips PNG metadata tEXt/eXIf chunks cleanly", () => {
    const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.concat([
      Buffer.from([0, 0, 0, 1]),
      Buffer.from("IHDR"),
      Buffer.from([1]),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const textData = Buffer.from("Camera=iPhone");
    const textChunk = Buffer.concat([
      Buffer.from([0, 0, 0, textData.length]),
      Buffer.from("tEXt"),
      textData,
      Buffer.from([0, 0, 0, 0]),
    ]);
    const iend = Buffer.concat([
      Buffer.from([0, 0, 0, 0]),
      Buffer.from("IEND"),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const dirtyPng = Buffer.concat([pngSig, ihdr, textChunk, iend]);
    const stripped = stripImageMetadata(dirtyPng, "image/png");
    expect(stripped.includes("Camera=iPhone")).toBe(false);
    expect(stripped.includes("IHDR")).toBe(true);
  });

  it("flags EICAR signature via VirusScanner", async () => {
    const scanner = new DefaultVirusScanner();
    const res = await scanner.scan(
      Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"),
      "bad.txt"
    );
    expect(res.clean).toBe(false);
  });

  it("evaluates IST quiet hours accurately", () => {
    // 18:00 UTC = 23:30 IST -> inside overnight quiet hours 23..8
    expect(
      isWithinQuietHours(new Date("2026-12-27T18:00:00Z"), "Asia/Kolkata (IST, UTC+5:30)", 23, 8)
    ).toBe(true);
    // 06:00 UTC = 11:30 IST -> daytime, allowed
    expect(
      isWithinQuietHours(new Date("2026-12-27T06:00:00Z"), "Asia/Kolkata (IST, UTC+5:30)", 23, 8)
    ).toBe(false);
  });
});
