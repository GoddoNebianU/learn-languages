import { ExpectedError } from "./errors";

export type AiOperation =
  "translate" | "dictionary" | "ipa" | "language" | "tts" | "explain";

/**
 * AIGatewayError 的机器可读错误码——learn-languages ↔ learn-ai 之间跨 HTTP 传递的
 * 失败类别契约。`message` 是人类可读且可变的；`code` 是两端路由决策的唯一依据
 * （HTTP status 映射、客户端 toast 分支），新增值需两端同步。
 *
 * - `UNAUTHORIZED`：调用方无 session（learn-languages 本地判定，不发请求）
 * - `RATE_LIMITED`：daily AI 用量达上限
 * - `BAD_REQUEST`：请求体未通过校验
 * - `UPSTREAM_ERROR`：LLM/TTS 上游失败，或 AI 输出未通过 schema 校验
 * - `SERVICE_UNAVAILABLE`：AI 服务不可达 / 网络故障
 */
export type AIGatewayErrorCode =
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "BAD_REQUEST"
  | "UPSTREAM_ERROR"
  | "SERVICE_UNAVAILABLE";

/** AI 网关错误：`message` 人类可读，`code` 机器可路由（见 AIGatewayErrorCode 契约）。 */
export class AIGatewayError extends ExpectedError {
  readonly code: AIGatewayErrorCode;

  constructor(message: string, code: AIGatewayErrorCode) {
    super(message);
    this.name = "AIGatewayError";
    this.code = code;
  }
}
