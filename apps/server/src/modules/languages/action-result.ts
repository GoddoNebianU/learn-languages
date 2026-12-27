import { AppError } from "@/lib/errors";
import { getCurrentUserId } from "@/modules/languages/context";
/** 通用的 server action 结果形状。`code` 仅失败时出现。 */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  code?: string;
  data?: T;
};

export function requireActionUser() {
  const id = getCurrentUserId();
  if (!id) throw new AppError("UNAUTHORIZED", "Unauthorized");
  return id;
}

export function forbiddenResult(action: string): {
  success: false;
  message: string;
} {
  return { success: false, message: `You do not have permission to ${action}` };
}
