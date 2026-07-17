import { IP_LIMITER } from "@/config/app";

/**
 * In-memory IP rate limiter.
 *
 * DESIGN NOTE: This is a memory-only implementation. All rate-limit state
 * is lost on server restart. For production multi-instance deployments,
 * consider migrating to Redis or another shared store.
 *
 * The current design is adequate for single-instance deployments and low
 * to moderate traffic. The in-process Map has O(1) lookup and zero external
 * dependencies, which is a valid tradeoff at this scale.
 */
const attempts = new Map<string, { count: number; resetAt: number }>();

function sweep() {
  const now = Date.now();
  for (const [k, v] of attempts) {
    if (now > v.resetAt) attempts.delete(k);
  }
}

export function checkIpLimit(key: string, max: number, windowMs: number): boolean {
  if (attempts.size > IP_LIMITER.SWEEP_THRESHOLD) sweep();
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count++;
  return true;
}

export function recordFailedIp(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && now <= entry.resetAt) {
    entry.count++;
  } else {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
  }
}

export function clearIp(key: string): void {
  attempts.delete(key);
}

export function getRequestIp(): Promise<string | null> {
  return import("next/headers")
    .then(async ({ headers }) => {
      try {
        const h = await headers();
        return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
      } catch {
        return null;
      }
    })
    .catch(() => null);
}
