/**
 * Shared action result type and constants.
 *
 * Replaces the 43+ inline `{ success: boolean; message: string; data?: T }`
 * type definitions scattered across action DTO files.
 */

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
