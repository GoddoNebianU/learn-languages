"use client";
/* ==========================================================================
 * ChapterList.tsx — 侧边栏章节列表
 * 渲染某科目的章节项（章号 + 标题 + 题型徽标）。
 * 迁移自 legacy/js/sidebar.js 的 renderList。
 *
 * i18n：链接 href 需带 locale 前缀。
 * ========================================================================== */
import Link from "next/link";
import { useLocale } from "next-intl";
import type { Chapter } from "../data/types";
import { withLocale } from "../config/i18n";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { Stars, Badges } from "./chapter-meta";

interface ChapterListProps {
  subjectId: string;
  chapters: Chapter[];
  activeChapterId: string | null;
}

export function ChapterList({ subjectId, chapters, activeChapterId }: ChapterListProps) {
  const locale = useLocale();
  const closeSidebar = useSyllabusStore((s) => s.closeSidebar);

  return (
    <>
      {chapters.map((c) => {
        const active = c.id === activeChapterId;
        return (
          <Link
            key={c.id}
            href={withLocale(locale, `/${subjectId}/${c.id}`)}
            className="chapter"
            data-subject={subjectId}
            data-chapter={c.id}
            data-active={active}
            onClick={closeSidebar}
          >
            <span className="chapter__num">{c.id}</span>
            <span className="chapter__body">
              <span className="chapter__title">{c.title}</span>
              <span className="chapter__meta">
                <Stars n={c.importance} />
                <Badges topics={c.topics} />
              </span>
            </span>
          </Link>
        );
      })}
    </>
  );
}
