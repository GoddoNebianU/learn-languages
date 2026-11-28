import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import path from "node:path";
import { createLernuApp } from "@/hosts/lernu";
import { createLangApp } from "@/hosts/lang";
import { createMusicApp } from "@/hosts/music";
import { createLogger, type Logger } from "@/lib/logger";
import { errorMessage, isAppError, isExpectedError } from "@/lib/errors";
import { requestContext } from "@/middleware/request-context";
import { createAuth } from "@/modules/auth/auth";
import type { ServerEnv } from "@/env";
import type { AppVariables } from "@/types";

export type HostKey = "lernu" | "lang" | "music";

type HostApp = Hono<{ Variables: AppVariables }>;

/**
 * 单后端进程按 Host 分流。仍是 same-origin 请求：
 * 浏览器访问的 lang.lernu.cc / music.lernu.cc 都落到同一进程，
 * `.lernu.cc` SSO cookie 不需要 CORS/跨站改造。
 */
export function resolveHost(hostHeader: string | undefined): HostKey {
  const host = (hostHeader ?? "").toLowerCase().split(":")[0] ?? "";
  if (host.startsWith("lang.")) return "lang";
  if (host.startsWith("music.")) return "music";
  return "lernu";
}

/**
 * 每个 host 子 app 通过 `fetch` 独立返回 Response，因此 Hono 默认错误处理
 * 会先吞掉异常并返回 500；必须在每个子 app 上也安装统一错误契约。
 */
function attachErrorHandlers(app: HostApp, logger: Logger): void {
  app.onError((error, c) => {
    const requestId = c.req.header("x-request-id") ?? "unknown";

    if (isAppError(error)) {
      logger.warn("request rejected", {
        code: error.code,
        status: error.status,
        reason: error.message,
      });
      return c.json(
        {
          error: {
            code: error.code,
            message: error.message,
            requestId,
            details: error.details ?? null,
          },
        },
        error.status,
      );
    }

    if (isExpectedError(error)) {
      logger.warn("expected request failure", {
        code: error.name,
        reason: error.message,
      });
      return c.json(
        {
          error: {
            code: error.name === "ValidateError" ? "BAD_REQUEST" : "INTERNAL",
            message: error.message,
            requestId,
            details: null,
          },
        },
        error.statusCode as 400 | 500,
      );
    }

    logger.error("unhandled request error", {
      error: errorMessage(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return c.json(
      {
        error: {
          code: "INTERNAL",
          message: "Internal Server Error",
          requestId,
          details: null,
        },
      },
      500,
    );
  });

  app.notFound((c) =>
    c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "Not Found",
          requestId: c.req.header("x-request-id") ?? "unknown",
          details: null,
        },
      },
      404,
    ),
  );
}

export interface CreateAppOptions {
  env: ServerEnv;
  logger?: Logger;
}

export function createApp({ env, logger }: CreateAppOptions): HostApp {
  const log =
    logger ??
    createLogger({
      name: "server",
      level: env.LOG_LEVEL,
    });

  const authContext = createAuth({ env, logger: log.child({ host: "auth" }) });

  const webRoots = env.WEB_ROOT
    ? {
        lernu: path.join(env.WEB_ROOT, "lernu"),
        lang: path.join(env.WEB_ROOT, "lang"),
        music: path.join(env.WEB_ROOT, "music"),
      }
    : null;

  const hosts: Record<HostKey, HostApp> = {
    lernu: createLernuApp({
      env,
      logger: log.child({ host: "lernu" }),
      auth: authContext.auth,
      prisma: authContext.prisma,
      webRoot: webRoots?.lernu,
    }),
    lang: createLangApp({
      env,
      logger: log.child({ host: "lang" }),
      auth: authContext.auth,
      webRoot: webRoots?.lang,
    }),
    music: createMusicApp({
      env,
      logger: log.child({ host: "music" }),
      webRoot: webRoots?.music,
    }),
  };

  for (const host of Object.values(hosts)) {
    attachErrorHandlers(host, log);
  }

  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", requestContext(log));
  app.use("*", secureHeaders());
  app.use("*", async (c, next) => {
    if (
      env.NODE_ENV === "production" &&
      c.req.header("x-forwarded-proto") === "http"
    ) {
      const url = new URL(c.req.url);
      url.protocol = "https:";
      url.port = "";
      return c.redirect(url.toString(), 308);
    }
    await next();
  });

  app.get("/healthz", (c) =>
    c.json({
      ok: true,
      service: "lernu-server",
      environment: env.NODE_ENV,
    }),
  );

  app.all("*", (c) => {
    const requestId = c.get("requestId");
    const headers = new Headers(c.req.raw.headers);
    if (requestId) headers.set("x-request-id", requestId);
    const request = new Request(c.req.raw, { headers });
    return hosts[resolveHost(c.req.header("host"))].fetch(request);
  });

  attachErrorHandlers(app, log);

  return app;
}
