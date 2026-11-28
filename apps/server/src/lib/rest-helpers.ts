import type { Context, Env } from "hono";
import type { ZodType } from "zod";

/**
 * 解析路径参数 `id`；非法时返回与旧路由一致的 400 JSON 响应。
 * `name` 用于错误消息（例如 "deck ID"）。
 */
export function parseRestId<E extends Env>(
  c: Context<E>,
  name = "id",
): number | Response {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: `Invalid ${name}` }, 400);
  }
  return id;
}

/**
 * 解析 JSON 请求体；无效时返回与旧路由一致的 400 JSON 响应。
 */
export async function parseRestBody<E extends Env, T>(
  c: Context<E>,
  schema: ZodType<T>,
): Promise<T | Response> {
  const body = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      400,
    );
  }
  return parsed.data;
}
