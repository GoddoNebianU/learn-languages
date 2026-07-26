/// <reference lib="webworker" />
/* ==========================================================================
 * sw.ts — Service Worker 源（Serwist config mode）
 *
 * 由 `serwist build`（读 serwist.config.js）注入 precache manifest 后输出到
 * `public/sw.js`，随静态导出一同部署到 GitHub Pages。客户端在
 * ServiceWorkerRegister.tsx 里 register("/electronics-exam-syllabus/sw.js")。
 *
 * - precacheEntries: self.__SW_MANIFEST 由 @serwist/cli 在构建期注入
 *   （含 Next 产物 + public/ 资产 + 预渲染 HTML，basePath 自动拼接）
 * - defaultCache: @serwist/next/worker 提供的 Next.js 推荐运行时缓存策略
 *   （RSC payload、静态资产等的 stale-while-revalidate）
 * - skipWaiting + clientsClaim: 新 SW 立即接管，等价原 vite-plugin-pwa 行为
 * - navigationPreload: 启用导航预加载，减少 SW 接管后的首屏延迟
 * ========================================================================== */
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // 构建期由 @serwist/cli 注入；dev 模式为 undefined（disablePrecacheManifest:true）
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwistInstance = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
});

serwistInstance.addEventListeners();
