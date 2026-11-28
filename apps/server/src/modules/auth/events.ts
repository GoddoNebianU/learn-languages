import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { PrismaClient } from "@generated/auth/client";
import { Prisma } from "@generated/auth/client";
import { getRequestContext } from "./request-context";

export const AUTH_EVENT_ACTIONS = {
  SIGNUP: "AUTH.SIGNUP",
  LOGIN: "AUTH.LOGIN",
  LOGIN_FAILED: "AUTH.LOGIN_FAILED",
  LOGOUT: "AUTH.LOGOUT",
  PASSWORD_RESET_REQUEST: "AUTH.PASSWORD_RESET_REQUEST",
  EMAIL_VERIFY_SEND: "AUTH.EMAIL_VERIFY_SEND",
} as const;

export interface RecordAuthEventParams {
  userId: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | undefined;
}

const log = createLogger({ name: "auth-event" });

/**
 * 把 auth 领域事件写入 auth.authevent 审计表。
 * 任何内部错误都只记录并吞掉，绝不破坏触发它的 auth 流程。
 */
export async function recordAuthEvent(
  prisma: PrismaClient,
  params: RecordAuthEventParams,
): Promise<void> {
  const context = getRequestContext();
  const ip = params.ip !== undefined ? params.ip : (context?.ip ?? null);
  const userAgent =
    params.userAgent !== undefined
      ? params.userAgent
      : (context?.userAgent ?? null);

  try {
    await prisma.authEvent.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
        ip,
        userAgent,
        metadata: params.metadata
          ? (params.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  } catch (error) {
    log.error("failed to record auth event", {
      error: errorMessage(error),
      action: params.action,
    });
  }
}
