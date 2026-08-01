/**
 * Auth guard helpers for server actions.
 *
 * Eliminates 15+ instances of:
 *   const userId = await getCurrentUserId();
 *   if (!userId) return { success: false, message: "Unauthorized" };
 */

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";

/**
 * Returns the userId string, or the UNAUTHORIZED_RESULT object
 * if the user is not logged in.
 *
 * Usage:
 *   const auth = await requireUserId();
 *   if (typeof auth !== "string") return auth;
 *   const userId = auth;
 */
export async function requireUserId(): Promise<string | typeof UNAUTHORIZED_RESULT> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}
