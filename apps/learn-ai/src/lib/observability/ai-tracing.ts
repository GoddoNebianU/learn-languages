import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { captureAiGeneration } from "@posthog/ai";
import {
  posthogServer,
  posthogEnabled,
} from "@/lib/observability/posthog-server";
import { createLogger } from "@/lib/logger";
import type { AiOperation } from "@/modules/ai-cache/ai-cache-schemas";

const log = createLogger("ai-tracing");

/**
 * 基于 `@posthog/ai` 的 `captureAiGeneration` 构建的 AI 可观测性辅助函数。
 *
 * 设计：
 * - `callAI()`（或讲解流式路由）通过 `startAITrace()` 启动一次 trace，并在返回的
 *   `AsyncLocalStorage` 上下文中执行其 executor。
 * - `getAnswer()` / `getAnswerStream()` / TTS 调用方通过 `getCurrentAITrace()` 获取
 *   环境上下文中的 traceId，并为每次 LLM/TTS 调用各发一个 `$ai_generation` 事件。
 * - 同一个逻辑操作下的多次 LLM 调用共享同一个 traceId，因此在 PostHog 的 LLM
 *   Observability 标签页中会显示为单条 trace。
 *
 * 可观测性绝不会打断主流程：每个 capture 调用都包在 try/catch 中，失败时静默吞掉。
 *
 * 延迟单位：PostHog 的 `$ai_latency` 单位是秒（而非 ms）。这里的所有辅助函数都会把
 * 从 `performance.now()` 得到的毫秒级测量值换算成秒。
 */

// ─── Trace 上下文传播 ─────────────────────────────────

interface AITraceContext {
  traceId: string;
  operation: AiOperation | string;
  userId: string;
}

import { AsyncLocalStorage } from "node:async_hooks";

const traceStorage = new AsyncLocalStorage<AITraceContext>();

/** 生成新的 traceId（UUIDv4）并返回新的上下文。 */
export function startAITrace(
  operation: AiOperation | string,
  userId: string,
): string {
  return randomUUID();
}

/** 在 trace 上下文中执行 `fn`，使嵌套的 AI 调用能获取到 traceId。 */
export function runInAITrace<T>(
  traceId: string,
  operation: AiOperation | string,
  userId: string,
  fn: () => Promise<T>,
): Promise<T> {
  return traceStorage.run({ traceId, operation, userId }, fn);
}

/** 当前异步执行的环境 trace 上下文，没有则为 null。 */
export function getCurrentAITrace(): AITraceContext | null {
  return traceStorage.getStore() ?? null;
}

// ─── Capture 辅助函数 ───────────────────────────────────────────

export interface AIGenerationInput {
  /** Provider ID，如 'deepseek'、'inference-sh'。用于自动计算成本。 */
  provider: string;
  /** 模型 ID，如 'deepseek-v4-flash'。与 provider 配合用于定价。 */
  model: string;
  /** 输入消息数组（LLM）或输入文本/参数（TTS）。 */
  input: unknown;
  /** 输出 choices 数组（LLM）或响应 payload（TTS）。出错时为 null。 */
  output: unknown;
  /** 挂钟延迟，单位为秒。 */
  latencySec: number;
  /** 上游调用的 HTTP 状态码（若已知）。 */
  httpStatus?: number;
  /** 用于自动计算成本的 token 数（仅 LLM）。 */
  inputTokens?: number;
  outputTokens?: number;
  /** OpenAI 风格的 finish_reason：'stop' | 'length' | 'tool_calls' | ... */
  stopReason?: string;
  /** Provider 响应 ID（如 DeepSeek chat completion id）。 */
  completionId?: string;
  /** 模型参数（temperature、max_tokens 等）→ $ai_model_parameters。 */
  modelParameters?: Record<string, unknown>;
  /** 上游 baseURL。 */
  baseURL?: string;
  /** 仅流式：从请求开始到产出第一个 token 的秒数。 */
  timeToFirstTokenSec?: number;
  /** 流式标记——流式生成时设为 true。 */
  streamed?: boolean;
  /** 捕获错误事件时设置。接受 Error | object | string。 */
  error?: unknown;
  /** 合并到事件中的额外自定义属性。 */
  properties?: Record<string, unknown>;
}

/**
 * 向 PostHog 发送一个 `$ai_generation` 事件。可用时使用环境 trace 上下文
 * （operation、userId、traceId）；显式传入的参数优先于环境上下文。
 *
 * 永不抛出异常——可观测性是尽力而为的。
 */
export async function captureAIGeneration(
  input: AIGenerationInput,
): Promise<void> {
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
 * 将任意结果 payload 规约为适合 $ai_output 的 JSON 安全形态。
 * 避免泄露不可序列化的内部细节；对过长的字符串进行截断。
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
