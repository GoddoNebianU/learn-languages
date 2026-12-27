/**
 * Unauthorized detection shared by every action caller.
 *
 * The API returns `{ success: false, message: "Unauthorized" }` for gated
 * actions (and `code: "RATE_LIMITED"` when the AI quota is exhausted).
 */
const AUTH_ERROR_CODE = "UNAUTHORIZED" as const;
const RATE_LIMIT_CODE = "RATE_LIMITED" as const;

export function isUnauthorizedMessage(message: string | undefined | null): boolean {
  if (!message) return false;
  return message.startsWith("Unauthorized");
}

export function isAuthError(error: unknown): boolean {
  if (error instanceof Error) {
    if (isUnauthorizedMessage(error.message)) return true;
    if ((error as { code?: string }).code === AUTH_ERROR_CODE) return true;
  }
  return false;
}

function isRateLimitCode(code: unknown): boolean {
  return code === RATE_LIMIT_CODE;
}

type AuthFailureKind = "login" | "rate-limited" | "generic";

export function classifyAuthFailure({
  message,
  code,
}: {
  message?: string | null;
  code?: unknown;
}): AuthFailureKind {
  if (code === AUTH_ERROR_CODE || isUnauthorizedMessage(message)) return "login";
  if (isRateLimitCode(code)) return "rate-limited";
  return "generic";
}
