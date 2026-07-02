import { prisma } from "@/lib/db";

const DAILY_LIMIT = 30;

const AI_ACTIONS = [
  "translator.translate",
  "dictionary.lookup",
  "tts.synthesize",
  "translator.gen_ipa",
  "translator.gen_language",
] as const;

export async function checkRateLimit(userId: string): Promise<{ allowed: boolean; used: number; limit: number }> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const used = await prisma.activityLog.count({
    where: {
      userId,
      createdAt: { gte: startOfDay },
      action: { in: [...AI_ACTIONS] },
    },
  });

  return { allowed: used < DAILY_LIMIT, used, limit: DAILY_LIMIT };
}

export function rateLimitMessage(used: number, limit: number): string {
  return `Daily AI limit reached (${used}/${limit}). Cached results still available. Resets at midnight.`;
}
