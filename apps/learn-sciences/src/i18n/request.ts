/* ==========================================================================
 * request.ts — next-intl 请求级配置（locale + messages 解析）
 *
 * 静态导出关键：locale 取自 URL `[locale]` 段（requestLocale），而非 cookie。
 * generateStaticParams 在构建期为每个 locale 预渲染，requestLocale 此时是已知
 * 常量，因此 import(`../../messages/${locale}.json`) 会被静态分析进各 locale
 * 的产物里。
 * ========================================================================== */
import { getRequestConfig } from "next-intl/server";
import { getSharedMessages } from "@lernu/shared-business/messages";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/config/i18n";

export { isLocale };

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale: Locale = requested && isLocale(requested) ? requested : DEFAULT_LOCALE;
  const appMessages = (await import(`../../messages/${locale}.json`)).default;
  return {
    locale,
    messages: { ...appMessages, shared: await getSharedMessages(locale) },
  };
});
