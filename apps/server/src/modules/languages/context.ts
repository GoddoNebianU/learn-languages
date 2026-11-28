import { AsyncLocalStorage } from "node:async_hooks";
import { createMiddleware } from "hono/factory";
import type { AppVariables } from "@/types";
import {
  resolveRequestIp,
  runWithRequestContext,
} from "@/modules/auth/request-context";

export interface LanguageContext {
  userId: string | null;
  headers: Headers;
  ip: string | null;
  userAgent: string | null;
}

const storage = new AsyncLocalStorage<LanguageContext>();

export function runWithLanguageContext<T>(
  context: LanguageContext,
  fn: () => T,
): T {
  return storage.run(context, fn);
}

export function getLanguageContext(): LanguageContext | null {
  return storage.getStore() ?? null;
}

/** 当前请求用户；匿名返回 null。 */
export async function getCurrentUserId(): Promise<string | null> {
  return storage.getStore()?.userId ?? null;
}

export function getRequestHeaders(): Headers {
  return storage.getStore()?.headers ?? new Headers();
}

export function getRequestIp(): string | null {
  return storage.getStore()?.ip ?? null;
}

export function getRequestUserAgent(): string | null {
  return storage.getStore()?.userAgent ?? null;
}

/**
 * sessionMiddleware 之后运行：把 `c.get("userId")` 与请求元数据放进 ALS，
 * 同时填充 server 级 request-context，供 `logActivity` 读取 IP/UA。
 */
export function languageContextMiddleware() {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const headers = c.req.raw.headers;
    const context: LanguageContext = {
      userId: c.get("userId") ?? null,
      headers,
      ip: resolveRequestIp(headers),
      userAgent: headers.get("user-agent"),
    };

    await runWithRequestContext(
      { headers, ip: context.ip, userAgent: context.userAgent },
      () => runWithLanguageContext(context, () => next()),
    );
  });
}
