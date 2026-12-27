import type { AppDatabase } from "../../db/client.js";
import { auditLog } from "../../db/schema.js";

export async function recordAudit(
  db: AppDatabase,
  params: {
    userId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
  }
): Promise<void> {
  await db.insert(auditLog).values({
    userId: params.userId,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    metadata: params.metadata ?? {},
    ipAddress: params.ipAddress ?? null,
  });
}
