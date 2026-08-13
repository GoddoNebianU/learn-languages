import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";

const log = createLogger("activity");

/**
 * AI 操作审计（服务端）。写入 learn-ai schema 的 ai_activity_log，
 * 同时是 daily rate limit 的计数源与 usage 页面的数据源。
 * 失败只记日志不阻断主操作。
 */
export async function logActivity(input: {
  userId: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? undefined) as
          Prisma.InputJsonValue | undefined,
      },
    });
  } catch (e) {
    log.warn("Failed to log activity", { error: errorMessage(e) });
  }
}
