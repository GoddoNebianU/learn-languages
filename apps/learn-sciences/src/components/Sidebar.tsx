"use client";
/* ==========================================================================
 * Sidebar.tsx — 侧边栏（科目 Tab + 章节列表 + 移动端抽屉）
 * 迁移自 legacy/js/sidebar.js。
 * activeSubjectId 来自 store（由路由同步设置）；点击 Tab 切换科目并跳首章。
 *
 * i18n：跳转目标需带 locale 前缀（/{locale}/{subjectId}/{chapterId}）。
 * ========================================================================== */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Tabs, TabsList, TabsTrigger } from "@goddonebianu/design-system/tabs";
import { SYLLABUS, getSubject } from "../data/syllabus";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { withLocale } from "../config/i18n";
import { ChapterList } from "./ChapterList";
import { SearchBox, type ChapterSearchEntry } from "./SearchBox";

interface SidebarProps {
  /** 全部章节正文索引，供顶部 SearchBox 全文搜索（构建期内联，由 AppShell 注入） */
  chaptersIndex: ChapterSearchEntry[];
}

export function Sidebar({ chaptersIndex }: SidebarProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("nav");
  const activeSubjectId = useSyllabusStore((s) => s.activeSubjectId);
  const setActiveSubject = useSyllabusStore((s) => s.setActiveSubject);
  const sidebarOpen = useSyllabusStore((s) => s.sidebarOpen);
  const closeSidebar = useSyllabusStore((s) => s.closeSidebar);

  const subject = getSubject(activeSubjectId);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeSidebar();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeSidebar]);

  const switchSubject = (id: string) => {
    if (!SYLLABUS.some((s) => s.id === id)) return;
    setActiveSubject(id);
    const subj = getSubject(id);
    if (subj && subj.chapters.length) {
      router.push(withLocale(locale, `/${id}/${subj.chapters[0].id}`));
    }
  };

  return (
    <>
      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""}`} aria-label={t("sidebarAria")}>
        <div className="px-3 pt-3">
          <SearchBox chaptersIndex={chaptersIndex} />
        </div>
        <Tabs value={activeSubjectId} onValueChange={switchSubject}>
          <TabsList className="sidebar__tabs">
            {SYLLABUS.map((s) => (
              <TabsTrigger key={s.id} value={s.id} className="flex-1">
                {s.short}
                <span className="tab__count">{s.chapters.length}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="sidebar__subject-label">
          {subject ? `${subject.name} · ${subject.short}` : ""}
        </div>

        <nav className="sidebar__list" aria-label={t("chapterListAria")}>
          {subject && (
            <ChapterList
              subjectId={subject.id}
              chapters={subject.chapters}
              activeChapterId={null}
            />
          )}
        </nav>
      </aside>

      <div
        className={`sidebar__overlay ${sidebarOpen ? "is-visible" : ""}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />
    </>
  );
}
