"use client";

import { useEffect, useState, useRef } from "react";
import { z } from "zod";

export interface ExplainStreamParams {
  text: string;
  queryLang: string;
  definitionLang: string;
}

// Wire format for `/api/explain/stream` SSE events. Unknown fields are
// ignored via `.passthrough()` so server-side additions don't break the client.
const streamEventSchema = z
  .object({
    delta: z.string().optional(),
    done: z.boolean().optional(),
    error: z.string().optional(),
  })
  .passthrough();

type StreamEvent = z.infer<typeof streamEventSchema>;

/**
 * Consumes the `/api/explain/stream` SSE endpoint and exposes the explanation
 * Markdown as it arrives token-by-token. Imperative API: call `start()` to
 * begin streaming (aborts any in-flight stream first), pass `forceRefresh`
 * to bypass cache on regenerate. Abort-on-unmount is handled automatically.
 *
 * SSE wire format: `data: {"delta":"…"|"done":true|"error":"…"}\n\n`.
 */
export function useExplainStream(): {
  markdown: string;
  loading: boolean;
  error: string | null;
  start: (params: ExplainStreamParams, forceRefresh?: boolean) => Promise<void>;
} {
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
      const response = await fetch("/api/explain/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...params, forceRefresh }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({ error: "Request failed" }));
        setError(errBody.error || `Error ${response.status}`);
        setLoading(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setError("No response stream");
        setLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIdx: number;
        while ((newlineIdx = buffer.indexOf("\n\n")) !== -1) {
          const rawEvent = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 2);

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
            const evt = result.data;

            if (evt.delta) setMarkdown((prev) => prev + evt.delta);
            if (evt.done) setLoading(false);
            if (evt.error) {
              setError(evt.error);
              setLoading(false);
            }
          }
        }
      }

      setLoading(false);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Stream failed");
      setLoading(false);
    }
  }

  useEffect(() => () => abortRef.current?.abort(), []);

  return { markdown, loading, error, start };
}
