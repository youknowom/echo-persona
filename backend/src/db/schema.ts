import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  vector,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export interface AppearanceJson {
  skinTone: string;
  hairColor: string;
  hairStyle: "long-wavy" | "short-tousled" | "bob" | "silver-classic";
  outfitColor: string;
  eyeColor: string;
  accessory?: "none" | "glasses" | "earrings";
}

export interface ReplyToSnapshotJson {
  id: string;
  sender: "user" | "persona";
  text: string;
}

export interface ConsentEvidenceJson {
  statement: string;
  attestedAt: string;
  method: "explicit_checkbox" | "family_stewardship";
  ipAddress?: string;
}

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    refreshTokenHash: text("refresh_token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    email: text("email"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("oauth_provider_account_idx").on(t.provider, t.providerAccountId)]
);

export const emailTokens = pgTable(
  "email_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "verify_email" | "reset_password"
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("email_tokens_user_idx").on(t.userId)]
);

export const personas = pgTable(
  "personas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tagline: text("tagline").notNull(),
    relationship: text("relationship").notNull(), // partner | friend | mentor | memorial
    accentColor: text("accent_color").notNull().default("#E8A0B4"),
    bubbleGradient: text("bubble_gradient")
      .notNull()
      .default("linear-gradient(135deg, #8F3850 0%, #6E283C 100%)"),
    avatarUrl: text("avatar_url").notNull().default("/avatar/portrait.png"),
    appearance: jsonb("appearance").$type<AppearanceJson>().notNull(),
    catchphrase: text("catchphrase").notNull().default("Hey, how are you?"),
    skills: jsonb("skills").$type<string[]>().notNull().default([]),
    warmth: integer("warmth").notNull().default(85),
    humor: integer("humor").notNull().default(70),
    curiosity: integer("curiosity").notNull().default(85),
    formality: integer("formality").notNull().default(30),
    systemPromptOverride: text("system_prompt_override"),
    memoryEnabled: boolean("memory_enabled").notNull().default(true),
    proactiveEnabled: boolean("proactive_enabled").notNull().default(true),
    voiceNoteReplies: boolean("voice_note_replies").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("personas_owner_idx").on(t.ownerId)]
);

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  language: text("language").notNull().default("English (India)"),
  timezone: text("timezone").notNull().default("Asia/Kolkata (IST, UTC+5:30)"),
  defaultPersonaId: uuid("default_persona_id").references(() => personas.id, {
    onDelete: "set null",
  }),
  rememberNewConversations: boolean("remember_new_conversations").notNull().default(true),
  proactiveFollowUps: boolean("proactive_follow_ups").notNull().default(true),
  crossPersonaMemory: boolean("cross_persona_memory").notNull().default(false),
  disabledPersonaIds: jsonb("disabled_persona_ids").$type<string[]>().notNull().default([]),
  requireConsentCheck: boolean("require_consent_check").notNull().default(true),
  appearanceMode: text("appearance_mode").notNull().default("dark"),
  accentColor: text("accent_color").notNull().default("#E8A0B4"),
  bubbleStyle: text("bubble_style").notNull().default("soft"),
  notifyProactiveMessages: boolean("notify_proactive_messages").notNull().default(true),
  notifyMemoryReminders: boolean("notify_memory_reminders").notNull().default(true),
  notifyProductUpdates: boolean("notify_product_updates").notNull().default(false),
  notifyEmailSummaries: boolean("notify_email_summaries").notNull().default(false),
  dataRetention: text("data_retention").notNull().default("forever"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const personaAssets = pgTable(
  "persona_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // portrait | idle | talking | happy | listening | voice_sample
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("persona_assets_persona_idx").on(t.personaId)]
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    unreadCount: integer("unread_count").notNull().default(0),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("conversations_owner_persona_idx").on(t.ownerId, t.personaId)]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    sender: text("sender").notNull(), // user | persona
    type: text("type").notNull().default("text"), // text | voice | image | file
    content: text("content").notNull().default(""),
    audioAssetKey: text("audio_asset_key"),
    transcript: text("transcript"),
    voiceDuration: text("voice_duration"),
    voiceWaveform: jsonb("voice_waveform").$type<number[]>(),
    isProactive: boolean("is_proactive").notNull().default(false),
    recalledMemoryIds: jsonb("recalled_memory_ids").$type<string[]>().notNull().default([]),
    recalledMemory: text("recalled_memory"),
    recalledSource: text("recalled_source"),
    reactions: jsonb("reactions").$type<string[]>().notNull().default([]),
    replyToMessageId: uuid("reply_to_message_id"),
    replyToSnapshot: jsonb("reply_to_snapshot").$type<ReplyToSnapshotJson | null>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    modelUsed: text("model_used"),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    latencyMs: integer("latency_ms"),
    costMicroUsd: integer("cost_micro_usd"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("messages_conv_created_idx").on(t.conversationId, t.createdAt),
    index("messages_owner_persona_idx").on(t.ownerId, t.personaId),
  ]
);

export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull(), // whatsapp_export | pdf | journal | image | audio
    uiType: text("ui_type").notNull(), // chat_export | audio | document | note
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sizeLabel: text("size_label").notNull(),
    parseStatus: text("parse_status").notNull().default("pending"), // pending | processing | completed | failed
    parseError: text("parse_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("files_owner_persona_idx").on(t.ownerId, t.personaId)]
);

export const ingestionJobs = pgTable(
  "ingestion_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("queued"), // queued | processing | completed | failed
    chunksTotal: integer("chunks_total").notNull().default(0),
    chunksProcessed: integer("chunks_processed").notNull().default(0),
    memoriesCreated: integer("memories_created").notNull().default(0),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("ingestion_jobs_file_idx").on(t.fileId)]
);

export const memories = pgTable(
  "memories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("episodic"), // episodic | semantic | emotional | relational | procedural | preference
    category: text("category").notNull().default("event"), // preference | event | person | habit
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }),
    importance: doublePrecision("importance").notNull().default(0.6),
    importanceScore: integer("importance_score").notNull().default(6),
    emotionTag: text("emotion_tag"),
    isConsolidated: boolean("is_consolidated").notNull().default(false),
    pinned: boolean("pinned").notNull().default(false),
    source: text("source").notNull().default("Chat"),
    sourceMessageId: uuid("source_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    sourceFileId: uuid("source_file_id").references(() => files.id, {
      onDelete: "set null",
    }),
    lastRecalledAt: timestamp("last_recalled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("memories_owner_persona_idx").on(t.ownerId, t.personaId)]
);

export const voiceClones = pgTable(
  "voice_clones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    voiceName: text("voice_name").notNull(),
    voiceLabel: text("voice_label").notNull(),
    provider: text("provider").notNull().default("mock"),
    providerVoiceId: text("provider_voice_id"),
    sampleStorageKey: text("sample_storage_key"),
    consentStatus: text("consent_status").notNull().default("pending"), // pending | verified | rejected
    consentEvidence: jsonb("consent_evidence").$type<ConsentEvidenceJson | null>(),
    consentVerifiedAt: timestamp("consent_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("voice_clones_owner_persona_idx").on(t.ownerId, t.personaId)]
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull(),
    done: boolean("done").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("activity_owner_persona_idx").on(t.ownerId, t.personaId)]
);

export const callSessions = pgTable(
  "call_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    roomName: text("room_name").notNull(),
    provider: text("provider").notNull().default("mock"),
    status: text("status").notNull().default("active"), // active | ended
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    minutesBilled: doublePrecision("minutes_billed").notNull().default(0),
  },
  (t) => [index("call_sessions_owner_idx").on(t.ownerId)]
);

export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id").references(() => personas.id, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(), // message | voice_minute | tts_chars | stt_seconds | embedding | storage
    quantity: doublePrecision("quantity").notNull(),
    provider: text("provider").notNull().default("mock"),
    model: text("model"),
    costMicroUsd: integer("cost_micro_usd").notNull().default(0),
    periodMonth: text("period_month").notNull(), // YYYY-MM
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("usage_events_owner_period_idx").on(t.ownerId, t.periodMonth, t.kind)]
);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().default("free"), // free | pro
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  status: text("status").notNull().default("active"), // active | past_due | canceled
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true })
    .defaultNow()
    .notNull(),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  cardBrand: text("card_brand"),
  cardLast4: text("card_last4"),
  cardExpiry: text("card_expiry"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    stripeInvoiceId: text("stripe_invoice_id"),
    invoiceDate: timestamp("invoice_date", { withTimezone: true }).defaultNow().notNull(),
    amountCents: integer("amount_cents").notNull(),
    amountLabel: text("amount_label").notNull(),
    status: text("status").notNull().default("Paid"), // Paid | Failed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("invoices_user_idx").on(t.userId)]
);

export const proactiveSchedules = pgTable("proactive_schedules", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  personaId: uuid("persona_id")
    .notNull()
    .unique()
    .references(() => personas.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(true),
  quietHoursStart: integer("quiet_hours_start").notNull().default(23),
  quietHoursEnd: integer("quiet_hours_end").notNull().default(8),
  maxPerDay: integer("max_per_day").notNull().default(2),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).defaultNow().notNull(),
});

export const exportJobs = pgTable(
  "export_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("queued"), // queued | processing | completed | failed
    storageKey: text("storage_key"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("export_jobs_owner_idx").on(t.ownerId)]
);

export const personaSouls = pgTable(
  "persona_souls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    soulJson: jsonb("soul_json").$type<Record<string, unknown>>().notNull(),
    renderedPrompt: text("rendered_prompt").notNull(),
    changeNote: text("change_note").notNull().default("Initial Soul created"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("persona_souls_persona_ver_idx").on(t.personaId, t.version)]
);

export const memoryConsolidations = pgTable(
  "memory_consolidations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    summary: text("summary").notNull(),
    mergedCount: integer("merged_count").notNull().default(0),
    decayedCount: integer("decayed_count").notNull().default(0),
    promotedCount: integer("promoted_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("memory_consolidations_persona_idx").on(t.personaId, t.createdAt)]
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id"),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_log_user_idx").on(t.userId)]
);
