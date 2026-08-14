/**
 * 共享的 action 结果类型与常量。
 *
 * 替代了散落在各 action DTO 文件里的 43+ 处内联 `{ success: boolean; message:
 * string; data?: T }` 类型定义。
 */

import { ExpectedError, errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("action-error-handling");

/** 通用的 server action 结果形状。`code` 仅失败时出现（RSC 可序列化的字符串）。 */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  code?: string;
  data?: T;
};

/** 规范的 "Unauthorized" 消息——由 isUnauthorizedMessage() 检查。 */
export const UNAUTHORIZED_MESSAGE = "Unauthorized" as const;

/** 规范的 "Unknown error occurred" 兜底消息。 */
export const UNKNOWN_ERROR_MESSAGE = "Unknown error occurred" as const;

/** 预构建的未授权结果，供 server action 快速返回。 */
export const UNAUTHORIZED_RESULT = {
  success: false as const,
  message: UNAUTHORIZED_MESSAGE,
} as const;

/** 预构建的未知错误结果，供 catch 块使用。 */
export const UNKNOWN_ERROR_RESULT = {
  success: false as const,
  message: UNKNOWN_ERROR_MESSAGE,
} as const;

/**
 * 为所有权拒绝场景构建 forbidden-result。集中化消息格式，使调用方不必手写
 * `{ success: false, message: "You do not have permission to ..." }`。传入 action
 * 后缀即可，例如 `forbiddenResult("update this card")`。
 *
 * 返回窄类型 `{ success: false; message: string }`（而非更宽的 `ActionResult`），
 * 这样调用方在 `success: true` 分支上的联合类型收窄仍能生效——例如同样返回
 * `{ success: true; cardId }` 的 action 在 `if (!isOwner) return forbiddenResult(...)`
 * 守卫之后依然可访问。
 */
export function forbiddenResult(action: string): { success: false; message: string } {
  return { success: false, message: `You do not have permission to ${action}` };
}

/**
 * 用标准错误处理包裹 action 函数体：任何 ExpectedError（ValidateError /
 * LookUpError / AIGatewayError / auth）会透出其 message，其余错误都会被记录并
 * 返回带兜底消息的失败结果，避免内部细节泄露。
 *
 *   export async function actionCreateCard(input: unknown) {
 *     const userId = await getCurrentUserId();
 *     if (!userId) return UNAUTHORIZED_RESULT;
 *     return withActionErrorHandling(async () => {
 *       const validated = validateActionInputCreateCard(input);
 *       // ... 业务逻辑 ...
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
      // AIGatewayError 等带机器可读 code 的预期错误：code 随结果透传（仅字符串，
      // RSC 可序列化），客户端据此分支（如限流 → 本地化 toast）而非匹配消息文案。
      if ("code" in e && typeof e.code === "string") {
        return { success: false, message: e.message, code: e.code } as T;
      }
      return { success: false, message: e.message } as T;
    }
    log.error(logLabel, { error: errorMessage(e) });
    return { success: false as const, message: fallbackMessage } as T;
  }
}
