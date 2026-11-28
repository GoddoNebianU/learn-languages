import { Hono } from "hono";
import type { ServerEnv } from "@/env";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";
import { createSpaHandler } from "@/web/static";

export interface HostDeps {
  env: ServerEnv;
  logger: Logger;
  webRoot?: string;
}

/** music.lernu.cc：音乐学习站点 API 与静态/SSR 宿主。 */
export function createMusicApp({
  env,
  logger,
  webRoot,
}: HostDeps): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "lernu-music",
      environment: env.NODE_ENV,
    }),
  );

  if (webRoot) app.get("*", createSpaHandler(webRoot));

  logger.debug("music app composed");
  return app;
}
