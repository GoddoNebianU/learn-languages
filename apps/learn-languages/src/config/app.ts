/**
 * Centralized application configuration constants.
 *
 * All "magic numbers" and tunable parameters that were previously
 * scattered across individual modules now live here.
 * Environment-dependent values are still in src/lib/env.ts.
 */

// ─── Auth: IP Rate Limiting ─────────────────────────────
export const AUTH = {
  /** Max signups per IP address within SIGNUP_WINDOW_MS */
  SIGNUP_MAX_PER_IP: 3,
  /** Signup rate-limit window in milliseconds (24 hours) */
  SIGNUP_WINDOW_MS: 24 * 60 * 60 * 1000,
  /** Max failed login attempts per IP within LOGIN_WINDOW_MS */
  LOGIN_MAX_FAILS: 5,
  /** Login rate-limit window in milliseconds (15 minutes) */
  LOGIN_WINDOW_MS: 15 * 60 * 1000,
} as const;

// ─── Admin Session ──────────────────────────────────────
export const ADMIN = {
  /** Cookie name for admin session token */
  COOKIE_NAME: "admin_session",
  /** JWT signing algorithm */
  JWT_ALGORITHM: "HS256" as const,
  /** Session expiry duration string (jose format) */
  SESSION_TTL: "8h",
  /** JWT issuer claim */
  JWT_ISSUER: "learn-languages-admin",
  /** JWT audience claim */
  JWT_AUDIENCE: "admin-panel",
  /** Cookie max-age in seconds (must match SESSION_TTL) */
  COOKIE_MAX_AGE_S: 8 * 60 * 60,
} as const;

// ─── IP Limiter ─────────────────────────────────────────
export const IP_LIMITER = {
  /** Trigger sweep (cleanup expired entries) when map exceeds this size */
  SWEEP_THRESHOLD: 500,
} as const;

// ─── Capability Cache ───────────────────────────────────
export const CAPABILITY = {
  /** In-memory cache TTL for system_config (milliseconds) */
  CACHE_TTL_MS: 60_000,
} as const;

// ─── AI Result Cache ────────────────────────────────────
export const AI_CACHE = {
  /**
   * TTL for cached AI results (translate / dictionary / ipa / language /
   * tts / reading). Entries older than this are treated as a miss on read
   * and periodically purged by scripts/cleanup-ai-cache.ts.
   */
  TTL_MS: 90 * 24 * 60 * 60 * 1000, // 90 days
} as const;
