// @ts-check
/* ==========================================================================
 * serwist.config.js — Serwist config mode 入口（standalone server 模式）
 *
 * 由 `serwist build` CLI 读取，调用 `@serwist/next/config` 的 `serwist()` 生成
 * 完整的 BuildOptions（自动读取 next.config.ts 的 basePath / distDir / output 等
 * 配置，把它们注入到 precache manifest 的 URL 重写规则里）。
 *
 * 流程：
 *   1. `next build` 产出 `.next/`（standalone server + static/ 资产）
 *   2. `serwist build` 读本文件 → 调 serwist({ swSrc, swDest }) 拿到 BuildOptions
 *   3. injectManifest：用 esbuild 编译 app/sw.ts → swDest，注入 precache manifest
 *
 * 兼容 Turbopack（Next 16 默认）。`@ducanh2912/next-pwa` / `next-pwa` 是
 * webpack-only，会破坏 Turbopack 构建——只用 Serwist。
 *
 * standalone server 模式的两个关键决策：
 *   - swDest 指向 `public/sw.js`：Next.js standalone 把 public/ 拷到
 *     `.next/standalone/apps/learn-sciences/public/`，由 server 在 `/sw.js` 提供。
 *   - 不再显式 precache manifest.webmanifest：它由 Next.js Metadata API
 *     （app/manifest.ts）生成、运行时在 `/manifest.webmanifest` 提供，SW 的
 *     runtime cache（@serwist/next/worker 的 defaultCache）会在首次访问时
 *     fetch + cache，无需构建期读文件算哈希（避免了 server 模式下无 out/ 的崩溃）。
 * ========================================================================== */
import { serwist } from "@serwist/next/config";

/** @type {import("@serwist/cli").BuildOptions} */
export default await serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // 覆盖默认 generateGlobPatterns：在 .next/static 扩展名列表里加字体扩展名。
  // Serwist 默认的 generateGlobPatterns 不含字体扩展名，会漏掉 60 个 KaTeX
  // 字体文件（在 .next/static/media/），离线数学渲染会坏。
  globPatterns: [
    ".next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,jfif,pjpeg,pjp,gif,svg,webp,json,webmanifest,woff,woff2,ttf,eot,otf}",
    "public/**/*",
  ],
});
