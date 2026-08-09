/**
 * 共享的 server action 结果类型、常量与错误处理 HOF。
 *
 * 镜像 learn-languages src/lib/action-result.ts，使 action→service→repository
 * 纪律在两个仓库读起来完全一致。Room/sync action（Wave 5-6）用
 * withActionErrorHandling + forbiddenResult；更早的 action 只用了
 * UNAUTHORIZED_RESULT 常量。
 */
import { ExpectedError, errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";

const log = createLogger("action-error-handling");

/** 通用 server action 结果形状。 */
export type ActionResult<T = undefined> = {
  success: boolean;
  message: string;
  data?: T;
};

/** 规范的 "Unauthorized" 消息 —— 由客户端 isUnauthorizedMessage() 检查。 */
export const UNAUTHORIZED_MESSAGE = "Unauthorized" as const;

/** 规范的 "Unknown error occurred" 兜底。 */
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
 * 为所有权拒绝构造 forbidden-result。集中消息格式，使调用点不必手写
 * `{ success: false, message: "You do not have permission to ..." }`。
 * 传入 action 后缀，例如 `forbiddenResult("dissolve this room")`。
 *
 * 返回窄化的 `{ success: false; message: string }`（不是更宽的
 * `ActionResult`），使调用侧对 `success: true` 分支的联合类型收窄继续生效。
 */
export function forbiddenResult(action: string): { success: false; message: string } {
  return { success: false, message: `You do not have permission to ${action}` };
}

/**
 * 用标准错误处理包装一个 action body：任何 ExpectedError
 * （ValidateError / LookUpError / 领域守卫）透出其消息，所有其他错误被记录
 * 并返回一个带兜底消息的失败结果，使内部细节不泄漏。
 *
 *   export async function createRoom(input: unknown) {
 *     const auth = await requireUserId();
 *     if (typeof auth !== "string") return auth;
 *     return withActionErrorHandling(async () => {
 *       const validated = validateActionInputCreateRoom(input);
 *       // ... 业务逻辑 ...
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
