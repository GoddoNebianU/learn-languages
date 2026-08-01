"use client";
/* ==========================================================================
 * LanguageSettings — 语言切换器（URL [locale] 段路由版）
 *
 * 与 learn-languages 的 cookie 方案不同：本项目是静态导出（output: "export"），
 * next-intl 用 URL [locale] 段路由（generateStaticParams 枚举 8 语言）。
 * 切换语言 = 替换当前 pathname 首段（/{locale}/）为目标 locale 再 router.push，
 * 不写 cookie、不 reload。母语名（中文 / English / …）来自 LOCALE_LABELS。
 *
 * 结构对齐 learn-languages 的 LanguageSettings：dropdown-menu +
 * navbarIconButtonClassName + Languages 图标（白字navbar内）。
 * ========================================================================== */
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";
import { LOCALE_LABELS, SUPPORTED_LOCALES, isLocale, type Locale } from "../config/i18n";

export function LanguageSettings() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const t = useTranslations("common");

  function switchTo(next: Locale) {
    if (next === locale) return;
    // pathname 形如 "/zh-CN/zikong/01" → ["", "zh-CN", "zikong", "01"]
    const segments = pathname.split("/");
    if (segments.length > 1 && isLocale(segments[1])) {
      segments[1] = next;
      router.push(segments.join("/") || `/${next}`);
    } else {
      router.push(`/${next}`);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={navbarIconButtonClassName}
          aria-label={t("switchLanguage")}
        >
          <Languages size={20} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {SUPPORTED_LOCALES.map((l) => (
          <DropdownMenuItem key={l} lang={l} data-active={l === locale} onClick={() => switchTo(l)}>
            {LOCALE_LABELS[l]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
