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
 */

import { NextRequest, NextResponse } from "next/server";
import type z from "zod";
import { getApiUserId } from "@/lib/auth/api-auth";

/** Extract API-key-authenticated userId or return 401. */
export async function requireAuth(
  request: NextRequest,
): Promise<string | NextResponse> {
  const userId = await getApiUserId(request);
  if (!userId) {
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
    return NextResponse.json(
      { error: "Invalid request body", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  return parsed.data;
}

/** Return a 403 Forbidden response. */
export function forbidden(message = "Forbidden"): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

/** Return a 404 Not Found response. */
export function notFound(message = "Not found"): NextResponse {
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
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return null;
}
