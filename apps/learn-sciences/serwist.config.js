// @ts-check
/* ==========================================================================
 * serwist.config.js — Serwist config mode 入口
 *
 * 由 `serwist build` CLI 读取，调用 `@serwist/next/config` 的 `serwist()` 生成
 * 完整的 BuildOptions（自动读取 next.config.ts 的 basePath / distDir / output 等
 * 配置，把它们注入到 precache manifest 的 URL 重写规则里）。
 *
 * 流程：
 *   1. `next build` 产出 `.next/`（含 static/、server/app/*.html 预渲染）
 *      并把 public/ + 预渲染页面拷到 out/
 *   2. `serwist build` 读本文件 → 调 serwist({ swSrc, swDest }) 拿到 BuildOptions
 *   3. injectManifest：用 esbuild 编译 app/sw.ts → swDest，注入 precache manifest
 *
 * 兼容 Turbopack（Next 16 默认）+ static export。`@ducanh2912/next-pwa` /
 * `next-pwa` 是 webpack-only，会破坏 Turbopack 构建——只用 Serwist。
 *
 * 本项目 static export（output:"export"）的三个特殊调整：
 *   - swDest 指向 `out/sw.js`（不是默认的 public/sw.js）：next build 先把 public/
 *     拷到 out/ 后才跑 serwist build，若 swDest=public/sw.js 则产物不在 out/ 里，
 *     部署到 GitHub Pages 后 SW 404。
 *   - globPatterns 把字体扩展名（woff/woff2/ttf/eot/otf）加进 .next/static 扫描：
 *     Serwist 默认的 generateGlobPatterns 不含字体扩展名，会漏掉 60 个 KaTeX
 *     字体文件（在 .next/static/media/），离线数学渲染会坏。
 *   - additionalPrecacheEntries 显式加 manifest.webmanifest：precachePrerendered
 *     默认只扫 *.html，manifest.webmanifest 在 .next/server/app/ 但被漏掉；
 *     它是非 HTML，serwist 的 manifestTransform 不会自动拼 basePath，所以这里
 *     手动拼完整 URL + 读文件算 revision。
 * ========================================================================== */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { serwist } from "@serwist/next/config";

const BASE_PATH = "/electronics-exam-syllabus";

// manifest.webmanifest 由 Next.js 在构建期生成；serwist build 跑在 next build
// 之后，此时 out/manifest.webmanifest 已存在，可读出来算内容哈希做 revision。
const manifestRevision = createHash("md5")
  .update(readFileSync("out/manifest.webmanifest", "utf-8"))
  .digest("hex");

/** @type {import("@serwist/cli").BuildOptions} */
export default await serwist({
  swSrc: "app/sw.ts",
  swDest: "out/sw.js",
  // 覆盖默认 generateGlobPatterns：在 .next/static 扩展名列表里加字体扩展名。
  // precachePrerendered（默认 true）仍会自动追加 .next/server/{app,pages}/**/*.html。
  globPatterns: [
    ".next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,jfif,pjpeg,pjp,gif,svg,webp,json,webmanifest,woff,woff2,ttf,eot,otf}",
    "public/**/*",
  ],
  // manifest.webmanifest 在 .next/server/app/ 下但非 .html，被 precachePrerendered
  // 漏掉；显式补一条。URL 需手动拼 basePath（serwist 的 transform 只对 .html 拼）。
  additionalPrecacheEntries: [
    { url: `${BASE_PATH}/manifest.webmanifest`, revision: manifestRevision },
  ],
});
