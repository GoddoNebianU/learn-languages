"use server";

import { z } from "zod";
import { errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";
import { getServices, getTtsConfig } from "@/lib/capability";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { captureAIGeneration } from "@/lib/observability/ai-tracing";
import type { TtsVoice } from "@/shared/constants/preferences";
import { DEFAULT_TTS_VOICE } from "@/shared/constants/preferences";
import type { TtsOutput } from "@/lib/ai/tts-types";

const log = createLogger("tts");

/**
 * TTS 对接 inference.sh 托管的 OmniVoice (infsh/omnivoice) 应用。
 * - 鉴权: Bearer API Key (Authorization: Bearer ...)
 * - 接口: POST https://api.inference.sh/run (异步任务, 立即返回 status<10)
 * - 轮询: GET /tasks/:id 直到 status=10
 * - 取音频: output.audio 是裸字符串 URL (WAV 24kHz), 二次 GET 下载
 * - 语言: OmniVoice 从 text 自动推导 (支持 600+ 语言)
 * - 音色: voice_design 模式, 按 voice 决定性别, 一律 young adult
 *
 * 对外只导出 synthesizeTts server action, 不暴露 HTTP 接口。
 */

const RUN_URL = "https://api.inference.sh/run";
const TASK_URL = "https://api.inference.sh/tasks";
const OMNIVOICE_APP = "infsh/omnivoice";

const STATUS_COMPLETED = 10;
const STATUS_FAILED = 11;
const STATUS_CANCELLED = 12;

const TIMEOUT_MS = 90_000;
const POLL_INTERVAL_MS = 1_500;
const MAX_POLLS = 55;

// ==================== 配置访问 ====================

async function getTtsProviderConfig() {
  const services = await getServices();
  const c = getTtsConfig(services);
  return { apiKey: c.apiKey };
}

function hasPrimary(config: { apiKey: string }): boolean {
  return !!config.apiKey;
}

// ==================== inference.sh OmniVoice ====================

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-API-Version": "2",
  };
}

// OmniVoice `output` is observed as either a bare URL string or `{ uri }`.
// `.passthrough()` keeps other keys; canonical shapes are validated explicitly,
// anything else falls through to a recursive URL search.
const audioOutputSchema = z.union([z.string(), z.object({ uri: z.string() }).passthrough()]);

function findHttpUrl(value: unknown): string | null {
  if (typeof value === "string" && /^https?:\/\//.test(value)) return value;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const uri = obj.uri;
    if (typeof uri === "string" && /^https?:\/\//.test(uri)) return uri;
    for (const v of Object.values(obj)) {
      const hit = findHttpUrl(v);
      if (hit) return hit;
    }
  }
  return null;
}

function extractAudioUri(output: unknown): string | null {
  if (!output) return null;
  const parsed = audioOutputSchema.safeParse(output);
  if (parsed.success) {
    if (typeof parsed.data === "string") return parsed.data;
    return parsed.data.uri;
  }
  return findHttpUrl(output);
}

// `.passthrough()` preserves unknown fields so error/metadata variations
// across OmniVoice versions stay visible in logs without breaking the parse.
const omnivoiceTaskSchema = z
  .object({
    status: z.number(),
    id: z.string().optional(),
    output: z.unknown().optional(),
    error: z.unknown().optional(),
  })
  .passthrough();

async function pollTaskUntilDone(
  taskId: string,
  apiKey: string,
  signal: AbortSignal
): Promise<{ ok: true; audioUri: string } | { ok: false }> {
  for (let i = 0; i < MAX_POLLS; i++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    if (signal.aborted) return { ok: false };

    let resp: Response;
    try {
      resp = await fetch(`${TASK_URL}/${taskId}`, {
        headers: authHeaders(apiKey),
        signal,
      });
    } catch {
      return { ok: false };
    }
    if (!resp.ok) {
      log.warn("OmniVoice poll failed", { status: resp.status });
      return { ok: false };
    }
    const json = await resp.json();
    const parsed = omnivoiceTaskSchema.safeParse(json);
    if (!parsed.success) {
      log.warn("OmniVoice poll response failed schema validation", {
        error: parsed.error.message,
      });
      return { ok: false };
    }
    const task = parsed.data;
    const status = task.status;

    if (status === STATUS_COMPLETED) {
      const uri = extractAudioUri(task.output);
      if (uri) return { ok: true, audioUri: uri };
      log.warn("OmniVoice completed but no audio url", {
        output: JSON.stringify(task.output)?.slice(0, 500),
      });
      return { ok: false };
    }
    if (status === STATUS_FAILED || status === STATUS_CANCELLED) {
      log.warn("OmniVoice task failed/cancelled", { status, error: task.error });
      return { ok: false };
    }
  }
  log.warn("OmniVoice polling timed out");
  return { ok: false };
}

async function fetchPrimaryTtsAudio(
  text: string,
  voice: TtsVoice
): Promise<{ ok: true; buffer: ArrayBuffer; contentType: string } | { ok: false }> {
  const config = await getTtsProviderConfig();
  if (!hasPrimary(config)) return { ok: false };

  const TTS_PROVIDER = "inference-sh";
  const TTS_MODEL = OMNIVOICE_APP;
  const startedAt = performance.now();
  const inputSummary = { text, voice, mode: "voice_design" };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    let submitResp: Response;
    try {
      submitResp = await fetch(RUN_URL, {
        method: "POST",
        headers: authHeaders(config.apiKey),
        body: JSON.stringify({
          app: OMNIVOICE_APP,
          input: { text, mode: "voice_design", instruct: `${voice}, young adult` },
        }),
        signal: controller.signal,
      });
    } catch (error) {
      log.warn("OmniVoice submit error", { error: errorMessage(error) });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: RUN_URL,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        error,
      });
      return { ok: false };
    }
    if (!submitResp.ok) {
      log.warn("OmniVoice submit failed", { status: submitResp.status });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: RUN_URL,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        httpStatus: submitResp.status,
        error: `OmniVoice submit HTTP ${submitResp.status}`,
      });
      return { ok: false };
    }
    const submitJson = await submitResp.json();
    const submitParsed = omnivoiceTaskSchema.safeParse(submitJson);
    if (!submitParsed.success) {
      log.warn("OmniVoice submit response failed schema validation", {
        error: submitParsed.error.message,
      });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: RUN_URL,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        error: "OmniVoice submit response failed schema validation",
      });
      return { ok: false };
    }
    const task = submitParsed.data;

    let audioUri: string;
    if (task.status === STATUS_COMPLETED) {
      const uri = extractAudioUri(task.output);
      if (!uri) {
        log.warn("OmniVoice completed but no audio url", {
          output: JSON.stringify(task.output)?.slice(0, 500),
        });
        await captureAIGeneration({
          provider: TTS_PROVIDER,
          model: TTS_MODEL,
          baseURL: RUN_URL,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          error: "OmniVoice completed but no audio url",
        });
        return { ok: false };
      }
      audioUri = uri;
    } else if (task.status === STATUS_FAILED || task.status === STATUS_CANCELLED) {
      log.warn("OmniVoice task failed/cancelled", { status: task.status, error: task.error });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: RUN_URL,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        error: `OmniVoice task ${task.status}: ${task.error ?? "no error detail"}`,
      });
      return { ok: false };
    } else {
      const taskId = task.id;
      if (!taskId) {
        log.warn("OmniVoice submit response missing task id");
        await captureAIGeneration({
          provider: TTS_PROVIDER,
          model: TTS_MODEL,
          baseURL: RUN_URL,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          error: "OmniVoice submit response missing task id",
        });
        return { ok: false };
      }
      const polled = await pollTaskUntilDone(taskId, config.apiKey, controller.signal);
      if (!polled.ok) {
        await captureAIGeneration({
          provider: TTS_PROVIDER,
          model: TTS_MODEL,
          baseURL: RUN_URL,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          error: "OmniVoice polling timed out or failed",
        });
        return { ok: false };
      }
      audioUri = polled.audioUri;
    }

    let audioResp: Response;
    try {
      audioResp = await fetch(audioUri, { signal: controller.signal });
    } catch (error) {
      log.warn("OmniVoice audio download error", { error: errorMessage(error) });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: audioUri,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        error,
      });
      return { ok: false };
    }
    if (!audioResp.ok) {
      log.warn("OmniVoice audio download failed", { status: audioResp.status });
      await captureAIGeneration({
        provider: TTS_PROVIDER,
        model: TTS_MODEL,
        baseURL: audioUri,
        input: inputSummary,
        output: null,
        latencySec: (performance.now() - startedAt) / 1000,
        httpStatus: audioResp.status,
        error: `Audio download HTTP ${audioResp.status}`,
      });
      return { ok: false };
    }
    const buffer = await audioResp.arrayBuffer();
    const contentType = audioResp.headers.get("content-type") ?? "audio/wav";

    await captureAIGeneration({
      provider: TTS_PROVIDER,
      model: TTS_MODEL,
      baseURL: RUN_URL,
      input: inputSummary,
      output: { ok: true, audioBytes: buffer.byteLength, contentType },
      latencySec: (performance.now() - startedAt) / 1000,
      httpStatus: 200,
      // TTS is not token-priced — intentionally omit usage fields; PostHog still tracks latency/success/volume.
    });

    return { ok: true, buffer, contentType };
  } catch (error) {
    log.warn("Primary TTS error", { error: errorMessage(error) });
    await captureAIGeneration({
      provider: TTS_PROVIDER,
      model: TTS_MODEL,
      baseURL: RUN_URL,
      input: inputSummary,
      output: null,
      latencySec: (performance.now() - startedAt) / 1000,
      error,
    });
    return { ok: false };
  } finally {
    clearTimeout(timeoutId);
  }
}

// ==================== 对外接口 ====================

/**
 * 合成 TTS 音频 (server action)。
 * 调 inference.sh OmniVoice, 返回 base64 编码的 WAV 音频。
 * 不暴露 HTTP 接口 — 仅通过 server action RPC 从客户端调用。
 *
 * @returns null = 未配置或失败; { audio, contentType } = 成功
 */
export async function synthesizeTts(
  text: string,
  voice: TtsVoice = DEFAULT_TTS_VOICE,
  forceRefresh = false
): Promise<TtsOutput | null> {
  try {
    const { callAI } = await import("@/lib/ai/gateway");
    return await callAI("tts", { text, voice }, forceRefresh, async () => {
      const result = await fetchPrimaryTtsAudio(text, voice);
      if (!result.ok) throw new Error("TTS synthesis failed");
      return {
        audio: Buffer.from(result.buffer).toString("base64"),
        contentType: result.contentType,
      };
    });
  } catch (e) {
    // Re-throw auth errors so callers can show a login prompt instead of
    // silently returning null (which produces a confusing "TTS unavailable").
    const { isAuthError } = await import("@/lib/auth-error");
    if (isAuthError(e)) throw e;
    return null;
  }
}
