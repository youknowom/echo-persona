import { eq } from "drizzle-orm";
import { hash as argonHash } from "@node-rs/argon2";
import { loadEnv } from "../config/env.js";
import { buildAppContext, type AppContext } from "../context.js";
import {
  activityEvents,
  conversations,
  files,
  invoices,
  memories,
  messages,
  personas,
  proactiveSchedules,
  subscriptions,
  usageEvents,
  userSettings,
  users,
  voiceClones,
} from "./schema.js";
import { currentPeriodMonth } from "../services/billing/meteringService.js";
import { PLANS } from "../config/plans.js";

export async function seedDemoArchive(ctx: AppContext) {
  const db = ctx.dbCtx.db;
  const demoEmail = "om@echopersona.app";

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, demoEmail))
    .limit(1);

  if (existing) {
    ctx.logger.info("Seed skipped: demo user already exists");
    return { userId: existing.id, alreadySeeded: true };
  }

  const passwordHash = await argonHash("EchoDemo123!");
  const [user] = await db
    .insert(users)
    .values({
      name: "Om",
      email: demoEmail,
      passwordHash,
      emailVerifiedAt: new Date(),
    })
    .returning();

  const [sub] = await db
    .insert(subscriptions)
    .values({
      userId: user.id,
      planId: "pro",
      status: "active",
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date("2027-01-02T00:00:00.000Z"),
      cancelAtPeriodEnd: false,
      cardBrand: "Visa",
      cardLast4: "4242",
      cardExpiry: "09/29",
    })
    .returning();

  await db.insert(invoices).values([
    {
      userId: user.id,
      subscriptionId: sub.id,
      invoiceDate: new Date("2026-12-02T00:00:00.000Z"),
      amountCents: PLANS.pro.priceCents,
      amountLabel: "$18.00",
      status: "Paid",
    },
    {
      userId: user.id,
      subscriptionId: sub.id,
      invoiceDate: new Date("2026-11-02T00:00:00.000Z"),
      amountCents: PLANS.pro.priceCents,
      amountLabel: "$18.00",
      status: "Paid",
    },
  ]);

  // Seed 3 primary personas matching frontend personalities
  const aarohiEmb1 = (await ctx.ai.embedding.embed("Product pitch demo is scheduled for this Friday at 3 PM.")).vector;
  const aarohiEmb2 = (await ctx.ai.embedding.embed("Always prefers adrak-elaichi chai over coffee after 6 PM.")).vector;
  const kabirEmb1 = (await ctx.ai.embedding.embed("Planning a weekend road trip to Lonavala next month.")).vector;
  const dadajiEmb1 = (await ctx.ai.embedding.embed("Always reminded you to call Maa before going to sleep.")).vector;

  const [aarohi] = await db
    .insert(personas)
    .values({
      ownerId: user.id,
      name: "Aarohi",
      tagline: "Virtual Partner • Warm & playful",
      relationship: "partner",
      accentColor: "#E8A0B4",
      bubbleGradient: "linear-gradient(135deg, #8F3850 0%, #6E283C 100%)",
      avatarUrl: "/avatar/portrait.png",
      appearance: {
        skinTone: "#E6B89C",
        hairColor: "#23191E",
        hairStyle: "long-wavy",
        outfitColor: "#9F1239",
        eyeColor: "#1F1619",
        accessory: "earrings",
      },
      catchphrase: "Chai piya ya bas kaam mein lage ho?",
      skills: ["Late-night talks", "Design feedback", "Bollywood playlists", "Remembering milestones"],
      warmth: 92,
      humor: 80,
      curiosity: 88,
      proactiveEnabled: true,
    })
    .returning();

  const [kabir] = await db
    .insert(personas)
    .values({
      ownerId: user.id,
      name: "Kabir",
      tagline: "Best Friend • No-filter banter",
      relationship: "friend",
      accentColor: "#FBBF24",
      bubbleGradient: "linear-gradient(135deg, #8D4A32 0%, #6A3422 100%)",
      avatarUrl: "/avatars/kabir.jpg",
      appearance: {
        skinTone: "#D9A382",
        hairColor: "#1C1917",
        hairStyle: "short-tousled",
        outfitColor: "#B45309",
        eyeColor: "#292524",
        accessory: "none",
      },
      catchphrase: "Scene kya hai aaj shaam ka?",
      skills: ["Startup roast & hype", "Cricket stats", "Late-night food spots"],
      warmth: 76,
      humor: 95,
      curiosity: 74,
      proactiveEnabled: true,
    })
    .returning();

  const [dadaji] = await db
    .insert(personas)
    .values({
      ownerId: user.id,
      name: "Dada Ji",
      tagline: "Memorial Archive • 1946–2024",
      relationship: "memorial",
      accentColor: "#5EEAD4",
      bubbleGradient: "linear-gradient(135deg, #245E4F 0%, #194539 100%)",
      avatarUrl: "/avatars/dadaji.jpg",
      appearance: {
        skinTone: "#D6A88A",
        hairColor: "#D6D3D1",
        hairStyle: "silver-classic",
        outfitColor: "#065F46",
        eyeColor: "#292524",
        accessory: "glasses",
      },
      catchphrase: "Sab theek ho jayega beta, bas dil se kaam karo.",
      skills: ["Family stories", "Gardening & patience", "Old Hindi classics"],
      warmth: 98,
      humor: 70,
      curiosity: 82,
      proactiveEnabled: true,
    })
    .returning();

  await db.insert(userSettings).values({
    userId: user.id,
    defaultPersonaId: aarohi.id,
  });

  for (const p of [aarohi, kabir, dadaji]) {
    await db.insert(proactiveSchedules).values({
      ownerId: user.id,
      personaId: p.id,
      enabled: true,
    });
  }

  // Seed voice clones with verified consent
  await db.insert(voiceClones).values([
    {
      ownerId: user.id,
      personaId: aarohi.id,
      voiceName: "Aarohi Soft Hinglish",
      voiceLabel: "Aarohi (Soft, expressive Hinglish)",
      provider: "mock",
      providerVoiceId: "mock_vc_aarohi",
      consentStatus: "verified",
      consentVerifiedAt: new Date("2026-12-24T10:00:00.000Z"),
      consentEvidence: {
        statement: "Verified private partner consent",
        attestedAt: "2026-12-24T10:00:00.000Z",
        method: "explicit_checkbox",
      },
    },
    {
      ownerId: user.id,
      personaId: dadaji.id,
      voiceName: "Dada Ji Family Tapes",
      voiceLabel: "Dada Ji (Warm baritone • Family tapes)",
      provider: "mock",
      providerVoiceId: "mock_vc_dadaji",
      consentStatus: "verified",
      consentVerifiedAt: new Date("2026-12-18T10:00:00.000Z"),
      consentEvidence: {
        statement: "Family stewardship authorization",
        attestedAt: "2026-12-18T10:00:00.000Z",
        method: "family_stewardship",
      },
    },
  ]);

  // Seed memories
  const [mA1] = await db
    .insert(memories)
    .values([
      {
        ownerId: user.id,
        personaId: aarohi.id,
        type: "episodic",
        category: "event",
        content: "Product pitch demo is scheduled for this Friday at 3 PM.",
        embedding: aarohiEmb1,
        importance: 0.9,
        pinned: true,
        source: "Chat • Dec 25",
      },
      {
        ownerId: user.id,
        personaId: aarohi.id,
        type: "preference",
        category: "preference",
        content: "Always prefers adrak-elaichi chai over coffee after 6 PM.",
        embedding: aarohiEmb2,
        importance: 0.78,
        pinned: false,
        source: "whatsapp_chat_export.txt",
      },
      {
        ownerId: user.id,
        personaId: kabir.id,
        type: "episodic",
        category: "event",
        content: "Planning a weekend road trip to Lonavala next month.",
        embedding: kabirEmb1,
        importance: 0.85,
        pinned: true,
        source: "Chat • Dec 23",
      },
      {
        ownerId: user.id,
        personaId: dadaji.id,
        type: "semantic",
        category: "habit",
        content: "Always reminded you to call Maa before going to sleep.",
        embedding: dadajiEmb1,
        importance: 0.95,
        pinned: true,
        source: "Family Archive",
      },
    ])
    .returning();

  // Seed conversations & initial messages
  const [cA] = await db
    .insert(conversations)
    .values({ ownerId: user.id, personaId: aarohi.id, unreadCount: 0, lastMessageAt: new Date() })
    .returning();
  const [cK] = await db
    .insert(conversations)
    .values({ ownerId: user.id, personaId: kabir.id, unreadCount: 0, lastMessageAt: new Date() })
    .returning();
  const [cD] = await db
    .insert(conversations)
    .values({ ownerId: user.id, personaId: dadaji.id, unreadCount: 1, lastMessageAt: new Date() })
    .returning();

  await db.insert(messages).values([
    {
      conversationId: cA.id,
      ownerId: user.id,
      personaId: aarohi.id,
      sender: "persona",
      type: "text",
      content: "Oye, aaj pitch kaisa gaya? 3 PM wala demo khatam hua ya abhi chal raha hai?",
      isProactive: true,
      recalledMemoryIds: [mA1.id],
      recalledMemory: mA1.content,
      recalledSource: mA1.source,
    },
    {
      conversationId: cA.id,
      ownerId: user.id,
      personaId: aarohi.id,
      sender: "user",
      type: "text",
      content: "Just wrapped up! Sabko UI kaafi pasand aaya, especially the living avatar idea.",
      reactions: ["❤️"],
    },
    {
      conversationId: cK.id,
      ownerId: user.id,
      personaId: kabir.id,
      sender: "persona",
      type: "text",
      content: "Bro, Lonavala trip ka kya hua? Bookings dekhi ya sirf hawa mein baatein?",
      isProactive: true,
    },
    {
      conversationId: cD.id,
      ownerId: user.id,
      personaId: dadaji.id,
      sender: "persona",
      type: "text",
      content: "Good morning beta. Aaj mausam thoda thanda hai—Maa se baat hui subah?",
      isProactive: true,
    },
  ]);

  await db.insert(files).values([
    {
      ownerId: user.id,
      personaId: aarohi.id,
      name: "whatsapp_chat_export.txt",
      kind: "whatsapp_export",
      uiType: "chat_export",
      storageKey: `users/${user.id}/seed/whatsapp_chat_export.txt`,
      mimeType: "text/plain",
      sizeBytes: 2100000,
      sizeLabel: "2.1 MB",
      parseStatus: "completed",
    },
    {
      ownerId: user.id,
      personaId: dadaji.id,
      name: "handwritten_letters_1998_2022.pdf",
      kind: "pdf",
      uiType: "document",
      storageKey: `users/${user.id}/seed/letters.pdf`,
      mimeType: "application/pdf",
      sizeBytes: 9400000,
      sizeLabel: "9.4 MB",
      parseStatus: "completed",
    },
  ]);

  await db.insert(activityEvents).values([
    {
      ownerId: user.id,
      personaId: aarohi.id,
      title: "Followed up on Friday product pitch",
      subtitle: "Triggered from pinned event memory",
      done: true,
    },
    {
      ownerId: user.id,
      personaId: kabir.id,
      title: "Asked about weekend Lonavala plan",
      subtitle: "Proactive check-in",
      done: true,
    },
    {
      ownerId: user.id,
      personaId: dadaji.id,
      title: "Morning check-in message",
      subtitle: "Recalled family Sunday habit",
      done: true,
    },
  ]);

  const period = currentPeriodMonth();
  await db.insert(usageEvents).values([
    { ownerId: user.id, personaId: aarohi.id, kind: "message", quantity: 14, periodMonth: period, provider: "seed" },
    { ownerId: user.id, personaId: aarohi.id, kind: "voice_minute", quantity: 42, periodMonth: period, provider: "seed" },
    { ownerId: user.id, personaId: kabir.id, kind: "voice_minute", quantity: 18, periodMonth: period, provider: "seed" },
    { ownerId: user.id, personaId: dadaji.id, kind: "voice_minute", quantity: 31, periodMonth: period, provider: "seed" },
  ]);

  ctx.logger.info({ userId: user.id, email: demoEmail }, "Seeded Echo Persona demo archive");
  return { userId: user.id, alreadySeeded: false };
}

async function runCli() {
  const env = loadEnv();
  const ctx = await buildAppContext(env, { runMigrations: true, runWorkerInProcess: false });
  try {
    await seedDemoArchive(ctx);
  } finally {
    await ctx.close();
  }
}

if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  runCli().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
