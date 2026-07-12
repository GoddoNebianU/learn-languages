import { NextRequest, NextResponse } from "next/server";

const SUPPORTED_LOCALES = ["en-US", "zh-CN", "ug-CN", "eo"];
const DEFAULT_LOCALE = "en-US";

function detectLocale(acceptLanguage: string): string {
  if (!acceptLanguage) return DEFAULT_LOCALE;

  const requested = acceptLanguage
    .split(",")
    .map((part) => {
      const [lang, q] = part.trim().split(";q=");
      return { lang: lang.trim(), q: q ? Number.parseFloat(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { lang } of requested) {
    if (SUPPORTED_LOCALES.includes(lang)) return lang;
    const primary = lang.split("-")[0];
    const match = SUPPORTED_LOCALES.find((l) => l.split("-")[0] === primary);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

export function proxy(request: NextRequest) {
  const existing = request.cookies.get("locale")?.value;
  if (existing && SUPPORTED_LOCALES.includes(existing)) {
    return NextResponse.next();
  }

  const detected = detectLocale(request.headers.get("accept-language") ?? "");
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set("locale", detected, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
