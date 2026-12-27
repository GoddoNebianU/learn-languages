import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";

import { errorMessageWithFallback } from "./errors";
import { serviceOutputExplainSchema } from "./contracts";
import { AI_ACTIVITY_ACTIONS } from "@/lib/activity-actions";
import type { AppVariables } from "@/types";
import type { AiRuntime, AiServices } from "./services";
import { parseRestBody } from "@/lib/rest-helpers";
const explainInputSchema = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  forceRefresh: z.boolean().optional().default(false),
});

type StreamDeps = Pick<AiRuntime, "cache" | "rateLimit" | "activity"> & {
  services: Pick<AiServices, "streamExplainText">;
};
export function createAiRoutes({
  cache,
  rateLimit,
  activity,
  services,
}: StreamDeps) {
  const routes = new Hono<{ Variables: AppVariables }>();
  routes.post("/explain/stream", async (c) => {
    const userId = c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);
    const parsed = await parseRestBody(c, explainInputSchema);
    if (parsed instanceof Response) return parsed;
    const { text, queryLang, definitionLang, forceRefresh } = parsed;
    const params: Record<string, string> = {
      text,
      queryLang,
      definitionLang,
    };

    if (!forceRefresh) {
      const cached = await cache.getCached<string>(
        "explain",
        params,
        serviceOutputExplainSchema,
      );
      if (cached !== null) {
        return streamSSE(c, async (stream) => {
          await stream.writeSSE({ data: JSON.stringify({ delta: cached }) });
          await stream.writeSSE({ data: JSON.stringify({ done: true }) });
        });
      }
    }

    const status = await rateLimit.checkRateLimit(userId);
    if (!status.allowed) {
      return c.json(
        { error: rateLimit.rateLimitMessage(status.used, status.limit) },
        429,
      );
    }

    return streamSSE(c, async (stream) => {
      let full = "";
      try {
        for await (const delta of services.streamExplainText(
          text,
          queryLang,
          definitionLang,
        )) {
          full += delta;
          await stream.writeSSE({ data: JSON.stringify({ delta }) });
        }

        if (!full.trim()) {
          await stream.writeSSE({
            data: JSON.stringify({ error: "讲解内容为空" }),
          });
          return;
        }

        await cache.setCached("explain", params, full);
        await activity.logActivity({
          userId,
          action: AI_ACTIVITY_ACTIONS.EXPLAIN_TEXT,
          entityType: "explain",
        });
        await stream.writeSSE({ data: JSON.stringify({ done: true }) });
      } catch (error) {
        await stream.writeSSE({
          data: JSON.stringify({
            error: errorMessageWithFallback(error, "讲解生成失败"),
          }),
        });
      }
    });
  });

  return routes;
}
