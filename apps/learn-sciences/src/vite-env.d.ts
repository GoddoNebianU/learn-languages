/**
 * Vite → Next.js 迁移期类型桥（unify-architecture plan 阶段 3）。
 *
 * 原本 `/// <reference types="vite/client" />` 与
 * `/// <reference types="vite-plugin-pwa/client" />` 提供 import.meta.glob 与
 * virtual:pwa-register 类型。Vite / vite-plugin-pwa 已在脚手架步移除，但
 * src/data/{content,chapters}.ts 仍用 import.meta.glob、src/main.tsx 仍用
 * registerSW（内容层 / 路由迁移是 Todo 6/7）。这里通过声明合并补最小签名，
 * 让 `tsc --noEmit` 与 `next build` 的 TS 检查通过。
 *
 * 重要：这些文件不被 Next.js 打包（app/ 不引用 src/data、src/main），仅类型
 * 检查时被覆盖。Todo 7 完成、import.meta.glob 全部替换为 Next.js 等价物、
 * src/main.tsx 整个删除后，本文件可整个删除。
 */
interface ImportMeta {
  glob(
    pattern: string,
    options?: Record<string, unknown>,
  ): Record<string, unknown>;
}

declare module 'virtual:pwa-register' {
  export function registerSW(options?: {
    immediate?: boolean;
    onNeedRefresh?: () => void;
    onOfflineReady?: () => void;
    onRegistered?: (
      registration: ServiceWorkerRegistration | undefined,
    ) => void;
    onRegisterError?: (error: unknown) => void;
  }): (reloadPage?: boolean) => Promise<void> | undefined;
}
