"use client";
/* ==========================================================================
 * ServiceWorkerRegister.tsx — PWA SW 注册（client-only）
 *
 * 在 AppShell 顶层挂载一次。生产环境注册 /electronics-exam-syllabus/sw.js，
 * scope 与 basePath 对齐（/electronics-exam-syllabus/）。
 *
 * - 仅在浏览器 useEffect 里访问 navigator（SSR 安全）
 * - 仅 production 注册：dev 下 sw.js 不存在（disablePrecacheManifest:true），
 *   注册会 404 + 反复触发 update found 循环，所以关掉
 * - 失败静默 catch：SW 注册失败不应阻塞主功能（与原 vite-plugin-pwa 行为一致）
 * ========================================================================== */
import { useEffect } from "react";

const SW_URL = "/electronics-exam-syllabus/sw.js";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    navigator.serviceWorker.register(SW_URL).catch(() => {
      /* SW 注册失败不阻塞主功能 */
    });
  }, []);

  return null;
}
