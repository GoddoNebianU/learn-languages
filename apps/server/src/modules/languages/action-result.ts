import { AppError, ExpectedError, errorMessage } from "@/lib/errors";
import { getCurrentUserId } from "@/modules/languages/context";
import { createLogger } from "@/modules/languages/logging";

const log = createLogger("action-error-handling");

/** 通用的 server action 结果形状。`code` 仅失败时出现。 */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  code?: string;
  data?: T;
};

const UNAUTHORIZED_MESSAGE = "Unauthorized" as const;
const UNKNOWN_ERROR_MESSAGE = "Unknown error occurred" as const;

export const UNAUTHORIZED_RESULT = {
  success: false as const,
  message: UNAUTHORIZED_MESSAGE,
} as const;

/**
 * 当前登录用户；匿名时返回 {@link UNAUTHORIZED_RESULT}（精确同一对象），
 * 调用方用 `if (typeof userId !== "string") return userId;` 提前返回。
 */
export async function requireActionUser(): Promise<
  string | typeof UNAUTHORIZED_RESULT
> {
  const userId = await getCurrentUserId();
  if (!userId) return UNAUTHORIZED_RESULT;
  return userId;
}

export const UNKNOWN_ERROR_RESULT = {
  success: false as const,
  message: UNKNOWN_ERROR_MESSAGE,
} as const;

export function forbiddenResult(action: string): {
  success: false;
  message: string;
} {
  return { success: false, message: `You do not have permission to ${action}` };
}

/**
 * 用标准错误处理包裹 action 函数体：ExpectedError / AppError 透出其 message 与
 * code，其余错误记录并返回兜底失败结果。
 */
export async function withActionErrorHandling<T>(
  fn: () => Promise<T>,
  logLabel: string,
  fallbackMessage: string = UNKNOWN_ERROR_MESSAGE,
): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ExpectedError || e instanceof AppError) {
      if ("code" in e && typeof e.code === "string") {
        return { success: false, message: e.message, code: e.code } as T;
      }
      return { success: false, message: e.message } as T;
    }
    log.error(logLabel, { error: errorMessage(e) });
    return { success: false as const, message: fallbackMessage } as T;
  }
}
