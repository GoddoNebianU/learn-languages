import type { Context, Next } from "hono";
import { serverEnv } from "../env";

/**
 * 内部服务鉴权：调用方（learn-languages）持 AI_SERVICE_SECRET 请求。
 * 用户认证仍由 learn-languages 完成，userId 经请求体传入。
 */
export async function authMiddleware(c: Context, next: Next) {
  const token = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || token !== serverEnv.AI_SERVICE_SECRET) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  await next();
}
