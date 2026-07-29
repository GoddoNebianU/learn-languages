"use client";
/* ==========================================================================
 * LanguageSwitcher — 语言切换器
 *
 * 与 learn-languages 的 cookie 方案不同：本项目用 URL [locale] 段路由，切换语言
 * 即把当前路径首段（/{locale}/）替换为目标 locale，再 router.push。
 * 母语名（中文 / English / …）始终来自 LOCALE_LABELS，与当前 locale 无关。
 *
 * 实现基于 design-system 的 Popover（而非 dropdown-menu）：dropdown-menu 模块
 * 存在未使用 import 的类型错误（design-system 包内既存问题，本仓库不可改），
 * Popover 是项目已在用、类型干净的等价原语。
 * ========================================================================== */
import { useState } from "react";
import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { Popover, PopoverAnchor, PopoverContent } from "@goddonebianu/design-system/popover";
import { LOCALE_LABELS, SUPPORTED_LOCALES, isLocale, type Locale } from "../config/i18n";

export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);

  function switchTo(next: Locale) {
    setOpen(false);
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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <IconButton
          shape="round"
          tone="muted"
          aria-label={t("switchLanguage")}
          title={t("switchLanguage")}
        >
          <Languages size={18} />
        </IconButton>
      </PopoverAnchor>
      <PopoverContent align="end" sideOffset={6} className="min-w-[10rem] p-1">
        {SUPPORTED_LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            onClick={() => switchTo(l)}
            data-active={l === locale}
            className="lang-switch__item"
          >
            {LOCALE_LABELS[l]}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
