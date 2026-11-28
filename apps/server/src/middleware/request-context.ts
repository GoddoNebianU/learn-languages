import { createMiddleware } from "hono/factory";
import type { Logger } from "@/lib/logger";
import type { AppVariables } from "@/types";

/**
 * 为每个请求生成/透传 request id，并挂载带 requestId 的子 logger。
 * 之后的路由与错误处理都用 c.get("logger")，避免全局单例。
 */
export function requestContext(logger: Logger) {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const requestId = c.req.header("x-request-id") || crypto.randomUUID();
    c.set("requestId", requestId);
    c.set("logger", logger.child({ requestId }));
    c.set("userId", null);
    c.header("x-request-id", requestId);
    await next();
  });
}
