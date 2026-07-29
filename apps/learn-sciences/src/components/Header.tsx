"use client";
/* ==========================================================================
 * Header.tsx — 顶栏
 * 入口按钮与高亮、是否隐藏汉堡/搜索，由当前路径首段决定。
 * 全宽页（公式手册 / 例题 / 主页）隐藏汉堡与搜索，避免误触发大纲
 * 抽屉遮罩盖住全宽主区。主题切换 + 语言切换始终显示。
 *
 * i18n：路径首段现在是 [locale]（如 /zh-CN/…），所以判断「是否大纲路径」需跳过
 * locale 段，看 segments[1] 是否为已知 subjectId。
 * ========================================================================== */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { SYLLABUS } from "../data/syllabus";
import { withLocale } from "../config/i18n";
import { SearchBox, type ChapterSearchEntry } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageSwitcher } from "./LanguageSwitcher";

const SUBJECT_IDS = new Set(SYLLABUS.map((s) => s.id));

interface HeaderProps {
  /** 全部章节正文索引，供 SearchBox 搜索（构建期内联，由 AppShell 从 layout 注入） */
  chaptersIndex: ChapterSearchEntry[];
}

export function Header({ chaptersIndex }: HeaderProps) {
  const pathname = usePathname() ?? "/";
  const locale = useLocale();
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const openSidebar = useSyllabusStore((s) => s.openSidebar);
  // 跳过 /{locale}/ 前缀后的首段判断大纲路径
  const seg = pathname.replace(/^\/+/, "").split("/")[1] ?? "";
  const hideChrome = !SUBJECT_IDS.has(seg);

  return (
    <header className="header">
      {!hideChrome && (
        <IconButton
          shape="round"
          tone="muted"
          onClick={openSidebar}
          aria-label={tCommon("openMenu")}
          className="header__menu-btn"
        >
          <Menu size={20} />
        </IconButton>
      )}

      <Link href={withLocale(locale, "/")} className="header__brand">
        <div className="header__logo">L</div>
        <div className="header__title">
          {t("brand")}
          <small>{t("brandSubtitle")}</small>
        </div>
      </Link>

      <div className="header__tools">
        {!hideChrome && <SearchBox chaptersIndex={chaptersIndex} />}
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  );
}
