/**
 * Shared helpers for API route handlers (src/app/api/v1/).
 *
 * Eliminates ~60 instances of repeated boilerplate:
 *   - getApiUserId + 401 check
 *   - parseInt param + 400 check
 *   - request.json + Zod safeParse + 400 check
 *   - 403 Forbidden response
 *   - 404 Not Found response
 *   - 500 Internal Error response from action result
 *
 * All helpers log security/business events through the project logger:
 *   - 401/403 → warn (access-control events worth auditing)
 *   - 400/404 → debug (client errors, high volume)
 *   - 500     → error (service failures need investigation)
 * Use withApiRoute() to additionally catch unhandled exceptions in a handler.
 */

import { NextRequest, NextResponse } from "next/server";
import type z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";
import { createLogger } from "@/lib/logger";
import { errorMessage } from "@/lib/errors";

const log = createLogger("api");

/** Extract API-key-authenticated userId or return 401. */
export async function requireAuth(
  request: NextRequest,
): Promise<string | NextResponse> {
  const userId = await getApiUserId(request);
  if (!userId) {
    log.debug("401 Unauthorized", { path: request.nextUrl?.pathname });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return userId;
}

/** Parse a numeric path param or return 400. */
export async function parseIdParam(
  params: Promise<{ id: string }>,
  label = "ID",
): Promise<number | NextResponse> {
  const { id } = await params;
  const numId = parseInt(id, 10);
  if (isNaN(numId)) {
    log.debug("400 Invalid id param", { label, id });
    return NextResponse.json(
      { error: `Invalid ${label}` },
      { status: 400 },
    );
  }
  return numId;
}

/** Parse and validate the request body with a Zod schema or return 400. */
export async function parseBody<S extends z.ZodType>(
  request: NextRequest,
  schema: S,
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
      { status: 400 },
    );
  }
  return parsed.data;
}

/** Return a 403 Forbidden response. */
export function forbidden(message = "Forbidden"): NextResponse {
  log.warn("403 Forbidden", { message });
  return NextResponse.json({ error: message }, { status: 403 });
}

/** Return a 404 Not Found response. */
export function notFound(message = "Not found"): NextResponse {
  log.debug("404 Not Found", { message });
  return NextResponse.json({ error: message }, { status: 404 });
}

/**
 * If the action result is unsuccessful, return a 500 response.
 * Otherwise returns null so the caller can continue.
 */
export function actionError(
  result: { success: boolean; message: string },
): NextResponse | null {
  if (!result.success) {
    log.error("500 Service action failed", { message: result.message });
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return null;
}

/** Route handler context carrying the dynamic params promise. */
type RouteContext<T extends Record<string, string>> = { params: Promise<T> };

/**
 * Wrap an API route handler so any unhandled exception is logged (with path
 * and error) and returned as a clean 500 instead of crashing the request.
 *
 *   export const GET = withApiRoute(async (request, { params }) => {
 *     ...
 *   }, "GET /api/v1/decks/[id]");
 */
export function withApiRoute<T extends Record<string, string> = Record<string, string>>(
  handler: (request: NextRequest, context: RouteContext<T>) => Promise<NextResponse>,
  label: string,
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
