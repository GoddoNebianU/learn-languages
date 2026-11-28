/**
 * Single mapping from better-auth client errors to keys in the `auth`
 * namespace. `null` means "unrecognised" — callers supply their own fallback.
 *
 * Two error shapes reach us:
 * - Route-level errors carry a stable `code` (e.g. INVALID_USERNAME_OR_PASSWORD)
 *   and are mapped by code. Unmapped codes never fall back to guessing by
 *   status: the same status means different things for different codes (403
 *   can be an unverified email or INVALID_ORIGIN).
 * - Codless errors come from the server's custom hooks (unverified email, IP
 *   rate limit) and from better-auth's built-in rate limiter; those are mapped
 *   by (flow, status).
 */

export type AuthErrorFlow =
  "signIn" | "signUp" | "resetPassword" | "verificationEmail";

/**
 * Literal key union keeps the mapping statically traceable. Widening this to
 * `string` would hide typos from the compiler.
 */
export type AuthErrorMessageKey =
  | "errors.tooManyAttempts"
  | "errors.invalidCredentials"
  | "errors.usernameInvalidOrTaken"
  | "errors.emailAlreadyRegistered"
  | "emailNotVerified"
  | "invalidToken";

const CODE_KEYS: Record<string, AuthErrorMessageKey> = {
  INVALID_USERNAME_OR_PASSWORD: "errors.invalidCredentials",
  INVALID_EMAIL_OR_PASSWORD: "errors.invalidCredentials",
  USER_ALREADY_EXISTS: "errors.emailAlreadyRegistered",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "errors.emailAlreadyRegistered",
  USERNAME_IS_ALREADY_TAKEN: "errors.usernameInvalidOrTaken",
  INVALID_USERNAME: "errors.usernameInvalidOrTaken",
  INVALID_TOKEN: "invalidToken",
  TOKEN_EXPIRED: "invalidToken",
};

const FLOW_STATUS_KEYS: Record<
  AuthErrorFlow,
  Partial<Record<number, AuthErrorMessageKey>>
> = {
  signIn: {
    429: "errors.tooManyAttempts",
    403: "emailNotVerified",
    401: "errors.invalidCredentials",
  },
  signUp: {
    429: "errors.tooManyAttempts",
  },
  resetPassword: {
    429: "errors.tooManyAttempts",
  },
  verificationEmail: {
    429: "errors.tooManyAttempts",
  },
};

type AuthClientErrorShape = { status?: unknown; code?: unknown };

function errorFields(error: unknown): AuthClientErrorShape {
  if (typeof error !== "object" || error === null) return {};
  const fields: AuthClientErrorShape = {};
  if ("status" in error) fields.status = error.status;
  if ("code" in error) fields.code = error.code;
  return fields;
}

export function resolveAuthErrorMessageKey(
  error: unknown,
  flow: AuthErrorFlow,
): AuthErrorMessageKey | null {
  const { code, status } = errorFields(error);
  if (typeof code === "string" && code !== "") {
    return CODE_KEYS[code] ?? null;
  }
  if (typeof status !== "number") return null;
  return FLOW_STATUS_KEYS[flow][status] ?? null;
}

/**
 * The unverified-email error is thrown by the server's sign-in hook as a 403
 * without a code. A coded 403 (e.g. INVALID_ORIGIN) is a different condition
 * and must not offer the resend-verification UI.
 */
export function isEmailNotVerifiedError(error: unknown): boolean {
  const { code, status } = errorFields(error);
  return code === undefined && status === 403;
}
