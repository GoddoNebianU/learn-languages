import type { PrismaClient } from "@generated/languages/client";
import { errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";
import { getRequestContext } from "@/modules/auth/request-context";

const log = createLogger({ name: "language-activity" });

export interface LogActivityParams {
  userId: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | number | null;
  metadata?: Record<string, unknown> | undefined;
  ip?: string | null;
  userAgent?: string | null;
}

/** 写一条业务审计；永远不抛出，避免审计失败破坏主流程。 */
export async function logActivity(
  prisma: PrismaClient,
  params: LogActivityParams,
): Promise<void> {
  const context = getRequestContext();
  const ip = params.ip !== undefined ? params.ip : (context?.ip ?? null);
  const userAgent =
    params.userAgent !== undefined
      ? params.userAgent
      : (context?.userAgent ?? null);

  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType ?? null,
        entityId: params.entityId != null ? String(params.entityId) : null,
        ip,
        userAgent,
        metadata: params.metadata as never,
      },
    });
  } catch (error) {
    log.error("failed to log activity", {
      error: errorMessage(error),
      action: params.action,
    });
  }
}
