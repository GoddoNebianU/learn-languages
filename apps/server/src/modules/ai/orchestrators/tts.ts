import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import type { TtsOutput } from "../contracts";
import type { AiTracing } from "../observability/tracing";
import type { FetchLike } from "../fetch";
import { extractAudioUri, omnivoiceTaskSchema } from "./tts-types";
import type { TtsVoice } from "./tts-types";

const RUN_URL = "https://api.inference.sh/run";
const TASK_URL = "https://api.inference.sh/tasks";
const OMNIVOICE_APP = "infsh/omnivoice";

const STATUS_COMPLETED = 10;
const STATUS_FAILED = 11;
const STATUS_CANCELLED = 12;

const TIMEOUT_MS = 90_000;
const POLL_INTERVAL_MS = 1_500;
const MAX_POLLS = 55;

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-API-Version": "2",
  };
}

export interface TtsExecutor {
  ttsExecutor(text: string, voice?: TtsVoice): Promise<TtsOutput>;
}

export interface TtsOptions {
  config: { apiKey: string };
  logger: Logger;
  tracing: AiTracing;
  fetch?: FetchLike;
}

export function createTtsExecutor(options: TtsOptions): TtsExecutor {
  const { config, logger, tracing } = options;
  const fetchImpl = options.fetch ?? fetch;

  async function pollTaskUntilDone(
    taskId: string,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<{ ok: true; audioUri: string } | { ok: false }> {
    for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      if (signal.aborted) return { ok: false };

      let response: Response;
      try {
        response = await fetchImpl(`${TASK_URL}/${taskId}`, {
          headers: authHeaders(apiKey),
          signal,
        });
      } catch {
        return { ok: false };
      }
      if (!response.ok) {
        logger.warn("OmniVoice poll failed", { status: response.status });
        return { ok: false };
      }
      const json = await response.json();
      const parsed = omnivoiceTaskSchema.safeParse(json);
      if (!parsed.success) {
        logger.warn("OmniVoice poll response failed schema validation", {
          error: parsed.error.message,
        });
        return { ok: false };
      }
      const task = parsed.data;
      const status = task.status;

      if (status === STATUS_COMPLETED) {
        const uri = extractAudioUri(task.output);
        if (uri) return { ok: true, audioUri: uri };
        logger.warn("OmniVoice completed but no audio url", {
          output: JSON.stringify(task.output)?.slice(0, 500),
        });
        return { ok: false };
      }
      if (status === STATUS_FAILED || status === STATUS_CANCELLED) {
        logger.warn("OmniVoice task failed/cancelled", {
          status,
          error: task.error,
        });
        return { ok: false };
      }
    }
    logger.warn("OmniVoice polling timed out");
    return { ok: false };
  }

  async function fetchPrimaryTtsAudio(
    text: string,
    voice: TtsVoice,
  ): Promise<
    { ok: true; buffer: ArrayBuffer; contentType: string } | { ok: false }
  > {
    if (!config.apiKey) return { ok: false };

    const provider = "inference-sh";
    const model = OMNIVOICE_APP;
    const startedAt = performance.now();
    const inputSummary = { text, voice, mode: "voice_design" };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      let submitResponse: Response;
      try {
        submitResponse = await fetchImpl(RUN_URL, {
          method: "POST",
          headers: authHeaders(config.apiKey),
          body: JSON.stringify({
            app: OMNIVOICE_APP,
            input: {
              text,
              mode: "voice_design",
              instruct: `${voice}, young adult`,
            },
          }),
          signal: controller.signal,
        });
      } catch (error) {
        logger.warn("OmniVoice submit error", { error: errorMessage(error) });
        await tracing.captureGeneration({
          provider,
          model,
          baseURL: RUN_URL,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          error,
        });
        return { ok: false };
      }
      if (!submitResponse.ok) {
        logger.warn("OmniVoice submit failed", {
          status: submitResponse.status,
        });
        await tracing.captureGeneration({
          provider,
          model,
          baseURL: RUN_URL,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          httpStatus: submitResponse.status,
          error: `OmniVoice submit HTTP ${submitResponse.status}`,
        });
        return { ok: false };
      }
      const submitJson = await submitResponse.json();
      const submitParsed = omnivoiceTaskSchema.safeParse(submitJson);
      if (!submitParsed.success) {
        logger.warn("OmniVoice submit response failed schema validation", {
          error: submitParsed.error.message,
        });
        await tracing.captureGeneration({
          provider,
          model,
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
          logger.warn("OmniVoice completed but no audio url", {
            output: JSON.stringify(task.output)?.slice(0, 500),
          });
          await tracing.captureGeneration({
            provider,
            model,
            baseURL: RUN_URL,
            input: inputSummary,
            output: null,
            latencySec: (performance.now() - startedAt) / 1000,
            error: "OmniVoice completed but no audio url",
          });
          return { ok: false };
        }
        audioUri = uri;
      } else if (
        task.status === STATUS_FAILED ||
        task.status === STATUS_CANCELLED
      ) {
        logger.warn("OmniVoice task failed/cancelled", {
          status: task.status,
          error: task.error,
        });
        await tracing.captureGeneration({
          provider,
          model,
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
          logger.warn("OmniVoice submit response missing task id");
          await tracing.captureGeneration({
            provider,
            model,
            baseURL: RUN_URL,
            input: inputSummary,
            output: null,
            latencySec: (performance.now() - startedAt) / 1000,
            error: "OmniVoice submit response missing task id",
          });
          return { ok: false };
        }
        const polled = await pollTaskUntilDone(
          taskId,
          config.apiKey,
          controller.signal,
        );
        if (!polled.ok) {
          await tracing.captureGeneration({
            provider,
            model,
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

      let audioResponse: Response;
      try {
        audioResponse = await fetchImpl(audioUri, {
          signal: controller.signal,
        });
      } catch (error) {
        logger.warn("OmniVoice audio download error", {
          error: errorMessage(error),
        });
        await tracing.captureGeneration({
          provider,
          model,
          baseURL: audioUri,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          error,
        });
        return { ok: false };
      }
      if (!audioResponse.ok) {
        logger.warn("OmniVoice audio download failed", {
          status: audioResponse.status,
        });
        await tracing.captureGeneration({
          provider,
          model,
          baseURL: audioUri,
          input: inputSummary,
          output: null,
          latencySec: (performance.now() - startedAt) / 1000,
          httpStatus: audioResponse.status,
          error: `Audio download HTTP ${audioResponse.status}`,
        });
        return { ok: false };
      }
      const buffer = await audioResponse.arrayBuffer();
      const contentType =
        audioResponse.headers.get("content-type") ?? "audio/wav";

      await tracing.captureGeneration({
        provider,
        model,
        baseURL: RUN_URL,
        input: inputSummary,
        output: { ok: true, audioBytes: buffer.byteLength, contentType },
        latencySec: (performance.now() - startedAt) / 1000,
        httpStatus: 200,
      });

      return { ok: true, buffer, contentType };
    } catch (error) {
      logger.warn("Primary TTS error", { error: errorMessage(error) });
      await tracing.captureGeneration({
        provider,
        model,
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

  return {
    async ttsExecutor(text, voice = "female") {
      const result = await fetchPrimaryTtsAudio(text, voice);
      if (!result.ok) throw new Error("TTS synthesis failed");
      return {
        audio: Buffer.from(result.buffer).toString("base64"),
        contentType: result.contentType,
      };
    },
  };
}
