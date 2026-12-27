export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmCallOptions {
  model?: string;
  jsonMode?: boolean;
  thinking?: boolean;
  reasoningEffort?: "high" | "max";
  temperature?: number;
}

/** LLM 聊天补全端口。实现负责并发节流、重试与成本追踪。 */
export interface LlmPort {
  call(
    messages: ChatMessage[],
    options?: LlmCallOptions,
  ): Promise<{ content: string }>;
}

export interface ImageGenOptions {
  size?: string;
  seed?: number;
}

/** 文生图端口。 */
export interface ImagePort {
  generate(prompt: string, options?: ImageGenOptions): Promise<{ b64: string }>;
}

/** 结构化运行日志端口(JSONL)。 */
export interface RunLogger {
  log(step: string, data?: Record<string, unknown>): void;
}
