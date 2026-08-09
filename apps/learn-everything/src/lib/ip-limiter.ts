import { IP_LIMITER } from "@/config/app";

/**
 * 认证宿主的内存型 IP 限流器。
 *
 * 单实例限流器；多副本部署需要 Redis。每个进程各自维护自己的 Map，
 * 因此攻击者命中多个副本即可绕过 per-IP 上限。在单实例上限制正常
 * 生效。真正的共享存储限流器（Redis / Upstash）属于另一个独立范畴；
 * 目前我们接受此权衡以避免引入外部依赖。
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
