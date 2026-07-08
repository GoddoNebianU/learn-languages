/**
 * Auth guard helpers for server actions.
 *
 * Eliminates 15+ instances of:
 *   const userId = await getCurrentUserId();
 *   if (!userId) return { success: false, message: "Unauthorized" };
 *
 * And 6+ instances of:
 *   const isAuth = await verifyAdminSession();
 *   if (!isAuth) return { success: false as const, message: "Unauthorized" };
 */

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { verifyAdminSession } from "@/lib/auth/admin-auth";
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
export async function requireUserId(): Promise<
  string | typeof UNAUTHORIZED_RESULT
> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}

/**
 * Returns true if the admin session is valid, or the UNAUTHORIZED_RESULT
 * object if not.
 *
 * Usage:
 *   const auth = await requireAdmin();
 *   if (auth !== true) return auth;
 */
export async function requireAdmin(): Promise<
  true | typeof UNAUTHORIZED_RESULT
> {
  const isAuth = await verifyAdminSession();
  if (!isAuth) return UNAUTHORIZED_RESULT;
  return true;
}
