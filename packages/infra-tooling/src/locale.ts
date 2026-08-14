import { NextRequest, NextResponse } from "next/server";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "./locale-constants";

// 单一真源在 ./locale-constants（零依赖、client-safe）；re-export 维持 `@lernu/infra-tooling/locale` 入口的既有公开面。
export { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "./locale-constants";

/**
 * 跨 app 共享的 locale 检测 + proxy cookie 逻辑。
 *
 * 曾是 4 个 app 各自复制的 proxy.ts，且已漂移出三种行为（learn-languages 仍用
 * 旧的 hasChinese 启发式，忽略 ug；learn-everything/learn-together 用前缀表）。
 * 此处以更完备的前缀表实现为单一真源，行为对所有 app 一致：
 * 按 Accept-Language 逐段做前缀匹配（ug 优先，避免两字母代码遮蔽）。
 *
 * 注意：前缀均为互不相同的两字母代码，任意 tag 最多匹配一个前缀，因此
 * supportedLocales 数组顺序即优先级顺序，与旧实现行为一致。
 */

export interface LocaleOptions {
  supportedLocales: readonly string[];
  defaultLocale: string;
}

/** 按前缀匹配 Accept-Language，未命中返回 defaultLocale。 */
export function detectLocale(
  acceptLanguage: string | null | undefined,
  options: LocaleOptions,
): string {
  const value = acceptLanguage ?? "";
  if (!value.trim()) return options.defaultLocale;
  const prefixOrder = options.supportedLocales.filter(
    (l) => l !== options.defaultLocale,
  );
  for (const part of value.split(",")) {
    const tag = part.trim().toLowerCase();
    for (const locale of prefixOrder) {
      const prefix = locale.split("-")[0].toLowerCase();
      if (tag.startsWith(prefix)) return locale;
    }
  }
  return options.defaultLocale;
}

/**
 * Next.js proxy 的 locale cookie 处理：已有合法 cookie 直接放行，否则按
 * Accept-Language 检测并写入 cookie（path=/、lax、一年）。
 */
export function handleLocaleProxy(
  request: NextRequest,
  options: LocaleOptions,
): NextResponse {
  const existing = request.cookies.get(LOCALE_COOKIE)?.value;
  if (
    existing &&
    (options.supportedLocales as readonly string[]).includes(existing)
  ) {
    return NextResponse.next();
  }

  const detected = detectLocale(
    request.headers.get("accept-language"),
    options,
  );
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(LOCALE_COOKIE, detected, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  return response;
}
