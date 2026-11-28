import type { Context } from "hono";
import type { ZodType } from "zod";
import { AppError } from "@/lib/errors";
import type { AppVariables } from "@/types";

type AppContext = Context<{ Variables: AppVariables }>;

export async function parseJson<T>(
  c: AppContext,
  schema: ZodType<T>,
): Promise<T> {
  const body = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(
      "BAD_REQUEST",
      "Invalid request body",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

export function parseQuery<T>(c: AppContext, schema: ZodType<T>): T {
  const raw = Object.fromEntries(new URL(c.req.url).searchParams);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(
      "BAD_REQUEST",
      "Invalid query parameters",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

export function parseIdParam(c: AppContext, name = "id"): number {
  const raw = c.req.param(name);
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("BAD_REQUEST", `Invalid ${name}`);
  }
  return id;
}

export function optionalUserId(c: AppContext): string | null {
  return c.get("userId");
}

export function requireUserId(c: AppContext): string {
  const userId = c.get("userId");
  if (!userId) throw new AppError("UNAUTHORIZED", "Authentication required");
  return userId;
}
