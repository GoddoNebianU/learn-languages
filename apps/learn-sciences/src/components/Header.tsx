"use client";
/* ==========================================================================
 * Header.tsx — 统一顶栏（learn-languages 风格）
 *
 * 消费 @goddonebianu/design-system/navbar 共享原语（NavbarBar +
 * navLinkClassName + navbarIconButtonClassName），退役旧 .header* BEM CSS。
 *
 * 内容：brand（logo "L" + 标题 + 副标题，回首页）+ LanguageSettings（URL 段版）
 * + 移动端汉堡（仅大纲路径，开 Sidebar 章节抽屉，max-sidebar 断点对齐 900px）。
 *
 * 相比旧 Header 的差异：
 *   - 移除 ThemeToggle（暗模式 store 保留，navbar 不放入口，对齐 learn-languages）
 *   - SearchBox 移入 Sidebar（章节搜索贴近章节列表，navbar 保持极简）
 *   - 无 auth / session / UserLink（本项目无认证）
 *
 * grid-area:header 让 NavbarBar 落入 .app 网格的 header 区；sticky top-0
 * 替代旧 .header 的 position:sticky（z-40 = --z-header）。
 * ========================================================================== */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { cn } from "@goddonebianu/design-system/cn";
import {
  NavbarBar,
  navLinkClassName,
  navbarIconButtonClassName,
} from "@goddonebianu/design-system/navbar";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { SYLLABUS } from "../data/syllabus";
import { withLocale } from "../config/i18n";
import { LanguageSettings } from "./LanguageSettings";

const SUBJECT_IDS = new Set(SYLLABUS.map((s) => s.id));

export function Header() {
  const pathname = usePathname() ?? "/";
  const locale = useLocale();
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const openSidebar = useSyllabusStore((s) => s.openSidebar);
  // 跳过 /{locale}/ 前缀后的首段判断大纲路径
  const seg = pathname.replace(/^\/+/, "").split("/")[1] ?? "";
  const onSyllabus = SUBJECT_IDS.has(seg);

  return (
    <NavbarBar className="sticky top-0 z-40 [grid-area:header]">
      <Link href={withLocale(locale, "/")} className={navLinkClassName}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white/15 text-base font-extrabold">
          L
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-bold">{t("brand")}</span>
          <span className="hidden text-[0.6875rem] font-medium text-white/70 sm:block">
            {t("brandSubtitle")}
          </span>
        </span>
      </Link>

      <div className="flex items-center gap-0.5">
        {onSyllabus && (
          // hidden 默认；max-sidebar:flex（<=899px，Sidebar 变抽屉时）才显示，
          // 与 .app 网格 @media(max-width:900px) 抽屉断点对齐（--breakpoint-sidebar）。
          <button
            type="button"
            className={cn(navbarIconButtonClassName, "hidden max-sidebar:flex")}
            onClick={openSidebar}
            aria-label={tCommon("openMenu")}
          >
            <Menu size={24} />
          </button>
        )}
        <LanguageSettings />
      </div>
    </NavbarBar>
  );
}
