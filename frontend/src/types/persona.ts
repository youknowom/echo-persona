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

export interface MemoryItem {
  id: string;
  content: string;
  category: "preference" | "event" | "person" | "habit";
  source: string;
  createdAt: string;
  pinned?: boolean;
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
