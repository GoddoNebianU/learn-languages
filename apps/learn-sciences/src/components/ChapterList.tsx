"use client";
/* ==========================================================================
 * ChapterList.tsx — 侧边栏章节列表
 * 渲染某科目的章节项（章号 + 标题 + 题型徽标）。
 * 迁移自 legacy/js/sidebar.js 的 renderList。
 *
 * react-router-dom → next：Link → next/link（to → href）。
 * ========================================================================== */
import Link from "next/link";
import type { Chapter } from "../data/types";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { Stars, Badges } from "./chapter-meta";

interface ChapterListProps {
  subjectId: string;
  chapters: Chapter[];
  activeChapterId: string | null;
}

export function ChapterList({ subjectId, chapters, activeChapterId }: ChapterListProps) {
  const closeSidebar = useSyllabusStore((s) => s.closeSidebar);

  return (
    <>
      {chapters.map((c) => {
        const active = c.id === activeChapterId;
        return (
          <Link
            key={c.id}
            href={`/${subjectId}/${c.id}`}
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
