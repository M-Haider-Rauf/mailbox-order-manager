import { db, type Database } from "@/db";
import { securityAuditLogs, type SecurityAuditAction } from "@/db/schema";

export interface RecordSecurityAuditInput {
  action: SecurityAuditAction;
  actorId?: string | null;
  targetUserId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

type DbExecutor = Pick<Database, "insert">;

export const SecurityAuditRepository = {
  async record(
    input: RecordSecurityAuditInput,
    executor: DbExecutor = db,
  ): Promise<void> {
    await executor.insert(securityAuditLogs).values({
      action: input.action,
      actorId: input.actorId ?? null,
      targetUserId: input.targetUserId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      metadata: input.metadata ?? null,
    });
  },
};
