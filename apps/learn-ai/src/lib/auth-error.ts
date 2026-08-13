/**
 * 共享的认证错误检测工具。
 *
 * 使用 `callAI` 或检查 `getCurrentUserId` 的 server action 在未认证时返回
 * `{ success: false, message: "Unauthorized" }`。本模块提供在客户端检测这种情况的
 * 规范方法。
 */

export const AUTH_ERROR_CODE = "UNAUTHORIZED" as const;

/**
 * 检查某 server action 结果消息是否表示认证失败。跨服务端 / 客户端边界可用
 * （无需 instanceof）。
 */
export function isUnauthorizedMessage(
  message: string | undefined | null,
): boolean {
  if (!message) return false;
  return message === "Unauthorized" || message.startsWith("Unauthorized");
}

/**
 * 检查一个 Error 对象是否表示认证失败。同时处理 AIGatewayError（来自网关）和
 * 通用的 "Unauthorized" 错误。
 */
export function isAuthError(error: unknown): boolean {
  if (error instanceof Error) {
    if (isUnauthorizedMessage(error.message)) return true;
    if ((error as { code?: string }).code === AUTH_ERROR_CODE) return true;
  }
  return false;
}

/**
 * 检查某 server action 结果（{ success, message } 模式）是否表示认证失败。
 */
export function isUnauthorizedResult(result: {
  success: boolean;
  message?: string;
}): boolean {
  return !result.success && isUnauthorizedMessage(result.message);
}
