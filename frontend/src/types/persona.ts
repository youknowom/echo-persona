export type RelationshipType = "partner" | "friend" | "mentor" | "memorial";

export type AvatarState =
  | "idle"
  | "thinking"
  | "talking"
  | "listening"
  | "happy";

export interface AvatarAppearance {
  skinTone: string;
  hairColor: string;
  hairStyle: "long-wavy" | "short-tousled" | "bob" | "silver-classic";
  outfitColor: string;
  eyeColor: string;
  accessory?: "none" | "glasses" | "earrings";
}

export type MemoryType =
  | "episodic"
  | "semantic"
  | "emotional"
  | "relational"
  | "procedural"
  | "preference";

export interface MemoryItem {
  id: string;
  content: string;
  category: "preference" | "event" | "person" | "habit";
  type?: MemoryType;
  importance?: number;
  importanceScore?: number;
  emotionTag?: string;
  isConsolidated?: boolean;
  source: string;
  createdAt: string;
  pinned?: boolean;
}

export interface SoulDocument {
  identity: {
    name: string;
    relationship: RelationshipType;
    petName: string;
    ageVibe: string;
    languageScript: "roman-hinglish" | "devanagari" | "english";
    emojiLevel: "none" | "subtle" | "expressive";
    messageLength: "short" | "balanced" | "detailed";
    doubleTextHabit: boolean;
    description: string;
  };
  voice: {
    warmth: number;
    humor: number;
    teasing: number;
    formality: number;
    signaturePhrases: string[];
    forbiddenWords: string[];
    comfortStyle: string;
    celebrateStyle: string;
    scoldStyle: string;
  };
  bond: {
    sharedHistory: string;
    insideJokes: string[];
    importantDates: string[];
    boundaries: string[];
  };
}

export interface KnowledgeFile {
  id: string;
  name: string;
  type: "chat_export" | "audio" | "document" | "note";
  size: string;
  uploadedAt: string;
}

export interface ActivityEvent {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  group: "Today" | "Yesterday";
  done?: boolean;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "persona";
  text: string;
  timestamp: string;
  dateGroup?: "Today" | "Yesterday";
  isProactive?: boolean;
  recalledMemory?: string;
  recalledSource?: string;
  recalledCount?: number;
  recalledMemories?: Array<{
    id: string;
    content: string;
    source: string;
  }>;
  reactions?: string[];
  replyTo?: {
    id: string;
    sender: "user" | "persona";
    text: string;
  };
  voiceNote?: {
    duration: string;
    waveform: number[];
  };
}

export interface Persona {
  id: string;
  name: string;
  tagline: string;
  relationship: RelationshipType;
  accentColor: string;
  bubbleGradient: string;
  avatarUrl: string;
  appearance: AvatarAppearance;
  unreadCount: number;
  voiceCloned: boolean;
  voiceLabel: string;
  voiceMinutesUsed: number;
  voiceMinutesLimit: number;
  consentVerifiedAt?: string;
  proactiveEnabled: boolean;
  voiceNoteReplies?: boolean;
  soul?: SoulDocument;
  soulVersion?: number;
  catchphrase: string;
  skills: string[];
  traits: {
    warmth: number;
    humor: number;
    curiosity: number;
  };
  memories: MemoryItem[];
  files: KnowledgeFile[];
  activities: ActivityEvent[];
  messages: ChatMessage[];
}
