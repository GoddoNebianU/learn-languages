/**
 * server action 的认证守卫辅助函数。
 *
 * 消除 15+ 处这样的重复：
 *   const userId = await getCurrentUserId();
 *   if (!userId) return { success: false, message: "Unauthorized" };
 */

import { getCurrentUserId } from "@/modules/shared/action-utils";
import { UNAUTHORIZED_RESULT } from "@/lib/action-result";

/**
 * 返回 userId 字符串，若用户未登录则返回 UNAUTHORIZED_RESULT 对象。
 *
 * 用法：
 *   const auth = await requireUserId();
 *   if (typeof auth !== "string") return auth;
 *   const userId = auth;
 */
export async function requireUserId(): Promise<string | typeof UNAUTHORIZED_RESULT> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}
