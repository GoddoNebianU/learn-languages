/**
 * 集中式应用配置常量。
 *
 * 所有「魔数」与可调参数都在此。依赖环境的
 * 值位于 src/lib/env.ts。
 */

// ─── 认证：IP 限流 ─────────────────────────────
export const AUTH = {
  /** SIGNUP_WINDOW_MS 内每个 IP 的最大注册数 */
  SIGNUP_MAX_PER_IP: 3,
  /** 注册限流窗口（毫秒，24 小时） */
  SIGNUP_WINDOW_MS: 24 * 60 * 60 * 1000,
  /** LOGIN_WINDOW_MS 内每个 IP 的最大登录失败次数 */
  LOGIN_MAX_FAILS: 5,
  /** 登录限流窗口（毫秒，15 分钟） */
  LOGIN_WINDOW_MS: 15 * 60 * 1000,
} as const;

// ─── IP 限流器 ─────────────────────────────────────────
export const IP_LIMITER = {
  /** map 超过此大小时触发清扫（清理过期条目） */
  SWEEP_THRESHOLD: 500,
} as const;
