"use client";
/* ==========================================================================
 * _app-shell.tsx — 应用根布局的 client 壳
 *
 * 取代 src/App.tsx 的 HashRouter 布局壳。职责：
 *   - 用 usePathname 决定是否渲染侧栏（只有大纲路径 /:subjectId/:chapterId
 *     才显示；其他全宽页只渲染 Header + 主区）
 *   - 一次性初始化 zustand theme store（从 localStorage 读取）
 *   - 渲染 Header + Sidebar + main，children 是 server 端各 page.tsx 的产物
 *
 * children 与 chaptersIndex 均由 app/layout.tsx（server）以 props 形式注入：
 *   - children：当前路由对应的 page.tsx 渲染结果
 *   - chaptersIndex：构建期一次性读取的全部章节 md，供 Sidebar → SearchBox 搜索
 * ========================================================================== */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import type { ChapterSearchEntry } from "@/components/SearchBox";
import { ServiceWorkerRegister } from "@/page-clients/ServiceWorkerRegister";
import { SYLLABUS } from "@/data/syllabus";
import { useThemeStore } from "@/store/useThemeStore";

const SUBJECT_IDS = new Set(SYLLABUS.map((s) => s.id));

interface AppShellProps {
  children: ReactNode;
  chaptersIndex: ChapterSearchEntry[];
}

export function AppShell({ children, chaptersIndex }: AppShellProps) {
  const pathname = usePathname() ?? "/";
  // i18n 后路径为 /{locale}/{subjectId}/…，判断大纲路径需跳过 locale 段
  const seg = pathname.replace(/^\/+/, "").split("/")[1] ?? "";
  const showSidebar = SUBJECT_IDS.has(seg);

  // 一次性初始化 theme store（client 端从 localStorage 读取并应用主题）
  useEffect(() => {
    useThemeStore.getState().init();
  }, []);

  return (
    <div className={`app ${showSidebar ? "" : "app--full"}`}>
      <ServiceWorkerRegister />
      <Header />
      {showSidebar && <Sidebar chaptersIndex={chaptersIndex} />}
      <main className="main">{children}</main>
    </div>
  );
}
