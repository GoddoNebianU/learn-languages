/**
 * Consume `POST /api/ai/explain/stream` (SSE) and expose the markdown as it
 * streams in token by token.
 *
 * Imperative API: `start()` aborts any in-flight stream first; unmount aborts
 * automatically. Event wire format:
 * `data: {"delta":"…"}` / `data: {"done":true}` / `data: {"error":"…"}`.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@lernu/i18n/react";
import { z } from "zod";

export interface ExplainStreamParams {
  text: string;
  queryLang: string;
  definitionLang: string;
}

// `.passthrough()` keeps unknown server fields from breaking the client.
const streamEventSchema = z
  .object({
    delta: z.string().optional(),
    done: z.boolean().optional(),
    error: z.string().optional(),
  })
  .passthrough();

const errorBodySchema = z.object({ error: z.string().optional() }).passthrough();

export function useExplainStream(): {
  markdown: string;
  loading: boolean;
  error: string | null;
  start: (params: ExplainStreamParams, forceRefresh?: boolean) => Promise<void>;
} {
  const { t } = useTranslation();
  const [markdown, setMarkdown] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function start(params: ExplainStreamParams, forceRefresh = false): Promise<void> {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setMarkdown("");
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/ai/explain/stream", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...params, forceRefresh }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const parsed = errorBodySchema.safeParse(body);
        setError(
          parsed.success
            ? (parsed.data.error ?? `Error ${response.status}`)
            : `Error ${response.status}`
        );
        setLoading(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setError(t("common.unknownError"));
        setLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex = buffer.indexOf("\n\n");
        while (newlineIndex !== -1) {
          const rawEvent = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 2);

          for (const line of rawEvent.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data) continue;

            let json: unknown;
            try {
              json = JSON.parse(data);
            } catch {
              continue;
            }
            const result = streamEventSchema.safeParse(json);
            if (!result.success) continue;
            const event = result.data;

            if (event.delta) setMarkdown((prev) => prev + event.delta);
            if (event.done) setLoading(false);
            if (event.error) {
              setError(event.error);
              setLoading(false);
            }
          }

          newlineIndex = buffer.indexOf("\n\n");
        }
      }

      setLoading(false);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof Error ? caught.message : t("common.unknownError"));
      setLoading(false);
    }
  }

  useEffect(() => () => abortRef.current?.abort(), []);

  return { markdown, loading, error, start };
}
