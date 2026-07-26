import type { Metadata, Viewport } from "next";
import "./globals.css";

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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ANTI_FUIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
