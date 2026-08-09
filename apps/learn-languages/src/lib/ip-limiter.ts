import { IP_LIMITER } from "@/config/app";

/**
 * 内存型 IP 限流器。
 *
 * 设计说明：这是纯内存实现，所有限流状态在服务重启时丢失。对于生产多实例部署，
 * 请考虑迁移到 Redis 或其他共享存储。
 *
 * 当前设计对单实例部署、中低流量足够。进程内 Map 查找为 O(1) 且无外部依赖，在此
 * 规模下是合理的权衡。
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
