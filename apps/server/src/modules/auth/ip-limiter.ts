/**
 * 内存型 IP 限流器（单实例）。
 *
 * 设计说明：纯内存实现，所有限流状态在服务重启时丢失。单实例部署、中低流量
 * 下是合理的权衡（进程内 Map O(1) 且无外部依赖）；多副本部署需要 Redis 等
 * 共享存储 —— 攻击者命中多个副本即可绕过 per-IP 上限。
 */

const DEFAULT_SWEEP_THRESHOLD = 500;

const attempts = new Map<string, { count: number; resetAt: number }>();

let sweepThreshold = DEFAULT_SWEEP_THRESHOLD;

export function configureIpLimiter(options: { sweepThreshold?: number }): void {
  if (options.sweepThreshold !== undefined)
    sweepThreshold = options.sweepThreshold;
}

function sweep(): void {
  const now = Date.now();
  for (const [key, value] of attempts) {
    if (now > value.resetAt) attempts.delete(key);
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

export { getRequestIp } from "./request-context";
