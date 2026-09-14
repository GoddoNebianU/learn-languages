# LEARN-AI · AI 网关服务（Hono）

learn-languages 的 **AI 网关独立服务**。技术栈：Hono + @hono/node-server + tsx 运行时 + Prisma 7（`learn-ai` schema）+ zod + posthog-node/@posthog/ai。**不是 Next.js app**——无 React、无 RSC、无 next build；`build` = `tsc --noEmit`，`start` = `tsx src/index.ts`。部署为 compose service `learn-ai`（host 端口 43225 仅 dev 暴露，CF 不路由；learn-languages 经 `http://learn-ai:3000` 访问）。

## 职责边界（防止两头重复实现）

本服务拥有 **AI 执行 + 缓存 + 限流 + AI 审计**：

- **执行**：LLM/TTS 调用（`src/lib/ai/`：llm/tts/dictionary/explain/translator orchestrators）——learn-languages **不含任何 LLM/TTS 代码**（结构上不可能绕过网关直连）。
- **缓存**：`learn-ai.ai_cache`（`src/modules/ai-cache/`）——operation+params 键，TTL 90 天。
- **限流**：`learn-ai.ai_activity_log` 计数（`src/modules/rate-limit/` + `src/modules/activity/`）——daily 上限按 userId。
- **可观测**：`src/lib/observability/`（PostHog $ai_generation/$ai_trace）。

learn-languages 拥有 **认证 + 调用编排**：`callAI()` 是 HTTP 客户端（同签名），user 经 session cookie 认证后随请求体传 `userId`。

## API（全部 Bearer `AI_SERVICE_SECRET`）

| 路由                     | 方法 | 说明                                                                                             |
| ------------------------ | ---- | ------------------------------------------------------------------------------------------------ |
| `/health`                | GET  | 存活探针（无鉴权）                                                                               |
| `/api/ai/:operation`     | POST | translate / dictionary / ipa / language / tts；body `{input, forceRefresh, userId}` → `{output}` |
| `/api/ai/explain/stream` | POST | SSE 讲解流（**必须先于 `/:operation` 注册**）；body 同上                                         |
| `/api/ai/usage?userId=`  | GET  | daily 用量（settings/usage 页面数据源）                                                          |

## 硬约束

- **禁新增路由不带 Bearer 鉴权**（`src/lib/auth.ts` middleware 已挂 `/api/ai/*`；新增 `/health` 外的公开路由要显式论证）（⚠ 未强制）。
- **所有 AI 结果必须经 `runAiOperation` 管线**（缓存→限流→执行→写缓存→审计）；`runAiOperation` 在 `src/lib/ai/gateway.ts`。新增 operation：`AiOperation` 联合 + `OPERATION_SCHEMAS`（`src/modules/ai-cache/ai-cache-schemas.ts`）双登记（⚠ 未强制）。
- **userId 必须来自请求体**——本服务不解析 cookie、不做用户认证（`getCurrentUserId` stub 会 throw，防误用）（⚠ 未强制）。
- **AI_SERVICE_SECRET 与 learn-languages 同值**（强制者:根 `pnpm check-invariants`）。
- 业务表在 `learn-ai` schema（`ai_cache` / `ai_activity_log`）；schema 变更 `prisma db push` 只推本 schema（⚠ 未强制）。
- `.ts` 不超过 400 行，超限拆分而非压缩硬塞（强制者:`lint:max-lines`）。

## 查找指引

| 任务               | 位置                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| 网关管线           | `src/lib/ai/gateway.ts`（`runAiOperation`）                                |
| LLM 调用           | `src/lib/ai/llm.ts`（`getAnswer`/`getAnswerStream`，DeepSeek 兼容 OpenAI） |
| TTS                | `src/lib/ai/tts.ts`（`ttsExecutor`，inference.sh OmniVoice）               |
| 翻译/词典/讲解编排 | `src/lib/ai/{translator,dictionary,explain}/`                              |
| 缓存               | `src/modules/ai-cache/`（`getCached`/`setCached`/`OPERATION_SCHEMAS`）     |
| 限流 + 审计        | `src/modules/rate-limit/` + `src/modules/activity/`                        |
| 路由               | `src/routes/index.ts`                                                      |
| 环境变量           | `src/env.ts`（纯 zod；启动 fail-fast）                                     |

## 命令

本机 dev 用 `PORT=43225`（容器内监听 :3000，learn-languages 经 compose 网络 `http://learn-ai:3000` 访问）。

<!-- generated:commands -->

| 命令             | 执行                                          |
| ---------------- | --------------------------------------------- |
| `dev`            | `tsx watch src/index.ts`                      |
| `build`          | `tsc --noEmit`                                |
| `postinstall`    | `prisma generate \|\| true`                   |
| `start`          | `tsx src/index.ts`                            |
| `test`           | `vitest run`                                  |
| `lint`           | `eslint src`                                  |
| `lint:max-lines` | `tsx ../../scripts/lint/check-file-length.ts` |
| `typecheck`      | `tsc --noEmit`                                |

<!-- /generated:commands -->

## 部署

独立 Dockerfile（`apps/learn-ai/Dockerfile`，context 仓库根）：builder 里 `pnpm --filter learn-ai --prod deploy /out`（**非 legacy**，依赖 `injectWorkspacePackages: true`）产出隔离 node_modules，runner 只 COPY `/out` + `tsx src/index.ts` 运行。postinstall 是 `prisma generate || true`（本地 install 自动生成；deploy 场景 prisma CLI 不在 prod 依赖里，失败静默）。必需 env（`.env.production`）：`DATABASE_URL`（lernu 库）、`AI_SERVICE_SECRET`（与 learn-languages 同值）、`LLM_API_KEY/LLM_API_URL/LLM_MODEL_NAME`、`TTS_API_KEY`。**本地 dev 的 `.env` 必须从 `.env.production` 复制真实 `LLM_API_KEY`/`TTS_API_KEY`**——占位符值（如 `dev-tts-key`）非空即被视为"已配置"，会真实外呼 provider 并失败（TTS 报 "AI request failed"），而不是优雅降级。可选 `RATE_LIMIT_DAILY_LIMIT`（默认 3000）、`LLM_MAX_TOKENS`（默认 4096，所有 LLM 请求的输出上限）、`NEXT_PUBLIC_POSTHOG_*`。

## 维护

| 你改了         | 必须同步                                                                       |
| -------------- | ------------------------------------------------------------------------------ |
| operation 增删 | `AiOperation` + `OPERATION_SCHEMAS` + `src/routes/index.ts` executors 三处     |
| callAI 签名    | learn-languages `src/lib/ai/gateway.ts`（HTTP 客户端）                         |
| env 增删       | learn-ai `.env(.production)` + 根 `pnpm check-invariants`（AI_SERVICE_SECRET） |
| schema 变更    | `prisma db push`（learn-ai schema，dev + prod）                                |
