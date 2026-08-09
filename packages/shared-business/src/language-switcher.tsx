"use client";
/* ==========================================================================
 * language-switcher.tsx — lernu.cc 各 app 共享的 8 语言下拉选择器
 *
 * 两种路由变体（5 个 app 原始 LanguageSettings 唯一的结构性差异轴）：
 *   - "cookie"      : learn-everything / learn-languages / learn-music /
 *                     learn-together（基于 cookie 的 locale，无 URL 段）。
 *                     切换 = 写入 `locale` cookie + reload。
 *   - "url-segment" : learn-sciences（URL [locale] 段，静态导出）。
 *                     切换 = 替换首个 URL 段 + router.push。
 *
 * 经 `useTranslations("shared.LanguageSwitcher")` 读取 aria-label（D19——
 * 与 design-system 不同，shared-business 允许耦合 next-intl）。
 *
 * 全部 8 个 locale 固化在 SUPPORTED_LOCALES + LOCALE_LABELS 中（这是 Metis
 * 与 Oracle 在全部 5 个 app 上验证过的不变量；各 app 的 config/i18n 文件描述
 * 的是同一集合）。
 * ========================================================================== */
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@goddonebianu/design-system/dropdown-menu";
import { navbarIconButtonClassName } from "@goddonebianu/design-system/navbar";

/** 每个 lernu.cc app 都服务的 8 个 locale。保持为 readonly 元组，使消费端
 * 可以收窄，但类型仍可赋给 `string`。 */
export const SUPPORTED_LOCALES = [
  "en-US",
  "zh-CN",
  "ug-CN",
  "eo",
  "fr-FR",
  "es-ES",
  "it-IT",
  "de-DE",
] as const;

/** 原生名称标签。无论当前 locale 为何，下拉菜单始终显示原生名称
 * （语言选择器的标准约定）。 */
export const LOCALE_LABELS: Record<(typeof SUPPORTED_LOCALES)[number], string> =
  {
    "en-US": "English",
    "zh-CN": "中文",
    "ug-CN": "ئۇيغۇرچە",
    eo: "Esperanto",
    "fr-FR": "Français",
    "es-ES": "Español",
    "it-IT": "Italiano",
    "de-DE": "Deutsch",
  };

/** 收窄守卫——当消费端交给我们一个运行时 string 时很有用。 */
export function isSupportedLocale(value: string): boolean {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export interface LanguageSwitcherProps {
  /**
   * "cookie"      — 写入 `locale` cookie + window.location.reload()
   *                 （基于 cookie 的 app：learn-everything / -languages /
   *                 -music / -together）。
   * "url-segment" — 替换首个 URL 段（[locale]）+ router.push
   *                 （静态导出的 app：learn-sciences）。
   */
  variant: "cookie" | "url-segment";
}

export function LanguageSwitcher({ variant }: LanguageSwitcherProps) {
  if (variant === "url-segment") {
    return <UrlSegmentLanguageSwitcher />;
  }
  return <CookieLanguageSwitcher />;
}

/* -------------------------------------------------------------------------- */
/* cookie 变体                                                                */
/* -------------------------------------------------------------------------- */

function CookieLanguageSwitcher() {
  const t = useTranslations("shared.LanguageSwitcher");
  // pendingLocale 保存用户刚选中的 locale；实际的 cookie 写入 + reload
  // 发生在 useEffect 中，以遵守 SSR 安全（渲染期间不访问 document）。这与
  // 4 个基于 cookie 的 app 共享的、字节级一致的原始实现保持一致。
  const [pendingLocale, setPendingLocale] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingLocale) return;
    document.cookie = `locale=${pendingLocale}; path=/; max-age=31536000; SameSite=Lax${
      window.location.protocol === "https:" ? "; Secure" : ""
    }`;
    window.location.reload();
  }, [pendingLocale]);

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
        {SUPPORTED_LOCALES.map((code) => (
          <DropdownMenuItem key={code} onClick={() => setPendingLocale(code)}>
            {LOCALE_LABELS[code]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* -------------------------------------------------------------------------- */
/* url-segment 变体                                                           */
/* -------------------------------------------------------------------------- */

function UrlSegmentLanguageSwitcher() {
  const t = useTranslations("shared.LanguageSwitcher");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  function switchTo(next: (typeof SUPPORTED_LOCALES)[number]) {
    if (next === locale) return;
    // pathname形如 "/zh-CN/zikong/01" → ["", "zh-CN", "zikong", "01"].
    // 替换 [locale] 段（segments[1]）并 router.push 结果。
    const segments = pathname.split("/");
    if (segments.length > 1 && isSupportedLocale(segments[1])) {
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
        {SUPPORTED_LOCALES.map((code) => (
          <DropdownMenuItem
            key={code}
            lang={code}
            data-active={code === locale}
            onClick={() => switchTo(code)}
          >
            {LOCALE_LABELS[code]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
