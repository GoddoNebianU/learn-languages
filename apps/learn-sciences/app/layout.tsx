import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "./_app-shell";
import { listAllChapterMarkdown } from "@/data/chapters";
import { flattenChapters } from "@/data/syllabus";
import type { ChapterSearchEntry } from "@/components/SearchBox";

/**
 * 反 FUIT（Flash of Un-Inited Theme）脚本。
 *
 * 原 Vite index.html 内联 IIFE：读 localStorage `ezt-theme` → fallback
 * prefers-color-scheme → setAttribute data-theme + color-scheme。必须在
 * React 水合前同步执行，否则首屏会以错误主题闪烁。
 *
 * 这里通过 <script dangerouslySetInnerHTML> 注入到 <head>，Next.js 静态
 * 导出会把它原样渲染进 out/index.html 的 <head> 内（在 body 之前）。
 */
const ANTI_FUIT_SCRIPT = `(function(){try{var t=localStorage.getItem('ezt-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=document.documentElement;r.setAttribute('data-theme',t);r.style.colorScheme=t;}catch(e){}})();`;

export const metadata: Metadata = {
  title: "电子技术基础考纲 · 备考工具",
  description:
    "电子技术基础（数字电子技术 + 模拟电子技术）考试大纲 · 离线备考工具",
  icons: {
    icon:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='5' fill='%23475569'/%3E%3Ctext x='16' y='23' font-size='20' font-weight='800' fill='white' text-anchor='middle' font-family='system-ui,sans-serif'%3E%E7%94%B5%3C/text%3E%3C/svg%3E",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

/**
 * 构建期一次性加载全部章节正文 → 组装成搜索索引原料（subject/chapter/md）。
 *
 * 在 server 端 layout 顶层执行（next build 时跑一次），结果通过 props 传给
 * AppShell（client），再传给 Header → SearchBox。这样：
 *   - chapters.ts 仍只在 server 端被 import（fs 读取）
 *   - client 端的 SearchBox 不需要直接 import chapters.ts
 *   - 数据随 RSC payload / 静态 HTML 一起序列化进 client bundle（离线可用）
 */
function buildChaptersIndex(): ChapterSearchEntry[] {
  const all = listAllChapterMarkdown();
  const byFile = new Map(all.map((e) => [e.file, e.md]));
  return flattenChapters().map(({ subject, chapter }) => ({
    subject,
    chapter,
    md: byFile.get(chapter.file) ?? '',
  }));
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const chaptersIndex = buildChaptersIndex();
  return (
    <html lang="zh-CN" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ANTI_FUIT_SCRIPT }} />
      </head>
      <body>
        <AppShell chaptersIndex={chaptersIndex}>{children}</AppShell>
      </body>
    </html>
  );
}
