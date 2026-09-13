import path from "node:path";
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
 * Next.js 16 standalone server 配置（Docker 部署）。
 *
 * - output: "standalone" → 产 `.next/standalone/`，含最小 node server + 依赖，
 *   供 Docker 镜像直接运行（node server.js）
 * - outputFileTracingRoot: monorepo 根（apps/<app>/ 上两级），让 file tracing
 *   捕获 workspace 依赖（design-system 包源码）
 * - reactCompiler: 启用 React Compiler（与 learn-languages / learn-music 对齐）
 * - transpilePackages: 编译 @goddonebianu/design-system + @lernu/shared-business
 *   包内的 TSX 源码（ship source 模式）
 *
 * [locale] 段路由 + generateStaticParams 在 server 模式下仍有效（作为路由预渲染提示，
 * 非硬约束）。
 */
const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  reactCompiler: true,
  transpilePackages: ["@goddonebianu/design-system", "@lernu/shared-business"],
  // dev hostname（-H 0.0.0.0 启动不在默认白名单）；缺失会静默挂起 hydration
  allowedDevOrigins: ["sci.dev.lernu.cc"],
};

export default withNextIntl(nextConfig);
