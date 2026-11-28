import type { AiServices, AiUsage } from "@/modules/ai/services";
import { AIGatewayError } from "@/modules/ai/contracts";
import { AppError, errorMessage, type ErrorCode } from "@/lib/errors";
import { getCurrentUserId } from "@/modules/languages/context";
import { createLogger } from "@/modules/languages/logging";

const log = createLogger("language-ai");

let services: AiServices | null = null;

/** router 创建时注入进程内 AI 服务（translate/dictionary/ipa/language/tts/explain/usage）。 */
export function configureLanguagesAi(next: AiServices): void {
  services = next;
}

export function getLanguagesAi(): AiServices {
  if (!services) {
    throw new AppError("SERVICE_UNAVAILABLE", "AI services are not configured");
  }
  return services;
}

/** AI 操作需要已登录用户；与旧 `callAI` 的认证门控一致。 */
export async function requireAiUserId(): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) {
    throw new AppError("UNAUTHORIZED", "Unauthorized");
  }
  return userId;
}

const AI_ERROR_CODE: Record<string, ErrorCode> = {
  UNAUTHORIZED: "UNAUTHORIZED",
  RATE_LIMITED: "RATE_LIMITED",
  BAD_REQUEST: "BAD_REQUEST",
  UPSTREAM_ERROR: "UPSTREAM_ERROR",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
};

/** 把 AI 网关错误映射成受控的 AppError，保持 ActionResult 的 `code` 透传。 */
export function rethrowAsAppError(error: unknown): never {
  if (error instanceof AIGatewayError) {
    throw new AppError(
      AI_ERROR_CODE[error.code] ?? "UPSTREAM_ERROR",
      error.message,
    );
  }
  log.error("AI call failed", { error: errorMessage(error) });
  throw new AppError("UPSTREAM_ERROR", "AI request failed");
}

/** 用户级 AI 用量（profile 统计与 usage 页面共用）。 */
export async function getAiUserStats(userId: string): Promise<AiUsage> {
  return getLanguagesAi().getUsage(userId);
}
