import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * next-intl 编译插件。
 *
 * request.ts 位于默认路径 ./src/i18n/request.ts，故 createNextIntlPlugin() 无需
 * 显式传参。插件接管 next-intl 的 babel/swc 转换与 messages 解析。
 */
const withNextIntl = createNextIntlPlugin();

/**
 * Next.js 16 静态导出配置（Vercel 部署）。
 *
 * - output: "export" → 产 `out/` 静态 HTML，Vercel 检测到后部署静态站点（保留 PWA 离线能力）
 * - images.unoptimized: 静态导出不支持默认 Image Optimization loader
 * - reactCompiler: 启用 React Compiler（与 learn-languages / learn-music 对齐）
 * - transpilePackages: 编译 @goddonebianu/design-system 包内的 TSX 源码（ship source 模式）
 *
 * 限制（来自 Next.js 静态导出文档）：
 *   不支持 Server Actions / middleware / Rewrites/Redirects/Headers / ISR /
 *   Image Optimization / 默认 loader。
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactCompiler: true,
  transpilePackages: ["@goddonebianu/design-system"],
};

export default withNextIntl(nextConfig);
