import { headers } from "next/headers";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import { prisma } from "@/lib/db";
import { Prisma } from "../../../generated/prisma/client";
import type { RecordAuthEventParams } from "./auth-event-service-dto";

const log = createLogger("auth-event-service");

/**
 * 从常见代理 header 解析客户端 IP。返回 `x-forwarded-for` 中
 * 最左侧的地址，兜底回退到 `x-real-ip`。
 */
function resolveIp(forwardedFor: string | null, realIp: string | null): string | null {
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  return realIp ?? null;
}

/**
 * 把一个 auth 领域事件写入 auth.authevent 审计表。
 *
 * 从当前请求的 header 中捕获请求上下文（IP、user-agent）。
 * 永远成功 resolve：任何内部错误都会被记录并吞掉，使审计日志
 * 绝不会破坏它所观测的 auth 流程（从 better-auth databaseHooks
 * 及 forgot-password server action 内部调用）。
 */
export async function recordAuthEvent(params: RecordAuthEventParams): Promise<void> {
  let headerIp: string | null = null;
  let headerUserAgent: string | null = null;
  try {
    const h = await headers();
    headerIp = resolveIp(h.get("x-forwarded-for"), h.get("x-real-ip"));
    headerUserAgent = h.get("user-agent");
  } catch {
    log.debug("No request context available for auth-event logging");
  }

  const ip = params.ip !== undefined ? params.ip : headerIp;
  const userAgent = params.userAgent !== undefined ? params.userAgent : headerUserAgent;

  try {
    await prisma.authEvent.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
        ip,
        userAgent,
        metadata: params.metadata ? (params.metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  } catch (e) {
    log.error("Failed to record auth event", {
      error: errorMessage(e),
      action: params.action,
    });
  }
}
