import { PostHog } from "posthog-node";
import type { Logger } from "@/lib/logger";

export interface AiGenerationEvent {
  distinctId: string;
  traceId: string;
  operation: string;
  provider: string;
  model: string;
  input: unknown;
  output: unknown;
  latencySec: number;
  baseURL?: string;
  httpStatus?: number;
  inputTokens?: number;
  outputTokens?: number;
  stopReason?: string;
  completionId?: string;
  modelParameters?: Record<string, unknown>;
  timeToFirstTokenSec?: number;
  streamed?: boolean;
  error?: unknown;
  properties?: Record<string, unknown>;
}

export interface AiObservability {
  readonly enabled: boolean;
  captureGeneration(event: AiGenerationEvent): Promise<void>;
  shutdown(): Promise<void>;
}

function serializeError(error: unknown): unknown {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return error;
}

export function createPosthog(options: {
  key?: string;
  host: string;
  logger: Logger;
}): AiObservability {
  const key = options.key?.trim();
  if (!key) {
    options.logger.warn("POSTHOG_KEY not set — AI observability disabled");
    return {
      enabled: false,
      captureGeneration: async () => {},
      shutdown: async () => {},
    };
  }

  const client = new PostHog(key, { host: options.host, flushAt: 1 });

  return {
    enabled: true,
    async captureGeneration(event) {
      const properties: Record<string, unknown> = {
        $ai_trace_id: event.traceId,
        $ai_provider: event.provider,
        $ai_model: event.model,
        $ai_input: event.input,
        $ai_output_choices: event.output,
        $ai_latency: event.latencySec,
        $ai_base_url: event.baseURL,
        $ai_http_status: event.httpStatus,
        $ai_input_tokens: event.inputTokens,
        $ai_output_tokens: event.outputTokens,
        $ai_stop_reason: event.stopReason,
        $ai_completion_id: event.completionId,
        $ai_model_parameters: event.modelParameters,
        $ai_time_to_first_token: event.timeToFirstTokenSec,
        $ai_stream: event.streamed ? true : undefined,
        operation: event.operation,
        ...event.properties,
      };
      if (event.error !== undefined) {
        properties.$ai_is_error = true;
        properties.$ai_error = serializeError(event.error);
      }

      try {
        await client.captureAiImmediate({
          distinctId: event.distinctId,
          event: "$ai_generation",
          properties,
        });
      } catch (error) {
        options.logger.warn("captureAIGeneration failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
    async shutdown() {
      await client.shutdown();
    },
  };
}
