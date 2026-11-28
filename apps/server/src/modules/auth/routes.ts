import { Hono } from "hono";
import { z } from "zod";
import type { PrismaClient } from "@generated/auth/client";
import { AppError, errorMessage } from "@/lib/errors";
import type { Logger } from "@/lib/logger";
import type { ServerEnv } from "@/env";
import type { AppVariables } from "@/types";
import type { AuthInstance } from "./auth";
import { AUTH_EVENT_ACTIONS, recordAuthEvent } from "./events";
import { resolveRequestIp, runWithRequestContext } from "./request-context";

export interface AuthRoutesDeps {
  auth: AuthInstance;
  prisma: PrismaClient;
  env: ServerEnv;
  logger: Logger;
}

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

function withRequestContext<T>(
  c: { req: { raw: Request } },
  fn: () => Promise<T> | T,
): Promise<T> | T {
  const headers = c.req.raw.headers;
  return runWithRequestContext(
    {
      headers,
      ip: resolveRequestIp(headers),
      userAgent: headers.get("user-agent"),
    },
    fn,
  );
}

export function createAuthRoutes({
  auth,
  prisma,
  env,
  logger,
}: AuthRoutesDeps) {
  const app = new Hono<{ Variables: AppVariables }>();

  // better-auth 的 HTTP 处理器（signup/login/verify/reset/logout 等）。
  app.all("/api/auth/*", (c) =>
    withRequestContext(c, () => auth.handler(c.req.raw)),
  );

  app.get("/api/session", (c) =>
    withRequestContext(c, async () => {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      return c.json({
        user: session?.user ?? null,
        session: session?.session ?? null,
      });
    }),
  );

  // 登出必须由宿主执行：子域无法清除父域 `.lernu.cc` cookie（RFC 6265）。
  app.post("/api/logout", (c) =>
    withRequestContext(c, async () => {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      const response = await auth.api.signOut({
        headers: c.req.raw.headers,
        asResponse: true,
      });

      if (session?.user.id) {
        await recordAuthEvent(prisma, {
          userId: session.user.id,
          action: AUTH_EVENT_ACTIONS.LOGOUT,
          entityType: "session",
          entityId: session.session.id,
        });
      }

      return response;
    }),
  );

  app.post("/api/forgot-password", (c) =>
    withRequestContext(c, async () => {
      const body = await c.req.json().catch(() => null);
      const parsed = forgotPasswordSchema.safeParse(body);
      if (!parsed.success) {
        throw new AppError("BAD_REQUEST", "A valid email is required");
      }

      try {
        await auth.api.requestPasswordReset({
          body: {
            email: parsed.data.email,
            redirectTo: `${env.BETTER_AUTH_URL}/reset-password`,
          },
        });
        await recordAuthEvent(prisma, {
          userId: null,
          action: AUTH_EVENT_ACTIONS.PASSWORD_RESET_REQUEST,
          entityType: "user",
          metadata: { email: parsed.data.email },
        });
      } catch (error) {
        logger.error("password reset request failed", {
          error: errorMessage(error),
        });
      }

      // 始终返回成功，避免枚举邮箱是否存在。
      return c.json({ ok: true });
    }),
  );

  return app;
}
