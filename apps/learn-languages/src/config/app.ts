/**
 * 集中化的应用配置常量。
 *
 * 之前散落在各个模块里的所有「魔法数字」和可调参数现在都集中在这里。
 * 依赖运行时 / 环境的值在 src/lib/env.ts 中（经 zod 的 process.env）。
 */

// ─── 认证：IP 限流 ─────────────────────────────
export const AUTH = {
  /** 在 SIGNUP_WINDOW_MS 内每个 IP 的最大注册次数 */
  SIGNUP_MAX_PER_IP: 3,
  /** 注册限流窗口（毫秒，24 小时） */
  SIGNUP_WINDOW_MS: 24 * 60 * 60 * 1000,
  /** 在 LOGIN_WINDOW_MS 内每个 IP 的最大登录失败次数 */
  LOGIN_MAX_FAILS: 5,
  /** 登录限流窗口（毫秒，15 分钟） */
  LOGIN_WINDOW_MS: 15 * 60 * 1000,
} as const;

// ─── IP 限流器 ─────────────────────────────────────────
export const IP_LIMITER = {
  /** map 超过此规模时触发清理（清除过期条目） */
  SWEEP_THRESHOLD: 500,
} as const;

// ─── 能力缓存 ───────────────────────────────────
export const CAPABILITY = {
  /** system_config 的内存缓存 TTL（毫秒） */
  CACHE_TTL_MS: 60_000,
} as const;

// ─── AI 结果缓存 ────────────────────────────────────
export const AI_CACHE = {
  /**
   * AI 结果的缓存 TTL（translate / dictionary / ipa / language / tts /
   * reading）。读取时超过此时长的条目视为 miss，并由
   * scripts/cleanup-ai-cache.ts 定期清理。
   */
  TTL_MS: 90 * 24 * 60 * 60 * 1000, // 90 天
} as const;
