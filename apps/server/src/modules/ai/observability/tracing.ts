import type { Logger } from "@/lib/logger";
import type { AiOperation } from "../contracts";

/** 一次 LLM / TTS 调用的结构化摘要。 */
export interface AIGenerationInput {
  provider: string;
  model: string;
  baseURL: string;
  input: unknown;
  output: unknown;
  latencySec: number;
  httpStatus?: number;
  inputTokens?: number;
  outputTokens?: number;
  stopReason?: string;
  completionId?: string;
  modelParameters?: Record<string, unknown>;
  timeToFirstTokenSec?: number;
  streamed?: boolean;
  error?: unknown;
}

export interface AiTracing {
  startTrace(operation: AiOperation | string, userId: string): string;
  runInTrace<T>(
    traceId: string,
    operation: AiOperation | string,
    userId: string,
    fn: () => Promise<T>,
  ): Promise<T>;
  captureGeneration(input: AIGenerationInput): Promise<void>;
}

/**
 * 轻量 AI 观测：只写结构化 debug 日志，不依赖任何第三方分析服务。
 * 需要接入外部观测时，替换本文件的实现即可，调用方无需改动。
 */
export function createAiTracing(options: { logger: Logger }): AiTracing {
  return {
    startTrace: () => crypto.randomUUID(),
    runInTrace: (_traceId, _operation, _userId, fn) => fn(),
    async captureGeneration(input) {
      options.logger.debug("ai generation completed", {
        provider: input.provider,
        model: input.model,
        latencySec: input.latencySec,
        streamed: input.streamed ?? false,
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
        ...(input.error
          ? {
              error:
                input.error instanceof Error
                  ? input.error.message
                  : String(input.error),
            }
          : {}),
      });
    },
  };
}
