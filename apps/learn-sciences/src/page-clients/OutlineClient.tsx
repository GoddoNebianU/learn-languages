"use client";
/* ==========================================================================
 * OutlineClient.tsx — 大纲页的 client 部分
 * 路由 /{locale}/<subjectId>/<chapterId>。职责：
 *   - 校验路由（无效则回退默认）
 *   - 同步 store.activeSubjectId + <html data-subject>（主题色）
 *   - 渲染章节工具条（标题/星标/徽标）+ MarkdownView + 面包屑
 *
 * 章节 md 由 server 端 page.tsx 通过 props 传入（chapters.ts 现为 server-only）。
 * 第N章模板 / 文档标题模板走 messages.outline。
 * ========================================================================== */
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Chapter, Subject } from "../data/types";
import { DEFAULT_ROUTE } from "../data/syllabus";
import { withLocale } from "../config/i18n";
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
  const locale = useLocale();
  const t = useTranslations("outline");
  const params = useParams<{ subjectId?: string; chapterId?: string }>();
  const subjectId = params?.subjectId ?? "";
  const chapterId = params?.chapterId ?? "";
  const router = useRouter();
  const setActiveSubject = useSyllabusStore((s) => s.setActiveSubject);
  const closeSidebar = useSyllabusStore((s) => s.closeSidebar);

  // 路由校验：无效回退默认（防御性，generateStaticParams 已保证只生成有效组合）
  useEffect(() => {
    if (!subjectId || !chapterId) {
      router.push(withLocale(locale, `/${DEFAULT_ROUTE.subjectId}/${DEFAULT_ROUTE.chapterId}`));
    }
  }, [subjectId, chapterId, router, locale]);

  // 同步科目主题色 + 侧边栏激活科目；移动端选章后关抽屉
  useEffect(() => {
    setActiveSubject(subject.id);
    document.documentElement.setAttribute("data-subject", subject.id);
    closeSidebar();
  }, [subject, setActiveSubject, closeSidebar]);

  const fullTitle = t("chapterTitle", { n: Number(chapter.id), title: chapter.title });

  return (
    <>
      <Breadcrumb current={fullTitle} />
      <DocTitle title={t("docTitle", { title: chapter.title, subject: subject.name })} />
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
        <MarkdownView chapter={chapter} md={md} />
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
