/**
 * 内存型 IP 限流器（单实例）。
 *
 * 设计说明：纯内存实现，所有限流状态在服务重启时丢失。单实例部署、中低流量
 * 下是合理的权衡（进程内 Map O(1) 且无外部依赖）；多副本部署需要 Redis 等
 * 共享存储 —— 攻击者命中多个副本即可绕过 per-IP 上限。
 *
 * 曾是 learn-everything / learn-languages / learn-together 各自复制的
 * src/lib/ip-limiter.ts（两份为死代码），此处收拢为单一真源。
 */

const DEFAULT_SWEEP_THRESHOLD = 500;

const attempts = new Map<string, { count: number; resetAt: number }>();

let sweepThreshold = DEFAULT_SWEEP_THRESHOLD;

/** 可选：调整 sweep 阈值（默认 500）。通常在 boot 时调用一次。 */
export function configureIpLimiter(options: { sweepThreshold?: number }): void {
  if (options.sweepThreshold !== undefined)
    sweepThreshold = options.sweepThreshold;
}

function sweep() {
  const now = Date.now();
  for (const [k, v] of attempts) {
    if (now > v.resetAt) attempts.delete(k);
  }
}

/** 检查并记录一次请求；未超限返回 true，超限返回 false。 */
export function checkIpLimit(
  key: string,
  max: number,
  windowMs: number,
): boolean {
  if (attempts.size > sweepThreshold) sweep();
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

/** 记录一次失败（登录取消等），计入同一窗口的计数。 */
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

/** 从 next/headers 提取客户端 IP（x-forwarded-for 首项或 x-real-ip）。 */
export async function getRequestIp(): Promise<string | null> {
  return import("next/headers")
    .then(async ({ headers }) => {
      try {
        const h = await headers();
        return (
          h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          h.get("x-real-ip") ||
          null
        );
      } catch {
        return null;
      }
    })
    .catch(() => null);
}
