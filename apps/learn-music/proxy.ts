import { NextRequest } from "next/server";
import { handleLocaleProxy } from "@lernu/infra-tooling/locale";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/config/i18n";

export function proxy(request: NextRequest) {
  return handleLocaleProxy(request, {
    supportedLocales: SUPPORTED_LOCALES,
    defaultLocale: DEFAULT_LOCALE,
  });
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
