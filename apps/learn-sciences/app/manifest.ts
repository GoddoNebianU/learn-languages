import type { MetadataRoute } from "next";

/**
 * Web App Manifest（PWA 元数据）。
 *
 * Next.js App Router 约定：app/manifest.ts → 静态导出时生成 manifest.webmanifest。
 *
 * 部署在 Vercel 根域名下，start_url / scope / icons 均为根路径——SW 注册和
 * scope 必须与之一致，否则 SW 控制范围错位、PWA 安装后无法正确启动。
 *
 * 图标在 public/ 下（部署后是 /pwa-*.png）；maskable 系列为 Android adaptive icon。
 *
 * `dynamic = "force-static"`：output:"export" 要求所有路由静态化，manifest
 * 路由默认按 dynamic 处理需显式声明。
 */
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "电子技术基础考纲",
    short_name: "电子技术考纲",
    description: "电子技术基础（数字电子技术 + 模拟电子技术）考试大纲 · 离线备考工具",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#475569",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/pwa-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/pwa-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/pwa-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
