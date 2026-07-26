import type { MetadataRoute } from "next";

/**
 * Web App Manifest（PWA 元数据）。
 *
 * Next.js App Router 约定：app/manifest.ts → 静态导出时生成 manifest.webmanifest。
 *
 * start_url / scope / icons 都带 basePath `/electronics-exam-syllabus`，
 * 因为部署在 GitHub Pages 子路径下——SW 注册和 scope 必须与之一致，
 * 否则 SW 控制范围错位、PWA 安装后无法正确启动。
 *
 * 图标在 public/ 下（与 basePath 拼接后是 /electronics-exam-syllabus/pwa-*.png）；
 * maskable 系列为 Android adaptive icon。
 *
 * `dynamic = "force-static"`：output:"export" 要求所有路由静态化，manifest
 * 路由默认按 dynamic 处理需显式声明。
 */
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "电子技术基础考纲",
    short_name: "电子技术考纲",
    description:
      "电子技术基础（数字电子技术 + 模拟电子技术）考试大纲 · 离线备考工具",
    start_url: "/electronics-exam-syllabus/",
    scope: "/electronics-exam-syllabus/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#475569",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/electronics-exam-syllabus/pwa-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/electronics-exam-syllabus/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/electronics-exam-syllabus/pwa-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/electronics-exam-syllabus/pwa-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
