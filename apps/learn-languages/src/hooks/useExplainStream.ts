"use client";

import { useEffect, useState, useRef } from "react";
import { z } from "zod";

export interface ExplainStreamParams {
  text: string;
  queryLang: string;
  definitionLang: string;
}

// `/api/explain/stream` SSE 事件的传输格式。通过 `.passthrough()` 忽略未知字段，
// 使服务端新增字段不会破坏客户端。
const streamEventSchema = z
  .object({
    delta: z.string().optional(),
    done: z.boolean().optional(),
    error: z.string().optional(),
  })
  .passthrough();

type StreamEvent = z.infer<typeof streamEventSchema>;

/**
 * 消费 `/api/explain/stream` SSE 端点，并在讲解 Markdown 逐 token 到达时暴露它。
 * 命令式 API：调用 `start()` 开始流式（会先中止任何进行中的流），传 `forceRefresh`
 * 可在重新生成时绕过缓存。卸载时自动中止。
 *
 * SSE 传输格式：`data: {"delta":"…"|"done":true|"error":"…"}\n\n`。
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
