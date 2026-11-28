import { Hono } from "hono";
import type { PrismaClient } from "@generated/auth/client";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";
import type { AuthInstance } from "@/modules/auth/auth";
import { createAuthRoutes } from "@/modules/auth/routes";
import { sessionMiddleware } from "@/modules/auth/session";
import { createSpaHandler } from "@/web/static";

export interface HostDeps {
  env: ServerEnv;
  logger: Logger;
  auth: AuthInstance;
  prisma: PrismaClient;
  webRoot?: string;
}

/**
 * lernu.cc 根域：登录网关（better-auth 宿主 + auth schema DDL 所有者）。
 * 页面由 apps/web-lernu 提供。
 */
export function createLernuApp({
  env,
  logger,
  auth,
  prisma,
  webRoot,
}: HostDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", sessionMiddleware(auth, logger));
  app.route(
    "/",
    createAuthRoutes({
      auth,
      prisma,
      env,
      logger,
    }),
  );

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "lernu-auth",
      environment: env.NODE_ENV,
    }),
  );

  if (webRoot) app.get("*", createSpaHandler(webRoot));

  return app;
}
