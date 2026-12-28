export type PlanId = "free" | "pro";
export type MeterId = "messages" | "voice" | "personas" | "memory" | "files";
export type ThresholdStatus = "ok" | "amber" | "red";

export interface PlanDefinition {
  id: PlanId;
  displayName: "Free" | "Pro";
  priceCents: number;
  priceLabel: string;
  limits: {
    messagesPerMonth: number;
    voiceMinutesPerMonth: number;
    personasTotal: number;
    memoryStorageMb: number;
    filesTotal: number;
  };
}

export const AMBER_THRESHOLD_PERCENT = 80;
export const RED_THRESHOLD_PERCENT = 100;

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    displayName: "Free",
    priceCents: 0,
    priceLabel: "$0 / month",
    limits: {
      messagesPerMonth: 150,
      voiceMinutesPerMonth: 15,
      personasTotal: 2,
      memoryStorageMb: 10,
      filesTotal: 5,
    },
  },
  pro: {
    id: "pro",
    displayName: "Pro",
    priceCents: 1800,
    priceLabel: "$18 / month",
    limits: {
      messagesPerMonth: 2000,
      voiceMinutesPerMonth: 120,
      personasTotal: 10,
      memoryStorageMb: 50,
      filesTotal: 25,
    },
  },
};

export interface EvaluatedMeter {
  id: MeterId;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  usedBytes?: number;
  displayUsed?: string;
  percent: number;
  thresholdStatus: ThresholdStatus;
  caption: string;
}

export function evaluateThresholdStatus(used: number, limit: number): {
  percent: number;
  thresholdStatus: ThresholdStatus;
} {
  if (limit <= 0) {
    return { percent: 100, thresholdStatus: "red" };
  }
  const percent = Math.min(100, Math.round((used / limit) * 100));
  if (percent >= RED_THRESHOLD_PERCENT) {
    return { percent, thresholdStatus: "red" };
  }
  if (percent >= AMBER_THRESHOLD_PERCENT) {
    return { percent, thresholdStatus: "amber" };
  }
  return { percent, thresholdStatus: "ok" };
}

export function getPlanLimitForMeter(planId: PlanId, meter: MeterId): number {
  const limits = PLANS[planId].limits;
  switch (meter) {
    case "messages":
      return limits.messagesPerMonth;
    case "voice":
      return limits.voiceMinutesPerMonth;
    case "personas":
      return limits.personasTotal;
    case "memory":
      return limits.memoryStorageMb;
    case "files":
      return limits.filesTotal;
  }
}

export function getMeterMeta(meter: MeterId, resetLabel: string): {
  label: string;
  unit?: string;
  caption: string;
} {
  switch (meter) {
    case "messages":
      return { label: "Messages this month", caption: `Resets on ${resetLabel}` };
    case "voice":
      return { label: "Voice minutes", unit: "min", caption: `Resets on ${resetLabel}` };
    case "personas":
      return { label: "Personas created", caption: "Active across your archive" };
    case "memory":
      return { label: "Memory storage", unit: "MB", caption: "Encrypted episodic vault" };
    case "files":
      return { label: "File uploads", caption: "Chat exports, notes & audio" };
  }
}
