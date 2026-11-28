# 学一切 · LERNU.CC

单 git monorepo：1 个 Bun + Hono 后端、3 个 Vite + React 前端、3 个共享包。Bun workspaces 管理依赖，Docker compose + Cloudflare Tunnel 部署。本文件是 **monorepo 宪法**；各 app 的 `AGENTS.md`（L1）是地方法，冲突时地方法优先。

```
apps/server          # Bun + Hono 单后端：auth 网关 + languages + music + AI
apps/web-lernu       # Vite SPA：lernu.cc 登录 / 注册 / 找回密码 / 重置密码
apps/web-lang        # Vite SPA：lang.lernu.cc 语言学习
apps/web-music       # Vite SPA：music.lernu.cc 音乐工具
packages/design-system   # 纯展示原语（Radix + CVA + Tailwind tokens）
packages/i18n            # 仅 zh-CN / en-US：locale cookie + 极简翻译
packages/config          # 共享 tsconfig / 构建基础配置
```

## 任务路由

| 你要做什么                | 先读                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| 改后端 / 加 API / 改 auth | [`apps/server/AGENTS.md`](apps/server/AGENTS.md)                       |
| 改登录网关前端            | [`apps/web-lernu/AGENTS.md`](apps/web-lernu/AGENTS.md)                 |
| 改语言学习前端            | [`apps/web-lang/AGENTS.md`](apps/web-lang/AGENTS.md)                   |
| 改音乐工具前端            | [`apps/web-music/AGENTS.md`](apps/web-music/AGENTS.md)                 |
| 改设计系统                | [`packages/design-system/AGENTS.md`](packages/design-system/AGENTS.md) |
| 改 i18n                   | [`packages/i18n/AGENTS.md`](packages/i18n/AGENTS.md)                   |
| 部署 / env / 回滚         | [`docs/ops/DEPLOYMENT.md`](docs/ops/DEPLOYMENT.md)                     |
| 改文档 / 新建 AGENTS.md   | [`docs/standards/AGENTS-SYSTEM.md`](docs/standards/AGENTS-SYSTEM.md)   |

## 主机拓扑

| 主机             | 进程内 host | 前端             | 职责                       |
| ---------------- | ----------- | ---------------- | -------------------------- |
| `lernu.cc`       | `lernu`     | `apps/web-lernu` | better-auth 宿主、登录网关 |
| `lang.lernu.cc`  | `lang`      | `apps/web-lang`  | 语言学习 API + SPA         |
| `music.lernu.cc` | `music`     | `apps/web-music` | 音乐工具 API + SPA         |

一个 Bun 进程按 `Host` 分流，三端仍是 same-origin 请求；session cookie 域为 `.lernu.cc`。

## 通用代码纪律

- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**
- **禁内联 SVG**——用 [lucide-react](https://lucide.dev/)
- **禁原生 `confirm()` / `prompt()` / `alert()`**
- **禁手动 `useMemo` / `useCallback` / `memo()`**——React Compiler 已开启
- **`.then()` 无 `.catch()` 禁止**——用 `async/await` + try/catch
- **文件 ≤400 行**（源码 `.ts` / `.tsx` / `.css`；课程内容 JSON 与 lint 工具例外）
- **3 处以上同样逻辑抽共享工具**（宁重复勿过早抽象）
- **外部数据必须 Zod 校验**：用户输入、LLM 输出、`JSON.parse` 非可信输入
- **图标 / 字体 / 颜色走设计系统 token**，禁止覆盖 `--spacing` / `--text-*`

## 共享包分层

| 包              | 耦合度   | 可 import                       | 不可 import               |
| --------------- | -------- | ------------------------------- | ------------------------- |
| `design-system` | 零业务   | cn / CVA / Radix / lucide-react | 路由 / auth / i18n 运行时 |
| `i18n`          | 零业务   | react（peer）                   | 路由 / auth / 设计系统    |
| `config`        | 构建配置 | —                               | 任何运行时代码            |

- `@goddonebianu/design-system` 导出 subpath，禁 barrel 聚合导入
- `@lernu/i18n` 提供 `SUPPORTED_LOCALES`（仅 `en-US`、`zh-CN`）、locale cookie、`I18nProvider` / `useTranslation`

## 认证（SSO）

- **唯一 auth 宿主是 `apps/server` 的 `lernu` host**：better-auth 配置、注册 / 登录 / 登出 / 邮件验证 / 重置密码、AuthEvent 审计都在这里
- **auth schema DDL 唯一由 `apps/server/prisma/auth` 推**；`apps/server/prisma/languages` 只读镜像，`bun run lint:auth-schema-drift` 校验五个 auth 模型的 identity 列
- `BETTER_AUTH_SECRET` 单进程一份；`useSecureCookies` 钉死 `NODE_ENV === "production"`；cookie 域 `.lernu.cc`
- 登录入口唯一：`https://lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`
- 登出在宿主执行；子域不能清父域 cookie（RFC 6265）
- 消费者不挂 `/api/auth/*`，只通过共享 auth 实例读 `getSession`

## 数据库

- Prisma 7 + `@prisma/adapter-pg`，schema 位于 `apps/server/prisma/{auth,languages,ai}`
- 生成：`cd apps/server && bun run db:generate`
- 推送：`bun run db:push-safe`（先跑 auth schema 镜像守卫）
- `findMany` 必须带 `take`；FK 侧显式 `onDelete`；新增 `where`/`orderBy` 确认 `@@index`

## i18n

- 仅 `zh-CN` / `en-US`；cookie `locale`，无 URL locale 段
- 默认 `en-US`；`LanguageSwitcher` 写 cookie 后 reload
- 新增/修改 i18n key 必须同时补全两个 locale
- 翻译调用：`useTranslation()` → `t("namespace.key", { value })`，插值语法 `{{value}}`

## 本地开发

```bash
bun install
bun run dev:server     # http://dev.lernu.cc:43220
bun run dev:lernu      # http://dev.lernu.cc:43230
bun run dev:lang       # http://lang.dev.lernu.cc:43231
bun run dev:music      # http://music.dev.lernu.cc:43232
sudo sh scripts/dev/setup-hosts.sh   # 一次性 /etc/hosts
```

端口：server `43220`，web-lernu `43230`，web-lang `43231`，web-music `43232`。dev 用 HTTP；Vite 的 `/api` 代理到对应 host 的 `:43220`。

## 质量门

```bash
bun test
bun run typecheck
bun run build
bun run lint:auth-schema-drift
bun run lint:docs
```

monorepo 无 CI，上述命令在本地任务完成前执行。

## 部署

单 Docker 镜像（`oven/bun:1.4.5-slim`）：builder 生成 Prisma client、构建三个 Vite 产物；runner 运行 `bun apps/server/src/index.ts`，由 `WEB_ROOT` 提供静态文件。Cloudflare Tunnel 按 host 路由：`lernu.cc`→`127.0.0.1:43220`、`lang`→`43221`、`music`→`43222`（compose 必须保留这三个 loopback 映射）。VPS 绝不编译；本地 `./scripts/deploy.sh` 构建、推送、拉取、重启。细节见 [`docs/ops/DEPLOYMENT.md`](docs/ops/DEPLOYMENT.md)。

## 文档维护

改架构 / 命令 / 环境变量 / 目录时同步更新对应 `AGENTS.md`；改文档体系本身先读 [`docs/standards/AGENTS-SYSTEM.md`](docs/standards/AGENTS-SYSTEM.md)。
