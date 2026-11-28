export const AUTH = {
  SIGNUP_MAX_PER_IP: 3,
  SIGNUP_WINDOW_MS: 24 * 60 * 60 * 1000,
  LOGIN_MAX_FAILS: 5,
  LOGIN_WINDOW_MS: 15 * 60 * 1000,
} as const;
