# @lernu/config

共享构建期配置：TypeScript 基线 + Vite 工厂。**无应用运行时代码**——这里只放构建工具读取的配置，app 的运行时依赖仍留在各 app。

## 导出

| 入口                               | 内容                                                                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `@lernu/config/tsconfig.base.json` | 严格 TS 基线：ES2023、Bundler resolution、`bun` types、`noUncheckedIndexedAccess`、`verbatimModuleSyntax`                          |
| `@lernu/config/tsconfig.web.json`  | 3 个 SPA 共用基线：base + `react-jsx`、DOM lib、`vite/client` types、`noEmit`；`${configDir}` 让 `@/*` 指向消费端自身 `src`        |
| `@lernu/config/vite`               | `createViteConfig({ port, proxyTarget, ... })`：React + React Compiler + Tailwind v4 插件、`@` alias、dev host 白名单、`/api` 代理 |

## 契约

- `tsconfig.base.json` 供 server / package / web 继承；web 再叠加 `tsconfig.web.json`。`baseUrl` 用 `${configDir}`（TS >= 5.5），因此 `@/*` 始终解析到消费端 `src`，消费端只需补 `include`。
- 消费端仍用相对路径 `"extends": "../../packages/config/tsconfig.base.json"`（或 `tsconfig.web.json`），不依赖 exports map 解析 tsconfig。
- `createViteConfig` 假定 Vite 从 app 根目录运行（`@` alias = `<cwd>/src`）。默认 `proxyPath = "/api"`、`allowedHosts = ["dev.lernu.cc", ".dev.lernu.cc"]`；`proxyPath: "^/api/"` 用于有 `/api-*` 客户端路由的 app，`proxyOrigin` 用于 better-auth 宿主改写代理 Origin。
- `vite` / `@vitejs/plugin-react` / `@tailwindcss/vite` / `oxc-transform-react`（`compiler: true` 的 peer）以 peer + dev 依赖声明；由 Bun workspace 安装，不在本包内运行。
- 质量门：`bun run typecheck`（`tsc --noEmit`，检查 `vite.ts`）。
