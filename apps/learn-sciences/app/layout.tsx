/* ==========================================================================
 * layout.tsx — 根布局（pass-through）
 *
 * next-intl 静态导出的标准模式：根布局只透传 children，不渲染 <html>/<body>。
 * <html> 与全局壳（anti-FUIT 脚本 / AppShell / NextIntlClientProvider）下放到
 * app/[locale]/layout.tsx——那里才知道当前 locale，可设 <html lang={locale}>。
 *
 * 根 app/page.tsx 是唯一的非 [locale] 路由，用于把 `/` 重定向到默认 locale。
 * ========================================================================== */
import type { ReactNode } from "react";

export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
