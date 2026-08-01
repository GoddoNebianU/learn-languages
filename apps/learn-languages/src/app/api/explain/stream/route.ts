export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { getCached, setCached, normalizeText } from "@/modules/ai-cache/ai-cache-service";
import { checkRateLimit, rateLimitMessage } from "@/modules/rate-limit/rate-limit-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { streamExplainText } from "@/lib/ai/explain/orchestrator";
import { serviceOutputExplainSchema } from "@/modules/explain/explain-service-dto";
import { errorMessage } from "@/lib/errors";
import { createLogger } from "@/lib/logger";
import { startAITrace, runInAITrace } from "@/lib/observability/ai-tracing";

const log = createLogger("explain-stream");

const inputSchema = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  forceRefresh: z.boolean().optional().default(false),
});

function sse(data: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: NextRequest): Promise<Response> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const { text, queryLang, definitionLang, forceRefresh } = parsed.data;

  const rl = await checkRateLimit(userId);
  if (!rl.allowed) {
    return NextResponse.json({ error: rateLimitMessage(rl.used, rl.limit) }, { status: 429 });
  }

  const params: Record<string, string> = {
    text: normalizeText(text),
    queryLang,
    definitionLang,
  };

  if (!forceRefresh) {
    const cached = await getCached<string>("explain", params, serviceOutputExplainSchema);
    if (cached !== null) {
      log.debug("Cache hit, returning instantly", { chars: cached.length });
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(sse({ delta: cached }));
          controller.enqueue(sse({ done: true }));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
      });
    }
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      // This route bypasses callAI() — start an explicit AI trace so the
      // getAnswerStream() call inside streamExplainText() can attach to it.
      const traceId = startAITrace("explain", userId);
      await runInAITrace(traceId, "explain", userId, async () => {
        try {
          for await (const delta of streamExplainText(text, queryLang, definitionLang)) {
            full += delta;
            controller.enqueue(sse({ delta }));
          }

          if (!full.trim()) {
            controller.enqueue(sse({ error: "讲解内容为空" }));
            controller.close();
            return;
          }

          await setCached("explain", params, full);
          await logActivity({
            userId,
            action: ACTIVITY_ACTIONS.EXPLAIN.TEXT,
            entityType: "explain",
            metadata: params,
          }).catch((e) => log.warn("Failed to log activity", { error: errorMessage(e) }));

          controller.enqueue(sse({ done: true }));
          controller.close();
        } catch (e) {
          log.error("Stream failed", { error: errorMessage(e) });
          controller.enqueue(sse({ error: errorMessage(e, "讲解生成失败") }));
          controller.close();
        }
      });
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
