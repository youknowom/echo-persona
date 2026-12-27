export type SettingsSection =
  | "general"
  | "account"
  | "billing"
  | "memory"
  | "voice"
  | "appearance"
  | "notifications"
  | "privacy"
  | "help"
  | "legal";

export interface UsageMetric {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  caption: string;
}

export interface InvoiceItem {
  id: string;
  date: string;
  amount: string;
  status: "Paid" | "Failed";
}

export interface UserSettingsState {
  profile: {
    name: string;
    email: string;
    language: string;
    timezone: string;
    defaultPersonaId: string;
  };
  billing: {
    planName: "Free" | "Pro";
    priceLabel: string;
    renewalDate: string;
    cardBrand: string;
    cardLast4: string;
    cardExpiry: string;
    subscriptionCancelled: boolean;
    metrics: UsageMetric[];
    invoices: InvoiceItem[];
  };
  memoryControls: {
    rememberNewConversations: boolean;
    proactiveFollowUps: boolean;
    crossPersonaMemory: boolean;
    disabledPersonaIds: string[];
  };
  voiceControls: {
    requireConsentCheck: boolean;
  };
  appearance: {
    mode: "light" | "dark" | "system";
    accentColor: string;
    bubbleStyle: "soft" | "classic";
  };
  notifications: {
    proactiveMessages: boolean;
    memoryReminders: boolean;
    productUpdates: boolean;
    emailSummaries: boolean;
  };
  privacy: {
    dataRetention: "forever" | "1y" | "30d";
  };
}

export const INITIAL_USER_SETTINGS: UserSettingsState = {
  profile: {
    name: "Om",
    email: "om@echopersona.app",
    language: "English (India)",
    timezone: "Asia/Kolkata (IST, UTC+5:30)",
    defaultPersonaId: "aarohi-01",
  },
  billing: {
    planName: "Pro",
    priceLabel: "$18 / month",
    renewalDate: "Jan 2, 2027",
    cardBrand: "Visa",
    cardLast4: "4242",
    cardExpiry: "09/29",
    subscriptionCancelled: false,
    metrics: [
      {
        id: "messages",
        label: "Messages this month",
        used: 1420,
        limit: 2000,
        caption: "Resets on Jan 2",
      },
      {
        id: "voice",
        label: "Voice minutes",
        used: 100,
        limit: 120,
        unit: "min",
        caption: "Resets on Jan 2",
      },
      {
        id: "personas",
        label: "Personas created",
        used: 4,
        limit: 10,
        caption: "Active across your archive",
      },
      {
        id: "memory",
        label: "Memory storage",
        used: 18.4,
        limit: 50,
        unit: "MB",
        caption: "Encrypted episodic vault",
      },
      {
        id: "files",
        label: "File uploads",
        used: 7,
        limit: 25,
        caption: "Chat exports, notes & audio",
      },
    ],
    invoices: [
      { id: "inv-1", date: "Dec 2, 2026", amount: "$18.00", status: "Paid" },
      { id: "inv-2", date: "Nov 2, 2026", amount: "$18.00", status: "Paid" },
      { id: "inv-3", date: "Oct 2, 2026", amount: "$18.00", status: "Paid" },
    ],
  },
  memoryControls: {
    rememberNewConversations: true,
    proactiveFollowUps: true,
    crossPersonaMemory: false,
    disabledPersonaIds: [],
  },
  voiceControls: {
    requireConsentCheck: true,
  },
  appearance: {
    mode: "dark",
    accentColor: "#E8A0B4",
    bubbleStyle: "soft",
  },
  notifications: {
    proactiveMessages: true,
    memoryReminders: true,
    productUpdates: false,
    emailSummaries: false,
  },
  privacy: {
    dataRetention: "forever",
  },
};
