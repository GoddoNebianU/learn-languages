/**
 * Shared auth-error detection utilities.
 *
 * Server actions that use `callAI` or check `getCurrentUserId` return
 * `{ success: false, message: "Unauthorized" }` when unauthenticated.
 * This module provides the canonical way to detect that on the client.
 */

export const AUTH_ERROR_CODE = "UNAUTHORIZED" as const;

/**
 * Check if a server action result message indicates an auth failure.
 * Works across the server/client boundary (no instanceof needed).
 */
export function isUnauthorizedMessage(message: string | undefined | null): boolean {
  if (!message) return false;
  return message === "Unauthorized" || message.startsWith("Unauthorized");
}

/**
 * Check if an Error object represents an auth failure.
 * Handles both AIGatewayError (from the gateway) and generic "Unauthorized" errors.
 */
export function isAuthError(error: unknown): boolean {
  if (error instanceof Error) {
    if (isUnauthorizedMessage(error.message)) return true;
    if ((error as { code?: string }).code === AUTH_ERROR_CODE) return true;
  }
  return false;
}

/**
 * Check if a server action result (the { success, message } pattern)
 * indicates an auth failure.
 */
export function isUnauthorizedResult(
  result: { success: boolean; message?: string },
): boolean {
  return !result.success && isUnauthorizedMessage(result.message);
}
