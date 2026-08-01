import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/config/i18n";
import { getSharedMessages } from "@lernu/shared-business/messages";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

export default getRequestConfig(async () => {
  const store = await cookies();
  const locale = (() => {
    const locale = store.get("locale")?.value ?? DEFAULT_LOCALE;
    if (!SUPPORTED_LOCALES.includes(locale as (typeof SUPPORTED_LOCALES)[number]))
      return DEFAULT_LOCALE;
    return locale;
  })();

  const appMessages = (await import(`../../messages/${locale}.json`)).default;
  return {
    locale,
    messages: { ...appMessages, shared: await getSharedMessages(locale) },
  };
});
