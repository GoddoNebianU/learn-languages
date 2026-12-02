# @lernu/server · Bun + Hono 单后端

Learn Languages 的唯一后端进程：Bun 1.4.5 + Hono 4 + Prisma 7 + better-auth + Zod 4。认证、语言 API、AI 路由与 SPA 同源提供。

## 目录

```
src/
├── index.ts            # Bun.serve 入口；env fail-fast；优雅关闭
├── app.ts              # 单 app 组装 + 全局中间件 + 统一错误契约
├── env.ts              # zod 运行时环境（Bun.env）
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
- auth DDL 只在 `prisma/auth`；`prisma/languages` 只读镜像（强制者:`bun run lint:auth-schema-drift`）
- 业务代码不直接读 `process.env`；一律经 `env.ts` 的 zod 校验（⚠ 未强制）
- 外部输入必须先经 Zod 校验（⚠ 未强制）
- 文件 ≤400 行（⚠ 未强制）

## 运行时纪律

- 每个请求：`requestContext` → `secureHeaders` → `sessionMiddleware` → auth / AI / languages 路由 → SPA 回退。
- 错误契约：`AppError`（`{ error: { code, message, requestId, details } }`）；领域层 `ExpectedError/ValidateError/LookUpError` 由 `onError` 映射状态码。
- 日志：`createLogger` 输出结构化 JSON；请求内用 `c.get("logger")`。禁用 winston。

## 认证

- better-auth 单实例；`BETTER_AUTH_URL` 是公开 origin，`trustedOrigins` 由同一 origin + 可选 `EXTRA_TRUSTED_ORIGINS` 派生。
- 单 origin 使用 host-only cookie；生产 `useSecureCookies = true`；`session.cookieCache.maxAge = 60`。
- 宿主挂 `auth.handler` 于 `/api/auth/*`；`/api/session`、`/api/logout`、`/api/forgot-password` 由 `src/modules/auth/routes.ts` 提供。
- `apps/server/prisma/auth` 拥有 auth DDL；`languages` 镜像 identity 列，`bun run lint:auth-schema-drift` 守卫。

## 语言 API

- App 内部 RPC：`POST /api/lang/actions/:name`，统一返回 `{ success, message, code?, data? }`；注册表在 `src/modules/languages/actions/registry.ts`。
- 公共 REST：`/api/v1/decks*`、`/api/v1/cards/*`，Bearer `ll_` API key。
- 课程只读：`/api/lang/courses*`；能力开关：`/api/lang/capabilities`。
- SSE：`POST /api/ai/explain/stream`；同源 cookie 即可调用。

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

## 维护

| 你改了              | 必须同步                                                              |
| ------------------- | --------------------------------------------------------------------- |
| app 组装 / 错误契约 | 本文件 + 根 `AGENTS.md`「主机拓扑」                                   |
| auth 配置           | 根 `AGENTS.md`「认证」+ `apps/web-lang/AGENTS.md` 的登录入口          |
| Prisma schema       | 重新 `db:generate`；auth DDL 改动同步 languages 镜像并通过 drift 守卫 |
| AI operation        | `src/modules/ai/contracts.ts` + `services.ts` + routes                |
| env 增删            | `env.ts` + `apps/server/.env.example` + `docs/ops/SELF-HOSTING.md`    |
