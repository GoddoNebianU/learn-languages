import { createMiddleware } from "hono/factory";
import type { AuthInstance } from "./auth";
import { errorMessage } from "@/lib/errors";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";

/**
 * 读取 `.lernu.cc` 共享 session cookie，并挂到请求 context。
 * 读失败（DB/auth 抖动）时降级为未登录，不抛错——公开页面仍可访问。
 */
export function sessionMiddleware(auth: AuthInstance, logger: Logger) {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    try {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      c.set("userId", session?.user.id ?? null);
    } catch (error) {
      logger.warn("failed to read session", { error: errorMessage(error) });
      c.set("userId", null);
    }
    await next();
  });
}
