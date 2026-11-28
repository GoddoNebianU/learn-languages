import { AsyncLocalStorage } from "node:async_hooks";
import type { AiOperation } from "../contracts";
import type { AiGenerationEvent, AiObservability } from "./posthog";

interface AITraceContext {
  traceId: string;
  operation: AiOperation | string;
  userId: string;
}

export type AIGenerationInput = Omit<
  AiGenerationEvent,
  "distinctId" | "traceId" | "operation"
>;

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

export function createAiTracing(options: {
  posthog: AiObservability;
  logger: {
    warn(message: string, fields?: Record<string, unknown>): void;
  };
}): AiTracing {
  const storage = new AsyncLocalStorage<AITraceContext>();

  return {
    startTrace: () => crypto.randomUUID(),
    runInTrace: (traceId, operation, userId, fn) =>
      storage.run({ traceId, operation, userId }, fn),
    async captureGeneration(input) {
      if (!options.posthog.enabled) return;
      const ambient = storage.getStore();
      const event: AiGenerationEvent = {
        ...input,
        distinctId: ambient?.userId ?? "anonymous",
        traceId: ambient?.traceId ?? crypto.randomUUID(),
        operation: ambient?.operation ?? "unknown",
      };

      try {
        await options.posthog.captureGeneration(event);
      } catch (error) {
        options.logger.warn("captureAIGeneration failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  };
}
