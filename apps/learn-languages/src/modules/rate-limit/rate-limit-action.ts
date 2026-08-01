"use server";

import { UNAUTHORIZED_RESULT } from "@/lib/action-result";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { checkRateLimit } from "@/modules/rate-limit/rate-limit-service";

export async function actionGetUsage(): Promise<{
  success: boolean;
  message: string;
  data?: { used: number; limit: number; remaining: number };
}> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;

  const rl = await checkRateLimit(userId);
  return {
    success: true,
    message: "OK",
    data: { used: rl.used, limit: rl.limit, remaining: Math.max(0, rl.limit - rl.used) },
  };
}
