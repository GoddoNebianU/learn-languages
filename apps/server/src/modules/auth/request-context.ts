import type { AuthInstance } from "./auth";
import type { AiRuntime } from "../ai/services";
import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  userId?: string | null;
  auth?: AuthInstance;
  ai?: AiRuntime;
  headers: Headers;
  ip: string | null;
  userAgent: string | null;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(
  context: RequestContext,
  fn: () => T,
): T {
  return storage.run(context, fn);
}

export function getRequestContext(): RequestContext | null {
  return storage.getStore() ?? null;
}

export function resolveRequestIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return (
    headers.get("cf-connecting-ip") ||
    (first && first.length > 0 ? first : null) ||
    headers.get("x-real-ip") ||
    null
  );
}

export function getRequestIp(): string | null {
  return getRequestContext()?.ip ?? null;
}
