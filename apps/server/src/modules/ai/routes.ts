import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import type { Logger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";
import { errorMessageWithFallback } from "./errors";
import type { AiEnv } from "./config";
import type { AiOperation } from "./contracts";
import {
  AIGatewayError,
  getOperationSchema,
  serviceOutputExplainSchema,
} from "./contracts";
import type { AiCache } from "./cache/service";
import type { RateLimitService } from "./rate-limit/service";
import type { ActivityLogger } from "./activity/service";
import { ACTIVITY_ACTIONS } from "./activity/constants";
import type { AiTracing } from "./observability/tracing";
import type { AppVariables } from "@/types";
import { createAiRuntime } from "./services";
import type { AiServices } from "./services";
import { createAiGateway } from "./gateway";

const explainInputSchema = z.object({
  text: z.string().min(1),
  queryLang: z.string().min(1),
  definitionLang: z.string().min(1),
  forceRefresh: z.boolean().optional().default(false),
  userId: z.string().min(1).optional(),
});

const requestSchema = z.object({
  input: z.record(z.string(), z.unknown()).default({}),
  forceRefresh: z.boolean().optional().default(false),
  userId: z.string().min(1).optional(),
});

type JsonOperation = Exclude<AiOperation, "explain">;

const JSON_OPERATIONS: readonly JsonOperation[] = [
  "translate",
  "dictionary",
  "ipa",
  "language",
  "tts",
];

function isJsonOperation(operation: string): operation is JsonOperation {
  return (JSON_OPERATIONS as readonly string[]).includes(operation);
}

export interface AiRouteOverrides {
  cache?: AiCache;
  rateLimit?: RateLimitService;
  activity?: ActivityLogger;
  tracing?: AiTracing;
  services?: Partial<AiServices>;
}

export interface AiRoutesOptions {
  env: AiEnv;
  logger: Logger;
  overrides?: AiRouteOverrides;
}

export function createAiRoutes({
  env,
  logger,
  overrides,
}: AiRoutesOptions): Hono<{ Variables: AppVariables }> {
  const runtime = createAiRuntime({ env, logger });
  const cache = overrides?.cache ?? runtime.cache;
  const rateLimit = overrides?.rateLimit ?? runtime.rateLimit;
  const activity = overrides?.activity ?? runtime.activity;
  const tracing = overrides?.tracing ?? runtime.tracing;
  const services: AiServices = {
    ...runtime.services,
    ...overrides?.services,
  };
  const gateway = createAiGateway({
    cache,
    rateLimit,
    activity,
    tracing,
    logger,
  });

  const routes = new Hono<{ Variables: AppVariables }>();

  routes.get("/health", (c) =>
    c.json({ ok: true, service: "lernu-ai", environment: env.NODE_ENV }),
  );

  routes.use("*", async (c, next) => {
    const sessionUserId = c.get("userId");
    if (sessionUserId) {
      await next();
      return;
    }

    const secret = env.AI_SERVICE_SECRET;
    if (!secret) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    const token = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token || token !== secret) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    await next();
  });

  routes.post("/explain/stream", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = explainInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }
    const { text, queryLang, definitionLang, forceRefresh } = parsed.data;
    const userId = parsed.data.userId ?? c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const params: Record<string, string> = {
      text: cache.normalizeText(text),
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
        logger.debug("Cache hit, returning instantly", {
          chars: cached.length,
        });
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
      const traceId = tracing.startTrace("explain", userId);
      await tracing.runInTrace(traceId, "explain", userId, async () => {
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
          await activity
            .logActivity({
              userId,
              action: ACTIVITY_ACTIONS.EXPLAIN.TEXT,
              entityType: "explain",
              metadata: params,
            })
            .catch((error: unknown) => {
              logger.warn("Failed to log activity", {
                error: errorMessage(error),
              });
            });

          await stream.writeSSE({ data: JSON.stringify({ done: true }) });
        } catch (error) {
          logger.error("Stream failed", { error: errorMessage(error) });
          await stream.writeSSE({
            data: JSON.stringify({
              error: errorMessageWithFallback(error, "讲解生成失败"),
            }),
          });
        }
      });
    });
  });

  routes.get("/usage", async (c) => {
    const userId = c.req.query("userId") ?? c.get("userId");
    if (!userId) return c.json({ error: "userId query param required" }, 400);
    const usage = await services.getUsage(userId);
    return c.json(usage);
  });

  routes.post("/:operation", async (c) => {
    const operation = c.req.param("operation");
    if (!isJsonOperation(operation)) {
      return c.json({ error: `Unknown operation: ${operation}` }, 404);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: "Invalid request body", issues: parsed.error.issues },
        400,
      );
    }
    const { input, forceRefresh } = parsed.data;
    const userId = parsed.data.userId ?? c.get("userId");
    if (!userId) return c.json({ error: "Unauthorized" }, 401);

    const executors: Record<
      JsonOperation,
      (values: Record<string, unknown>) => Promise<unknown>
    > = {
      translate: (values) =>
        services.translateText({
          sourceText: String(values.sourceText ?? ""),
          sourceLanguage: String(values.sourceLanguage ?? "auto"),
          targetLanguage: String(values.targetLanguage ?? ""),
          needIpa: values.needIpa === true || values.needIpa === "true",
          forceRetranslate: false,
        }),
      ipa: (values) => services.genIPA({ text: String(values.text ?? "") }),
      language: (values) =>
        services.genLanguage({ text: String(values.text ?? "") }),
      dictionary: (values) =>
        services.genDictionary({
          text: String(values.text ?? ""),
          queryLang: String(values.queryLang ?? ""),
          definitionLang: String(values.definitionLang ?? ""),
          context: values.context ? String(values.context) : undefined,
        }),
      tts: (values) =>
        services.ttsExecutor(
          String(values.text ?? ""),
          values.voice === "male" ? "male" : "female",
        ),
    };

    try {
      const output = await gateway.runAiOperation<unknown>(
        operation,
        input as Record<string, string>,
        forceRefresh,
        userId,
        () => executors[operation](input),
        getOperationSchema(operation),
      );
      return c.json({ output });
    } catch (error) {
      if (error instanceof AIGatewayError) {
        const status =
          error.code === "RATE_LIMITED"
            ? 429
            : error.code === "BAD_REQUEST"
              ? 400
              : error.code === "UNAUTHORIZED"
                ? 401
                : 500;
        return c.json({ error: error.message }, status);
      }
      logger.error("AI operation failed", {
        operation,
        error: errorMessage(error),
      });
      return c.json({ error: "AI request failed" }, 500);
    }
  });

  logger.debug("AI routes composed");
  return routes;
}
