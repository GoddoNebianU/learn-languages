import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/config/i18n";

function detectLocale(acceptLanguage: string): string {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const parts = acceptLanguage.split(",").map((p) => p.trim().toLowerCase());
  const lang = parts.find((p) => p.startsWith("fr"))
    ? "fr-FR"
    : parts.find((p) => p.startsWith("es"))
      ? "es-ES"
      : parts.find((p) => p.startsWith("it"))
        ? "it-IT"
        : parts.find((p) => p.startsWith("de"))
          ? "de-DE"
          : parts.find((p) => p.startsWith("ug"))
            ? "ug-CN"
            : parts.find((p) => p.startsWith("eo"))
              ? "eo"
              : parts.find((p) => p.startsWith("zh"))
                ? "zh-CN"
                : DEFAULT_LOCALE;
  return lang;
}

export function proxy(request: NextRequest) {
  const existing = request.cookies.get("locale")?.value;
  if (existing && (SUPPORTED_LOCALES as readonly string[]).includes(existing)) {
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
