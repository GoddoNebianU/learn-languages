/* ==========================================================================
 * useSyllabusStore.ts — 大纲 UI 状态（当前科目 + 移动端抽屉）
 * 路由由 Next.js App Router 管理（URL 即真相）；本 store 只管 UI 派生态：
 *   - activeSubjectId：侧边栏当前展开的科目 tab（驱动 data-subject 主题色）
 *   - sidebarOpen：移动端抽屉开合
 * ========================================================================== */
import { create } from "zustand";

interface SyllabusState {
  /** 当前科目 id（dianci | zikong）；公式页可临时设为 fields/zikong */
  activeSubjectId: string;
  /** 移动端抽屉开合 */
  sidebarOpen: boolean;
  setActiveSubject: (id: string) => void;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
}

export const useSyllabusStore = create<SyllabusState>()((set) => ({
  activeSubjectId: "zikong",
  sidebarOpen: false,
  setActiveSubject: (id) => set({ activeSubjectId: id }),
  openSidebar: () => set({ sidebarOpen: true }),
  closeSidebar: () => set({ sidebarOpen: false }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
