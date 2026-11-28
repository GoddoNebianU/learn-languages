import { Hono } from "hono";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";
import type { AuthInstance } from "@/modules/auth/auth";
import { sessionMiddleware } from "@/modules/auth/session";
import { createAiRoutes } from "@/modules/ai/routes";
import { createLanguagesRoutes } from "@/modules/languages/routes";
import { createSpaHandler } from "@/web/static";

export interface HostDeps {
  env: ServerEnv;
  logger: Logger;
  auth: AuthInstance;
  webRoot?: string;
}

/** lang.lernu.cc：语言学习站点 API 与 SPA 宿主。 */
export function createLangApp({
  env,
  logger,
  auth,
  webRoot,
}: HostDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", sessionMiddleware(auth, logger));

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "lernu-languages",
      environment: env.NODE_ENV,
    }),
  );

  app.get("/api/session", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    return c.json({
      user: session?.user ?? null,
      session: session?.session ?? null,
    });
  });

  app.route("/api/ai", createAiRoutes({ env, logger }));
  app.route("/", createLanguagesRoutes({ env, logger, auth }));

  if (webRoot) app.get("*", createSpaHandler(webRoot));

  logger.debug("languages app composed");
  return app;
}
