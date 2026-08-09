// @public
"use server";

import { headers } from "next/headers";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { LogActivityParams } from "./activity-service-dto";
import { repoCreateActivity } from "./activity-repository";

const log = createLogger("activity-service");

/**
 * 从常见代理 header 中解析客户端 IP。从 `x-forwarded-for` 取最左侧那个看起来公开的
 * 地址，回退到 `x-real-ip`。
 */
function resolveIp(forwardedFor: string | null, realIp: string | null): string | null {
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  return realIp ?? null;
}

/**
 * 把一条用户操作记录到活动日志。
 *
 * 从当前请求 header 中捕获请求上下文（IP、user-agent）。永远成功 resolve：任何内部
 * 错误都会被记录并吞掉，使审计日志永远不会破坏它所观察的操作。
 */
// @public
export async function logActivity(params: LogActivityParams): Promise<void> {
  let headerIp: string | null = null;
  let headerUserAgent: string | null = null;
  try {
    const h = await headers();
    headerIp = resolveIp(h.get("x-forwarded-for"), h.get("x-real-ip"));
    headerUserAgent = h.get("user-agent");
  } catch {
    log.debug("No request context available for activity logging");
  }

  const ip = params.ip !== undefined ? params.ip : headerIp;
  const userAgent = params.userAgent !== undefined ? params.userAgent : headerUserAgent;

  try {
    await repoCreateActivity({
      userId: params.userId,
      action: params.action,
      entityType: params.entityType ?? null,
      entityId: params.entityId != null ? String(params.entityId) : null,
      ip,
      userAgent,
      metadata: params.metadata,
    });
  } catch (e) {
    log.error("Failed to log activity", {
      error: errorMessage(e),
      action: params.action,
    });
  }
}
