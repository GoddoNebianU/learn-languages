import type { NextConfig } from "next";

/**
 * Next.js 16 静态导出配置（GitHub Pages 部署）。
 *
 * - output: "export" → 产 `out/` 静态 HTML，无需 Node 服务端
 * - basePath: GitHub Pages 子路径（仓库名 electronics-exam-syllabus）
 * - trailingSlash: 生成 /route/index.html，GitHub Pages 友好
 * - images.unoptimized: 静态导出不支持默认 Image Optimization loader
 * - reactCompiler: 启用 React Compiler（与 learn-languages / learn-music 对齐）
 * - transpilePackages: 编译 @goddonebianu/design-system 包内的 TSX 源码（ship source 模式）
 *
 * 限制（来自 Next.js 静态导出文档）：
 *   不支持 Server Actions / middleware / Rewrites/Redirects/Headers / ISR /
 *   Image Optimization / 默认 loader。PWA（Serwist）是后续 Todo 9。
 */
const nextConfig: NextConfig = {
  output: "export",
  basePath: "/electronics-exam-syllabus",
  trailingSlash: true,
  images: { unoptimized: true },
  reactCompiler: true,
  transpilePackages: ["@goddonebianu/design-system"],
};

export default nextConfig;
