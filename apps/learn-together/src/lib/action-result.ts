/**
 * Shared server-action result type, constants, and error-handling HOF.
 *
 * Mirrors learn-languages src/lib/action-result.ts so the action→service→
 * repository discipline reads identically across repos. Room/sync actions
 * (Wave 5-6) use withActionErrorHandling + forbiddenResult; earlier actions
 * used only the UNAUTHORIZED_RESULT constant.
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

/** Canonical "Unauthorized" message — checked by client isUnauthorizedMessage(). */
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
 * `forbiddenResult("dissolve this room")`.
 *
 * Returns a narrow `{ success: false; message: string }` (not the wider
 * `ActionResult`) so caller-side union narrowing on `success: true` branches
 * keeps working.
 */
export function forbiddenResult(action: string): { success: false; message: string } {
  return { success: false, message: `You do not have permission to ${action}` };
}

/**
 * Wraps an action body in standard error handling: any ExpectedError
 * (ValidateError / LookUpError / domain guards) surfaces its message, all
 * other errors are logged and return a failure result with the fallback
 * message so internal details don't leak.
 *
 *   export async function createRoom(input: unknown) {
 *     const auth = await requireUserId();
 *     if (typeof auth !== "string") return auth;
 *     return withActionErrorHandling(async () => {
 *       const validated = validateActionInputCreateRoom(input);
 *       // ... business logic ...
 *       return { success: true, message: "Room created", data: roomId };
 *     }, "Failed to create room");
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
