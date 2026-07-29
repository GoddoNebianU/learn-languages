import { redirect } from "next/navigation";
import { DEFAULT_LOCALE } from "@/config/i18n";

/**
 * `/` 重定向到默认 locale。
 *
 * 静态导出下 next/navigation 的 redirect() 会产出一个带 meta refresh 的静态 HTML
 * （/ → /{DEFAULT_LOCALE}/），由静态主机或 CDN 直接处理，无需 edge runtime。
 */
export default function RootPage() {
  redirect(`/${DEFAULT_LOCALE}`);
}
