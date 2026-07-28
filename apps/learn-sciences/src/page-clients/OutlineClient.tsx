"use client";
/* ==========================================================================
 * OutlineClient.tsx — 大纲页的 client 部分
 * 路由 /<subjectId>/<chapterId>。职责：
 *   - 校验路由（无效则回退默认）
 *   - 同步 store.activeSubjectId + <html data-subject>（主题色）
 *   - 渲染章节工具条（标题/星标/徽标）+ MarkdownView + 面包屑
 * 迁移自 legacy/js/content.js + main.js 的 outline 分支。
 *
 * react-router-dom → next：useParams/useNavigate → useParams/useRouter。
 * 章节 md 由 server 端 page.tsx 通过 props 传入（chapters.ts 现为 server-only）。
 * ========================================================================== */
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import type { Chapter, Subject } from "../data/types";
import { DEFAULT_ROUTE } from "../data/syllabus";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { MarkdownView } from "../components/MarkdownView";
import { Breadcrumb } from "../components/Breadcrumb";
import { Stars, Badges } from "../components/chapter-meta";

interface OutlineClientProps {
  subject: Subject;
  chapter: Chapter;
  /** 章节正文 md（server 端 chapters.ts 读取后传入；缺失则 MarkdownView 显示错误态） */
  md: string;
}

export function OutlineClient({ subject, chapter, md }: OutlineClientProps) {
  const params = useParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = params?.subjectId ?? "";
  const chapterId = params?.chapterId ?? "";
  const router = useRouter();
  const setActiveSubject = useSyllabusStore((s) => s.setActiveSubject);
  const closeSidebar = useSyllabusStore((s) => s.closeSidebar);

  // 路由校验：无效回退默认（防御性，generateStaticParams 已保证只生成有效组合）
  useEffect(() => {
    if (!subjectId || !chapterId) {
      router.push(`/${DEFAULT_ROUTE.subjectId}/${DEFAULT_ROUTE.chapterId}`);
    }
  }, [subjectId, chapterId, router]);

  // 同步科目主题色 + 侧边栏激活科目；移动端选章后关抽屉
  useEffect(() => {
    setActiveSubject(subject.id);
    document.documentElement.setAttribute("data-subject", subject.id);
    closeSidebar();
  }, [subject, setActiveSubject, closeSidebar]);

  const fullTitle = `第${Number(chapter.id)}章 ${chapter.title}`;

  return (
    <>
      <Breadcrumb current={fullTitle} />
      <DocTitle title={`${chapter.title} · ${subject.name} · 电子技术基础考纲`} />
      <article className="content">
        <div className="content__bar">
          <div>
            <div className="content__bar-title">
              <small>{chapter.id}</small>
              {fullTitle}
            </div>
            <div className="chapter__meta" style={{ marginTop: 6 }}>
              <Stars n={chapter.importance} />
              {chapter.importanceReason && (
                <span className="chapter__importance-reason">{chapter.importanceReason}</span>
              )}
              <Badges topics={chapter.topics} />
            </div>
          </div>
        </div>
        <MarkdownView subject={subject} chapter={chapter} md={md} />
      </article>
    </>
  );
}

/** 副作用：设置 document.title */
function DocTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
