/**
 * API 路由处理器（src/app/api/v1/）的共享辅助函数。
 *
 * 消除约 60 处重复样板：
 *   - getApiUserId + 401 检查
 *   - parseInt 参数 + 400 检查
 *   - request.json + Zod safeParse + 400 检查
 *   - 403 Forbidden 响应
 *   - 404 Not Found 响应
 *   - 由 action 结果生成 500 Internal Error 响应
 *
 * 所有辅助函数通过项目 logger 记录安全 / 业务事件：
 *   - 401/403 → warn（值得审计的访问控制事件）
 *   - 400/404 → debug（客户端错误，量大）
 *   - 500     → error（需要排查的服务故障）
 * 用 withApiRoute() 可额外捕获处理器中未处理的异常。
 */

import { NextRequest, NextResponse } from "next/server";
import type z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";

const log = createLogger("api");

/** 提取经 API 密钥认证的 userId，否则返回 401。 */
export async function requireAuth(request: NextRequest): Promise<string | NextResponse> {
  const userId = await getApiUserId(request);
  if (!userId) {
    log.debug("401 Unauthorized", { path: request.nextUrl?.pathname });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return userId;
}

/** 解析数字路径参数，否则返回 400。 */
export async function parseIdParam(
  params: Promise<{ id: string }>,
  label = "ID"
): Promise<number | NextResponse> {
  const { id } = await params;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) {
    log.debug("400 Invalid id param", { label, id });
    return NextResponse.json({ error: `Invalid ${label}` }, { status: 400 });
  }
  return numId;
}

/** 用 Zod schema 解析并校验请求体，否则返回 400。 */
export async function parseBody<S extends z.ZodType>(
  request: NextRequest,
  schema: S
): Promise<z.infer<S> | NextResponse> {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    log.debug("400 Invalid request body", {
      path: request.nextUrl?.pathname,
      issues: parsed.error.issues.map((i) => i.path.join(".")),
    });
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  return parsed.data;
}

/** 返回 403 Forbidden 响应。 */
export function forbidden(message = "Forbidden"): NextResponse {
  log.warn("403 Forbidden", { message });
  return NextResponse.json({ error: message }, { status: 403 });
}

/** 返回 404 Not Found 响应。 */
export function notFound(message = "Not found"): NextResponse {
  log.debug("404 Not Found", { message });
  return NextResponse.json({ error: message }, { status: 404 });
}

/**
 * 若 action 结果不成功，则返回 500 响应；否则返回 null，让调用方继续。
 */
export function actionError(result: { success: boolean; message: string }): NextResponse | null {
  if (!result.success) {
    log.error("500 Service action failed", { message: result.message });
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return null;
}

/** 携带动态 params promise 的路由处理器上下文。 */
type RouteContext<T extends Record<string, string>> = { params: Promise<T> };

/**
 * 包裹 API 路由处理器，使任何未处理的异常都被记录（含路径和错误）并以干净的 500
 * 返回，而不是让请求崩溃。
 *
 *   export const GET = withApiRoute(async (request, { params }) => {
 *     ...
 *   }, "GET /api/v1/decks/[id]");
 */
export function withApiRoute<T extends Record<string, string> = Record<string, string>>(
  handler: (request: NextRequest, context: RouteContext<T>) => Promise<NextResponse>,
  label: string
): (request: NextRequest, context: RouteContext<T>) => Promise<NextResponse> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (e) {
      log.error(`${label} unhandled error`, {
        path: request.nextUrl?.pathname,
        error: errorMessage(e),
      });
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  };
}
