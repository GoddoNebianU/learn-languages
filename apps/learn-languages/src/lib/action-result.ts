/**
 * Shared action result type and constants.
 *
 * Replaces the 43+ inline `{ success: boolean; message: string; data?: T }`
 * type definitions scattered across action DTO files.
 */

import { ExpectedError, errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("action-error-handling");

/** Generic server action result shape. */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  data?: T;
};

/** Canonical "Unauthorized" message — checked by isUnauthorizedMessage(). */
export const UNAUTHORIZED_MESSAGE = "Unauthorized" as const;

/** Canonical "Unknown error occurred" fallback. */
export const UNKNOWN_ERROR_MESSAGE = "Unknown error occurred" as const;

/** Pre-built unauthorized result for quick return from server actions. */
export const UNAUTHORIZED_RESULT = {
  success: false as const,
  message: UNAUTHORIZED_MESSAGE,
} as const;

/** Pre-built unknown-error result for catch blocks. */
export const UNKNOWN_ERROR_RESULT = {
  success: false as const,
  message: UNKNOWN_ERROR_MESSAGE,
} as const;

/**
 * Build a forbidden-result for ownership rejections. Centralizes the message
 * format so call sites don't hand-roll `{ success: false, message: "You do
 * not have permission to ..." }`. Pass the action suffix, e.g.
 * `forbiddenResult("update this card")`.
 *
 * Returns a narrow `{ success: false; message: string }` (not the wider
 * `ActionResult`) so caller-side union narrowing on `success: true` branches
 * keeps working — e.g. actions that also return `{ success: true; cardId }`
 * stay accessible after the `if (!isOwner) return forbiddenResult(...)` guard.
 */
export function forbiddenResult(action: string): { success: false; message: string } {
  return { success: false, message: `You do not have permission to ${action}` };
}

/**
 * Wraps an action body in standard error handling: any ExpectedError
 * (ValidateError / LookUpError / AIGatewayError / auth) surfaces its message,
 * all other errors are logged and return a failure result with the fallback
 * message so internal details don't leak.
 *
 *   export async function actionCreateCard(input: unknown) {
 *     const userId = await getCurrentUserId();
 *     if (!userId) return UNAUTHORIZED_RESULT;
 *     return withActionErrorHandling(async () => {
 *       const validated = validateActionInputCreateCard(input);
 *       // ... business logic ...
 *       return { success: true, message: "Card created", data: card };
 *     }, "Failed to create card");
 */
export async function withActionErrorHandling<T>(
  fn: () => Promise<T>,
  logLabel: string,
  fallbackMessage: string = UNKNOWN_ERROR_MESSAGE
): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ExpectedError) {
      return { success: false, message: e.message } as T;
    }
    log.error(logLabel, { error: errorMessage(e) });
    return { success: false as const, message: fallbackMessage } as T;
  }
}
