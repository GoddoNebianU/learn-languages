import { getRateLimitConfig } from "@/lib/capability";
import { repoCountAiActionsSince } from "@/modules/rate-limit/rate-limit-repository";

/**
 * 计入 daily 限流的 AI 操作。必须与 gateway.ts 的 ACTIVITY_MAP + explain 路由
 * 实际记录的 action 字符串一致——漏一个就是计费漏洞（explain.text 曾长期只记
 * 审计不计数）。
 */
export const AI_ACTIONS = [
  "translator.translate",
  "dictionary.lookup",
  "tts.synthesize",
  "translator.gen_ipa",
  "translator.gen_language",
  "explain.text",
] as const;

export async function checkRateLimit(
  userId: string,
): Promise<{ allowed: boolean; used: number; limit: number }> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { dailyLimit } = getRateLimitConfig();

  const used = await repoCountAiActionsSince(userId, startOfDay, [
    ...AI_ACTIONS,
  ]);

  return { allowed: used < dailyLimit, used, limit: dailyLimit };
}

export function rateLimitMessage(used: number, limit: number): string {
  return `Daily AI limit reached (${used}/${limit}). Cached results still available. Resets at midnight.`;
}
