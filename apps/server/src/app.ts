import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { createLogger, type Logger } from "@/lib/logger";
import { errorMessage, isAppError, isExpectedError } from "@/lib/errors";
import { requestContext } from "@/middleware/request-context";
import { createAiRuntime } from "@/modules/ai/services";
import { createAuth, type AuthDeps } from "@/modules/auth/auth";
import { createAuthRoutes } from "@/modules/auth/routes";
import { sessionMiddleware } from "@/modules/auth/session";
import { createAiRoutes } from "@/modules/ai/routes";
import { createLanguagesRoutes } from "@/modules/languages/routes";
import { createSpaHandler } from "@/web/static";
import type { ServerEnv } from "@/env";
import type { AppVariables } from "@/types";

type App = Hono<{ Variables: AppVariables }>;

/**
 * 统一错误契约。单 app 只安装一次；子 app 不再通过 fetch 派发，
 * 因此顶层 onError 能捕获全部异常。
 */
function attachErrorHandlers(app: App): void {
  app.onError((error, c) => {
    const logger = c.get("logger");
    const requestId = c.get("requestId");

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
          requestId: c.get("requestId"),
          details: null,
        },
      },
      404,
    ),
  );
}

export interface CreateAppOptions {
  env: ServerEnv;
  mail?: AuthDeps["mail"];
  logger?: Logger;
}

/**
 * 单 origin 应用：认证、语言 API、AI 路由与 SPA 同源。
 * 登录页与学习页都在同一公开 origin（例如 lang.example.com），
 * 因此 session cookie 是 host-only，不再需要跨子域 SSO。
 */
export function createApp({ env, logger, mail }: CreateAppOptions): App {
  const log =
    logger ??
    createLogger({
      name: "server",
      level: env.LOG_LEVEL,
    });

  const authContext = createAuth({
    env,
    mail,
    logger: log.child({ host: "auth" }),
  });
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

  app.get("/readyz", async (c) => {
    try {
      await authContext.prisma.$queryRaw`SELECT 1`;
      if (
        env.WEB_ROOT &&
        !(await Bun.file(`${env.WEB_ROOT}/index.html`).exists())
      ) {
        throw new Error("Missing SPA index");
      }
      c.header("Cache-Control", "no-store");
      return c.json({ ok: true, revision: env.REVISION });
    } catch (error) {
      c.get("logger").error("readiness check failed", {
        error: errorMessage(error),
      });
      return c.json({ ok: false }, 503);
    }
  });

  app.get("/healthz", (c) =>
    c.json({
      ok: true,
      revision: env.REVISION,
    }),
  );

  app.route(
    "/",
    createAuthRoutes({
      auth: authContext.auth,
      prisma: authContext.prisma,
      env,
      logger: log.child({ host: "auth" }),
    }),
  );

  app.use(
    "/api/*",
    sessionMiddleware(authContext.auth, log.child({ host: "session" })),
  );
  const aiLogger = log.child({ host: "ai" });
  const runtime = createAiRuntime({ env, logger: aiLogger });
  app.route("/api/ai", createAiRoutes(runtime));
  app.route(
    "/",
    createLanguagesRoutes({
      ai: runtime,
      env,
      logger: log.child({ host: "languages" }),
      auth: authContext.auth,
    }),
  );

  if (env.WEB_ROOT) app.get("*", createSpaHandler(env.WEB_ROOT));

  attachErrorHandlers(app);

  return app;
}
