import { Hono } from "hono";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { runAiOperation, AIGatewayError } from "@/lib/ai/gateway";
import type { AiOperation } from "@/modules/ai-cache/ai-cache-schemas";
import {
  serviceTranslateText,
  serviceGenIPA,
  serviceGenLanguage,
} from "@/modules/translator-service";
import { executeDictionaryLookup } from "@/lib/ai/dictionary/orchestrator";
import { ttsExecutor } from "@/lib/ai/tts";
import { streamExplainText } from "@/lib/ai/explain/orchestrator";
import { getOperationSchema } from "@/modules/ai-cache/ai-cache-schemas";
import {
  getCached,
  setCached,
  normalizeText,
} from "@/modules/ai-cache/ai-cache-service";
import {
  checkRateLimit,
  rateLimitMessage,
} from "@/modules/rate-limit/rate-limit-service";
import { logActivity } from "@/modules/activity/activity-service";
import { ACTIVITY_ACTIONS } from "@/modules/activity/activity-constants";
import { startAITrace, runInAITrace } from "@/lib/observability/ai-tracing";
import { serviceOutputExplainSchema } from "@/modules/explain/explain-service-dto";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";

const log = createLogger("ai-routes");

export const aiRoutes = new Hono();

// ─── POST /api/ai/explain/stream — SSE 讲解流（必须先于 /:operation 注册） ───
const explainInputSchema = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  forceRefresh: z.boolean().optional().default(false),
  userId: z.string().min(1),
});

function sse(data: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

aiRoutes.post("/explain/stream", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = explainInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      400,
    );
  }
  const { text, queryLang, definitionLang, forceRefresh, userId } = parsed.data;

  const params: Record<string, string> = {
    text: normalizeText(text),
    queryLang,
    definitionLang,
  };

  // 缓存命中先于限流（与 runAiOperation 管线同序）：已达上限的用户仍能取到
  // 缓存讲解——rateLimitMessage 承诺的 "Cached results still available"。
  if (!forceRefresh) {
    const cached = await getCached<string>(
      "explain",
      params,
      serviceOutputExplainSchema,
    );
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
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }
  }

  const rl = await checkRateLimit(userId);
  if (!rl.allowed) {
    return c.json({ error: rateLimitMessage(rl.used, rl.limit) }, 429);
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      const traceId = startAITrace("explain", userId);
      await runInAITrace(traceId, "explain", userId, async () => {
        try {
          for await (const delta of streamExplainText(
            text,
            queryLang,
            definitionLang,
          )) {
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
          }).catch((e) =>
            log.warn("Failed to log activity", { error: errorMessage(e) }),
          );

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
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
    },
  });
});

// ─── GET /api/ai/usage?userId=xxx — daily 用量（settings/usage 页面数据源） ───
aiRoutes.get("/usage", async (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);
  const rl = await checkRateLimit(userId);
  // per-action 计数（learn-languages profile 页统计用；ai_activity_log groupBy）
  const groups = await prisma.activityLog.groupBy({
    by: ["action"],
    where: { userId },
    _count: { _all: true },
  });
  const actions = Object.fromEntries(
    groups.map((g) => [g.action, g._count._all]),
  );
  return c.json({ used: rl.used, limit: rl.limit, actions });
});

// ─── POST /api/ai/:operation — JSON 操作（translate/dictionary/ipa/language/tts） ───
const requestSchema = z.object({
  input: z.record(z.string(), z.unknown()).default({}),
  forceRefresh: z.boolean().optional().default(false),
  userId: z.string().min(1, "userId is required (caller must authenticate)"),
});

const executors: Record<
  string,
  (input: Record<string, unknown>) => Promise<unknown>
> = {
  translate: (input) =>
    serviceTranslateText({
      sourceText: String(input.sourceText ?? ""),
      sourceLanguage: String(input.sourceLanguage ?? "auto"),
      targetLanguage: String(input.targetLanguage ?? ""),
      needIpa: input.needIpa === true || input.needIpa === "true",
      forceRetranslate: false,
    }),
  ipa: (input) => serviceGenIPA({ text: String(input.text ?? "") }),
  language: (input) => serviceGenLanguage({ text: String(input.text ?? "") }),
  dictionary: (input) =>
    executeDictionaryLookup(
      String(input.text ?? ""),
      String(input.queryLang ?? ""),
      String(input.definitionLang ?? ""),
      { context: input.context ? String(input.context) : undefined },
    ),
  tts: (input) =>
    ttsExecutor(
      String(input.text ?? ""),
      (input.voice as "male" | "female" | undefined) ?? "female",
    ),
};

const JSON_OPERATIONS = [
  "translate",
  "dictionary",
  "ipa",
  "language",
  "tts",
] as const;

aiRoutes.post("/:operation", async (c) => {
  const operation = c.req.param("operation");
  if (!(JSON_OPERATIONS as readonly string[]).includes(operation)) {
    return c.json({ error: `Unknown operation: ${operation}` }, 404);
  }
  const executor = executors[operation];
  if (!executor) return c.json({ error: `No executor for ${operation}` }, 404);

  const body = await c.req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      400,
    );
  }
  const { input, forceRefresh, userId } = parsed.data;

  try {
    const output = await runAiOperation<unknown>(
      operation as AiOperation,
      input as Record<string, string>,
      forceRefresh,
      userId,
      () => executor(input),
      getOperationSchema(operation),
    );
    return c.json({ output });
  } catch (e) {
    if (e instanceof AIGatewayError) {
      const status =
        e.code === "RATE_LIMITED"
          ? 429
          : e.code === "BAD_REQUEST"
            ? 400
            : e.code === "UNAUTHORIZED"
              ? 401
              : 500;
      return c.json({ error: e.message }, status);
    }
    log.error("AI operation failed", { operation, error: errorMessage(e) });
    return c.json({ error: "AI request failed" }, 500);
  }
});
