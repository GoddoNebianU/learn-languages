"use client";
/* ==========================================================================
 * Header.tsx — 顶栏
 * 入口按钮与高亮、是否隐藏汉堡/搜索，由当前路径首段决定。
 * 全宽页（公式手册 / 背记 / 例题 / 统计 / 主页）隐藏汉堡与搜索，避免误触发大纲
 * 抽屉遮罩盖住全宽主区。统计与主题切换始终显示。
 *
 * 迁移自 react-router-dom：useLocation → next/navigation usePathname，
 * Link → next/link。原 FULL_WIDTH_SEGMENTS 来自 app-pages 注册表，现文件系统
 * 路由下不再有该注册表——这里改为「只有 /:subjectId/:chapterId 大纲路径才
 * 显示侧栏抽屉触发器」的等价判断（SUBJECT_IDS 来自 syllabus）。
 * ========================================================================== */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Menu } from "lucide-react";
import { Button } from "@goddonebianu/design-system/button";
import { IconButton } from "@goddonebianu/design-system/icon-button";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { SYLLABUS } from "../data/syllabus";
import { SearchBox, type ChapterSearchEntry } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";

const SUBJECT_IDS = new Set(SYLLABUS.map((s) => s.id));

interface HeaderProps {
  /** 全部章节正文索引，供 SearchBox 搜索（构建期内联，由 AppShell 从 layout 注入） */
  chaptersIndex: ChapterSearchEntry[];
}

export function Header({ chaptersIndex }: HeaderProps) {
  const pathname = usePathname() ?? "/";
  const openSidebar = useSyllabusStore((s) => s.openSidebar);
  const seg = pathname.replace(/^\/+/, "").split("/")[0];
  const hideChrome = !SUBJECT_IDS.has(seg);

  return (
    <header className="header">
      {!hideChrome && (
        <IconButton
          shape="round"
          tone="muted"
          onClick={openSidebar}
          aria-label="打开菜单"
          className="header__menu-btn"
        >
          <Menu size={20} />
        </IconButton>
      )}

      <Link href="/" className="header__brand">
        <div className="header__logo">L</div>
        <div className="header__title">
          Learn Sciences
          <small>考纲手册</small>
        </div>
      </Link>

      <div className="header__tools">
        {!hideChrome && <SearchBox chaptersIndex={chaptersIndex} />}

        <Button asChild variant="ghost" size="icon" title="复习统计" aria-label="查看复习统计">
          <Link href="/stats">
            <BarChart3 size={20} />
          </Link>
        </Button>

        <ThemeToggle />
      </div>
    </header>
  );
}
