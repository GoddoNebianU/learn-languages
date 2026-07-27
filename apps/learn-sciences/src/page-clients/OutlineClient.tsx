"use client";
/* ==========================================================================
 * OutlineClient.tsx — 大纲页的 client 部分
 * 路由 /<subjectId>/<chapterId>。职责：
 *   - 校验路由（无效则回退默认）
 *   - 同步 store.activeSubjectId + <html data-subject>（主题色）
 *   - 渲染章节工具条（标题/星标/徽标/标记已复习）+ MarkdownView + 面包屑
 * 迁移自 legacy/js/content.js + main.js 的 outline 分支。
 *
 * react-router-dom → next：useParams/useNavigate → useParams/useRouter。
 * 章节 md 由 server 端 page.tsx 通过 props 传入（chapters.ts 现为 server-only）。
 * ========================================================================== */
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@goddonebianu/design-system/button";
import type { Chapter, Subject, TopicRef } from "../data/types";
import { DEFAULT_ROUTE, TOPIC_TYPES } from "../data/syllabus";
import { useSyllabusStore } from "../store/useSyllabusStore";
import { useProgressStore } from "../store/useProgressStore";
import { MarkdownView } from "../components/MarkdownView";
import { Breadcrumb } from "../components/Breadcrumb";

interface OutlineClientProps {
  subject: Subject;
  chapter: Chapter;
  /** 章节正文 md（server 端 chapters.ts 读取后传入；缺失则 MarkdownView 显示错误态） */
  md: string;
}

function Stars({ n }: { n: number }) {
  return (
    <span className="chapter__stars">
      {"★".repeat(n)}
      <span className="dim">{"★".repeat(5 - n)}</span>
    </span>
  );
}

function Badges({ topics }: { topics: TopicRef[] }) {
  return (
    <>
      {topics.map((t, i) => {
        const meta = TOPIC_TYPES[t.key] ?? { label: t.key, type: "fill" as const };
        return (
          <span key={i} className="badge" data-type={meta.type}>
            {meta.label} {t.range}
          </span>
        );
      })}
    </>
  );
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
        <ContentBar subject={subject} chapter={chapter} />
        <MarkdownView subject={subject} chapter={chapter} md={md} />
      </article>
    </>
  );
}

/** 章节顶部工具条（章号 + 标题 + 星标 + 徽标 + 标记已复习） */
function ContentBar({
  subject,
  chapter,
}: {
  subject: { id: string };
  chapter: {
    id: string;
    title: string;
    importance: number;
    importanceReason?: string;
    topics: TopicRef[];
  };
}) {
  const map = useProgressStore((s) => s.map);
  const setReviewed = useProgressStore((s) => s.setReviewed);
  const reviewed = Boolean(map[`${subject.id}/${chapter.id}`]);
  const fullTitle = `第${Number(chapter.id)}章 ${chapter.title}`;
  return (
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
      <span className="content__bar-spacer" />
      <Button
        variant="outline"
        size="sm"
        className="toggle-review"
        data-reviewed={reviewed}
        onClick={() => setReviewed(subject.id, chapter.id, !reviewed)}
      >
        <span className="toggle-review__box" />
        <span>{reviewed ? "已复习" : "标记已复习"}</span>
      </Button>
    </div>
  );
}

/** 副作用：设置 document.title */
function DocTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
