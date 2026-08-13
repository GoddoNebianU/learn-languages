"use server";

import { UNAUTHORIZED_RESULT } from "@/lib/action-result";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { serverEnv } from "@/lib/env";

/**
 * daily AI 用量（learn-ai 服务数据源；settings/usage 页面）。
 */
export async function actionGetUsage(): Promise<{
  success: boolean;
  message: string;
  data?: { used: number; limit: number; remaining: number };
}> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  const res = await fetch(
    `${serverEnv.AI_SERVICE_URL}/api/ai/usage?userId=${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${serverEnv.AI_SERVICE_SECRET}` } }
  );
  if (!res.ok) {
    return {
      success: false,
      message: "Usage unavailable",
      data: { used: 0, limit: 0, remaining: 0 },
    };
  }
  const data = await res.json().catch(() => null);
  const used = data?.used ?? 0;
  const limit = data?.limit ?? 0;
  return {
    success: true,
    message: "OK",
    data: { used, limit, remaining: Math.max(0, limit - used) },
  };
}
