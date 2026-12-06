# Learn Languages

单 git monorepo：1 个 Bun + Hono 后端、1 个 Vite + React 前端、3 个共享包。Bun workspaces 管理依赖，Docker 部署。本文件是 **monorepo 宪法**；各 app / package 的 `AGENTS.md`（L1）是地方法，冲突时地方法优先。

```
apps/server          # Bun + Hono 单后端：auth + languages + AI
apps/web-lang        # Vite SPA：语言学习 + 登录 / 注册 / 找回密码
packages/design-system   # 纯展示原语（Radix + CVA + Tailwind tokens）
packages/i18n            # 仅 zh-CN / en-US：locale cookie + 极简翻译
packages/config          # 共享 tsconfig / 构建基础配置
```

## 任务路由

| 你要做什么                | 先读                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| 改后端 / 加 API / 改 auth | [`apps/server/AGENTS.md`](apps/server/AGENTS.md)                       |
| 改语言学习 / 登录前端     | [`apps/web-lang/AGENTS.md`](apps/web-lang/AGENTS.md)                   |
| 改设计系统                | [`packages/design-system/AGENTS.md`](packages/design-system/AGENTS.md) |
| 改 i18n                   | [`packages/i18n/AGENTS.md`](packages/i18n/AGENTS.md)                   |
| 改构建配置                | [`packages/config/AGENTS.md`](packages/config/AGENTS.md)               |
| 自托管 / 部署             | [`docs/ops/SELF-HOSTING.md`](docs/ops/SELF-HOSTING.md)                 |
| 改文档 / 新建 AGENTS.md   | [`docs/standards/AGENTS-SYSTEM.md`](docs/standards/AGENTS-SYSTEM.md)   |

## 主机拓扑

单 origin：认证、语言 API、AI 路由与 SPA 都由 `apps/server` 在同一个公开 origin 提供。登录页与其他页面同源（例如 `https://lang.example.com/login`），session cookie 是 host-only，不需要跨子域 SSO。公开 origin 由 `BETTER_AUTH_URL` 配置，不写死在代码里。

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

## 认证

- better-auth 单实例在 `apps/server/src/modules/auth/`；注册 / 登录 / 登出 / 邮件验证 / 重置密码都在同一 origin
- auth schema DDL 唯一由 `apps/server/prisma/auth` 推；`apps/server/prisma/languages` 只读镜像，`bun run lint:auth-schema-drift` 校验五个 auth 模型的 identity 列
- `BETTER_AUTH_SECRET` 单进程一份；`useSecureCookies` 钉死 `NODE_ENV === "production"`
- 登录入口：同源 `/login?redirect=<站内路径>`；登出：同源 `/logout`
- 消费者不挂 `/api/auth/*`，只通过共享 auth 实例读 `getSession`

## 数据库

- Prisma 7 + `@prisma/adapter-pg`，schema 位于 `apps/server/prisma/{auth,languages,ai}`
- 生成：`cd apps/server && bun run db:generate`
- 推送：`bun run db:push-safe`（先跑 auth schema 镜像守卫）
- `findMany` 必须带 `take`；FK 侧显式 `onDelete`；新增 `where`/`orderBy` 确认 `@@index`

## i18n

- 仅 `zh-CN` / `en-US`；cookie `locale`，无 URL locale 段
- 默认 `en-US`；语言切换写入 cookie 后 reload
- 新增/修改 i18n key 必须同时补全两个 locale
- 翻译调用：`useTranslation()` → `t("namespace.key", { value })`，插值语法 `{{value}}`

## 本地开发

```bash
bun install
bun run dev:server     # http://localhost:43220
bun run dev:lang       # http://localhost:43231（/api 代理到 :43220）
```

需要本地 Postgres；复制 `apps/server/.env.example` 为本地 `.env` 并填写 `DATABASE_URL` 等。

## 质量门

```bash
bun test
bun run typecheck
bun run build
bun run lint
bun run lint:auth-schema-drift
bun run lint:docs
```

CI 仅负责生产部署（`.github/workflows/deploy.yml`）；质量门仍需在本地任务完成前执行。

## 部署

单 Docker 镜像：builder 生成 Prisma client 并构建 `apps/web-lang`；runner 运行 `bun apps/server/src/index.ts`，由 `WEB_ROOT` 提供静态文件。通用自托管步骤见 [`docs/ops/SELF-HOSTING.md`](docs/ops/SELF-HOSTING.md)。具体 VPS / 域名 / 镜像仓库配置属于部署环境，不写入仓库。

## 许可

MIT。见 [`LICENSE`](LICENSE)。
