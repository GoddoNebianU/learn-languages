# @lernu/server · Bun + Hono 单后端

lernu.cc 唯一后端进程：Bun 1.4.5 + Hono 4 + Prisma 7 + better-auth + Zod 4 + PostHog。按 `Host` 把请求分流到 `lernu`（登录网关）、`lang`（语言学习）、`music`（音乐工具）三个子 app；生产环境同时用 `WEB_ROOT` 提供三个 Vite 产物。

## 目录

```
src/
├── index.ts            # Bun.serve 入口；env fail-fast；优雅关闭
├── app.ts              # Host 分流 + 全局中间件 + 统一错误契约
├── env.ts              # zod 运行时环境（Bun.env）
├── hosts/{lernu,lang,music}.ts
├── middleware/request-context.ts
├── modules/
│   ├── auth/           # better-auth 宿主、session、AuthEvent、SMTP、IP 限流
│   ├── ai/             # LLM/TTS/缓存/限流/审计/SSE
│   └── languages/      # decks/cards/courses/dictionary/profile/follows/api-keys
├── web/static.ts       # SPA 静态服务 + index.html 回退
└── lib/{logger,errors}.ts
prisma/{auth,languages,ai}/schema.prisma
generated/{auth,languages,ai}/     # prisma-client 产物（gitignored）
```

## 硬约束

- 只有 `src/index.ts` 调 `Bun.serve`；模块 import 时不连接 DB、不读 env（强制者:`bun run typecheck`）
- 业务代码不直接读 `process.env`；一律经 `env.ts` 的 zod 校验（⚠ 未强制）
- auth DDL 只在 `prisma/auth`；`prisma/languages` 只读镜像（强制者:`bun run lint:auth-schema-drift`）
- 每个 Host 子 app 必须安装统一错误处理（强制者:`bun test`）
- 文件 ≤400 行（⚠ 未强制）

## 运行时纪律

- 入口只有 `src/index.ts` 调 `Bun.serve`；不在模块 import 时连接 DB 或读 env。
- 每个请求：`requestContext` → `secureHeaders` → Host 子 app；子 app 各自挂 `attachErrorHandlers`（Hono 子 app 通过 `fetch` 派发时会先吞异常）。
- 错误契约：`AppError`（`{ error: { code, message, requestId, details } }`）；领域层 `ExpectedError/ValidateError/LookUpError` 由 `onError` 映射状态码。
- 日志：`createLogger` 输出结构化 JSON；请求内用 `c.get("logger")`。禁用 winston。
- env 只在 `env.ts` 校验；禁止业务代码直接读 `process.env`。

## Host 分流

| Host 前缀          | 子 app           | 说明                                                                   |
| ------------------ | ---------------- | ---------------------------------------------------------------------- |
| `lang.`            | `createLangApp`  | session 中间件 + AI + languages actions/REST + SPA                     |
| `music.`           | `createMusicApp` | 健康检查 + SPA                                                         |
| 其他（`lernu.cc`） | `createLernuApp` | better-auth `/api/auth/*`、`/api/session`、`/api/logout`、登录网关 SPA |

## 认证

- better-auth 单实例在 `app.ts` 创建，`lernu` 与 `lang` 共享。
- 跨子域 cookie：`domain: "lernu.cc"`、`useSecureCookies: NODE_ENV === "production"`、`session.cookieCache.maxAge = 60`。
- 宿主挂 `auth.handler(c.req.raw)`；消费者只读 `auth.api.getSession`。
- 登出只在宿主：`auth.api.signOut({ headers, asResponse: true })` + AuthEvent。
- `apps/server/prisma/auth` 拥有 auth DDL；`languages` 镜像 identity 列，`bun run lint:auth-schema-drift` 守卫。

## 语言 API

- App 内部 RPC：`POST /api/lang/actions/:name`，统一返回 `{ success, message, code?, data? }`；注册表在 `src/modules/languages/actions/registry.ts`。
- 公共 REST：`/api/v1/decks*`、`/api/v1/cards/*`，Bearer `ll_` API key。
- 课程只读：`/api/lang/courses*`；能力开关：`/api/lang/capabilities`。
- SSE：`POST /api/ai/explain/stream`；浏览器会话可直接调用（同源 cookie），Bearer 供内部调用。

## 命令

<!-- generated:commands -->

| 命令           | 执行                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `dev`          | `PORT=43220 bun --watch src/index.ts`                                                                                     |
| `build`        | `bun build src/index.ts --target=bun --outdir=dist --external pg --external @prisma/client --external @prisma/adapter-pg` |
| `start`        | `NODE_ENV=production bun src/index.ts`                                                                                    |
| `typecheck`    | `tsc --noEmit`                                                                                                            |
| `test`         | `bun test`                                                                                                                |
| `db:generate`  | `for d in prisma/*/; do (cd "$d" && bunx prisma generate) \|\| exit 1; done`                                              |
| `db:push`      | `for d in prisma/auth prisma/languages prisma/ai; do (cd "$d" && bunx prisma db push) \|\| exit 1; done`                  |
| `db:push-safe` | `bun ../../scripts/lint/check-auth-schema-mirror.ts && bun run db:push`                                                   |

<!-- /generated:commands -->

```bash
bun run dev            # PORT=43220 bun --watch src/index.ts
bun run typecheck
bun test
bun run db:generate    # 遍历 prisma/*/ 生成客户端
bun run build          # bun build → dist/（保留 pg/prisma external）
```

## 部署

单镜像运行本服务：`WEB_ROOT=/app/web` 指向三个 Vite `dist`；`docker-compose.yml` 只暴露 `127.0.0.1:43220`。env 见 `apps/server/.env.example`。

## 维护

| 你改了               | 必须同步                                                              |
| -------------------- | --------------------------------------------------------------------- |
| host 路由 / 错误契约 | 本文件 + 根 `AGENTS.md`「主机拓扑」                                   |
| auth 配置            | 根 `AGENTS.md`「认证」+ `apps/web-*/AGENTS.md` 的登录入口             |
| Prisma schema        | 重新 `db:generate`；auth DDL 改动同步 languages 镜像并通过 drift 守卫 |
| AI operation         | `src/modules/ai/contracts.ts` + `services.ts` + routes                |
| env 增删             | `env.ts` + `apps/server/.env.example` + `docs/ops/DEPLOYMENT.md`      |
