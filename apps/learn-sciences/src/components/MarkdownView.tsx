"use client";
/* ==========================================================================
 * MarkdownView.tsx — markdown 正文渲染
 * 职责：protectMath → marked → 注入 DOM → 还原并 KaTeX 渲染公式。
 * 加载/错误态。迁移自 legacy/js/content.js 的渲染管线。
 *
 * 数据来源变化（与 chapters.ts 一致）：原本 useEffect 中调
 * getChapterMarkdown(chapter.file)，但 chapters.ts 现为 server-only（fs 读取），
 * client 不能直接 import。改为：父级（OutlineClient）通过 prop md 传入正文。
 * ========================================================================== */
import { useEffect, useRef } from "react";
import { marked } from "marked";
import { AlertCircle } from "lucide-react";
import { EmptyState } from "@goddonebianu/design-system/empty-state";
import type { Chapter, Subject } from "../data/types";
import { protectMath, restoreAndRenderMath } from "../lib/katex";

interface MarkdownViewProps {
  subject: Subject;
  chapter: Chapter;
  /** 章节正文 md（由 server 端读取后传入） */
  md: string;
}

marked.setOptions({ gfm: true, breaks: false });

export function MarkdownView({ chapter, md }: MarkdownViewProps) {
  // md 解析是纯同步计算：渲染期推导，React Compiler 自动 memoize（避免 setState in effect 的级联渲染）。
  const parsed = md
    ? (() => {
        const { text: protectedMd, store } = protectMath(md);
        const html = marked.parse(protectedMd, { async: false }) as string;
        return { html, store };
      })()
    : null;

  const bodyRef = useRef<HTMLDivElement>(null);

  // DOM 插入后还原公式 + KaTeX 渲染 + 表格包裹 + 外链处理
  useEffect(() => {
    if (!parsed || !bodyRef.current) return;
    restoreAndRenderMath(bodyRef.current, parsed.store);
    postProcess(bodyRef.current);
  }, [parsed]);

  if (!parsed) {
    const name = `第${Number(chapter.id)}章 ${chapter.title}`;
    return (
      <EmptyState icon={<AlertCircle size={24} />} title="加载失败">
        <p className="mt-1 text-sm text-muted-foreground">
          {name} 无法加载
          <br />
          章节正文未找到：{chapter.file}
          <br />
          <br />
          请确认通过 http(s):// 访问，而非 file:// 协议。
        </p>
      </EmptyState>
    );
  }

  return (
    <div ref={bodyRef} className="md-body" dangerouslySetInnerHTML={{ __html: parsed.html }} />
  );
}

/** marked 后处理：表格包一层 .table-wrap 以便横向滚动；外链新窗口打开 */
function postProcess(root: HTMLElement): void {
  // ContentBar 已统一显示章节标题/章号/题型徽标/重要度星标，
  // md 正文开头的 h1（章名）和 blockquote（题型分布/重要度）与之重复且可能数据不一致，此处移除。
  const firstH1 = root.querySelector("h1");
  if (firstH1) firstH1.remove();
  root.querySelectorAll("blockquote").forEach((bq) => {
    if (/题型分布|重要度/.test(bq.textContent || "")) bq.remove();
  });
  root.querySelectorAll("table").forEach((t) => {
    const parent = t.parentElement;
    if (parent && parent.classList.contains("table-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    parent?.insertBefore(wrap, t);
    wrap.appendChild(t);
  });
  root.querySelectorAll('a[href^="http"]').forEach((a) => {
    const anchor = a as HTMLAnchorElement;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
  });
}
