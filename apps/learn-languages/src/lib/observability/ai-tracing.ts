import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { captureAiGeneration } from "@posthog/ai";
import { posthogServer, posthogEnabled } from "@/lib/observability/posthog-server";
import { createLogger } from "@/lib/logger";
import type { AiOperation } from "@/modules/ai-cache/ai-cache-schemas";

const log = createLogger("ai-tracing");

/**
 * AI Observability helpers built on top of `@posthog/ai`'s `captureAiGeneration`.
 *
 * Design:
 * - `callAI()` (or the explain stream route) starts a trace via `startAITrace()`
 *   and runs its executor inside the returned `AsyncLocalStorage` context.
 * - `getAnswer()` / `getAnswerStream()` / TTS callers pick the ambient traceId
 *   up via `getCurrentAITrace()` and emit one `$ai_generation` per LLM/TTS call.
 * - Multiple LLM calls under one logical operation share the same traceId and
 *   therefore appear as a single trace in PostHog's LLM Observability tab.
 *
 * Observability never breaks the main flow: every capture call is wrapped in
 * try/catch and silently swallowed on failure.
 *
 * Latency units: PostHog's `$ai_latency` is in SECONDS (not ms). All helpers
 * here convert from the millisecond measurements we get from `performance.now()`.
 */

// ─── Trace context propagation ─────────────────────────────────

interface AITraceContext {
  traceId: string;
  operation: AiOperation | string;
  userId: string;
}

import { AsyncLocalStorage } from "node:async_hooks";

const traceStorage = new AsyncLocalStorage<AITraceContext>();

/** Generate a fresh traceId (UUIDv4) and return the new context. */
export function startAITrace(operation: AiOperation | string, userId: string): string {
  return randomUUID();
}

/** Run `fn` inside a trace context so nested AI calls can pick up the traceId. */
export function runInAITrace<T>(
  traceId: string,
  operation: AiOperation | string,
  userId: string,
  fn: () => Promise<T>,
): Promise<T> {
  return traceStorage.run({ traceId, operation, userId }, fn);
}

/** Ambient trace context for the current async execution, or null if none. */
export function getCurrentAITrace(): AITraceContext | null {
  return traceStorage.getStore() ?? null;
}

// ─── Capture helpers ───────────────────────────────────────────

export interface AIGenerationInput {
  /** Provider ID, e.g. 'deepseek', 'inference-sh'. Drives cost auto-calc. */
  provider: string;
  /** Model ID, e.g. 'deepseek-v4-flash'. Pair with provider for pricing. */
  model: string;
  /** Input messages array (LLM) or input text/params (TTS). */
  input: unknown;
  /** Output choices array (LLM) or response payload (TTS). null on error. */
  output: unknown;
  /** Wall-clock latency in SECONDS. */
  latencySec: number;
  /** HTTP status from the upstream call, if known. */
  httpStatus?: number;
  /** Token counts for cost auto-calc (LLM only). */
  inputTokens?: number;
  outputTokens?: number;
  /** OpenAI-style finish_reason: 'stop' | 'length' | 'tool_calls' | ... */
  stopReason?: string;
  /** Provider response ID (e.g. DeepSeek chat completion id). */
  completionId?: string;
  /** Model parameters (temperature, max_tokens, …) → $ai_model_parameters. */
  modelParameters?: Record<string, unknown>;
  /** Upstream baseURL. */
  baseURL?: string;
  /** Streaming only: seconds from request start to first yielded token. */
  timeToFirstTokenSec?: number;
  /** Streaming flag — set true on streamed generations. */
  streamed?: boolean;
  /** Set to capture an error event. Error | object | string accepted. */
  error?: unknown;
  /** Extra custom properties merged into the event. */
  properties?: Record<string, unknown>;
}

/**
 * Emit one `$ai_generation` event to PostHog. Uses the ambient trace context
 * (operation, userId, traceId) when available; explicit args win over ambient.
 *
 * Never throws — observability is best-effort.
 */
export async function captureAIGeneration(input: AIGenerationInput): Promise<void> {
  if (!posthogEnabled) return;
  const ambient = getCurrentAITrace();

  const distinctId = ambient?.userId ?? "anonymous";
  const traceId = ambient?.traceId ?? randomUUID();
  const operation = ambient?.operation ?? "unknown";

  const mergedProperties: Record<string, unknown> = {
    operation,
    ...(input.streamed ? { $ai_stream: true } : {}),
    ...input.properties,
  };

  try {
    await captureAiGeneration(posthogServer, {
      distinctId,
      traceId,
      provider: input.provider,
      model: input.model,
      input: input.input,
      output: input.output,
      baseURL: input.baseURL,
      httpStatus: input.httpStatus,
      latency: input.latencySec,
      timeToFirstToken: input.timeToFirstTokenSec,
      usage: {
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
      },
      stopReason: input.stopReason,
      completionId: input.completionId,
      modelParameters: input.modelParameters,
      properties: mergedProperties,
      error: input.error,
      captureImmediate: true,
    });
  } catch (e) {
    log.warn("captureAIGeneration failed", { error: String(e) });
  }
}

/**
 * Reduce arbitrary result payloads to a JSON-safe shape for $ai_output.
 * Avoids leaking non-serializable internals; truncates very long strings.
 */
function serializeResult(result: unknown): unknown {
  if (result == null) return null;
  if (typeof result === "string") {
    return [{ role: "assistant", content: truncate(result) }];
  }
  if (typeof result === "object") {
    try {
      const json = JSON.stringify(result);
      if (json.length > 8192) return truncate(json);
      return result;
    } catch {
      return "<non-serializable>";
    }
  }
  return result;
}

function truncate(s: string, max = 4096): string {
  return s.length <= max ? s : `${s.slice(0, max)}…<truncated>`;
}
