# LEARN-LANGUAGES

全栈语言学习平台。AI 翻译、词典、TTS、课程系统、牌组背单词。技术栈：Next.js 16 App Router + React 19 + Compiler + TypeScript 6 + Tailwind CSS v4 + Zod v4 + Prisma 7（multiSchema：`learn-languages` 业务 + `auth` 只读镜像）+ better-auth（**auth 消费者**，登录跳 `lernu.cc`）+ next-intl（8 语言）+ ESLint ^9。本仓库只管 `learn-languages` 业务 schema，auth schema 只读镜像（DDL 由 learn-everything 宿主推），见「认证」。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

| #   | 命令                          | 作用                                                                                  |
| --- | ----------------------------- | ------------------------------------------------------------------------------------- |
| 1   | `pnpm lint`                   | 代码质量                                                                              |
| 2   | `pnpm lint:auth`              | 认证守卫检查（server action 须有 getCurrentUserId/callAI，`// @public` 豁免公开函数） |
| 3   | `pnpm lint:auth-schema-drift` | auth schema 镜像漂移自检（消费者禁止推 auth DDL）                                     |
| 4   | `pnpm lint:ai-gateway`        | AI 网关检查（禁止绕过 `callAI` 直连 LLM/TTS）                                         |
| 5   | `pnpm lint:i18n`              | i18n 死键 + 翻译完整性检查                                                            |
| 6   | `pnpm lint:max-lines`         | 文件行数检查                                                                          |
| 7   | `pnpm build`                  | 构建验证（依赖 UserProfile 关系，schema 变更须先 db push 两库）                       |
| 8   | `git commit`                  | 提交改动                                                                              |

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。lint/build 失败说明改动有问题。改动后确认新功能的用法是否在本文档中体现。删除/重命名文件时，必须同步更新引用该文件的测试和导入。`lint:auth-schema-drift` 也会被 `.husky/pre-push` 钩子 + `pnpm db:push-safe` 强制——任何 `git push` / `db push` 前都会拦截漂移的 auth 镜像。

## 硬约束

- 所有 AI 调用必须经过 `callAI` 网关（`src/lib/ai/gateway.ts`）。禁止在 action 中直接 import `src/lib/ai/` 下的 orchestrator/llm/tts（强制者:`lint:ai-gateway`）
- 所有 server action 必须有认证检查（`getCurrentUserId` / `callAI`）。公开函数用 `// @public` 标记豁免（强制者:`lint:auth`）
- 所有 API 路由必须校验 ownership（GET 也不例外），请求体用 Zod 校验（⚠ 未强制）
- schema 不允许裸 FK，必须用 Prisma relation + `onDelete` 规则（⚠ 未强制）
- `.ts` / `.tsx` 不超过 400 行（强制者:`lint:max-lines`）。超限时优先拆分为职责单一的多个模块/文件，不要靠删注释、压缩逻辑、合并行来硬塞进限制
- schema 变更时先 `pnpm db:push-safe` 到 `.env` 和 `.env.production` 两个库（消费者禁止推 auth DDL，守卫在前）（强制者:`lint:auth-schema-drift`——禁推 auth DDL 守卫部分；两库推送流程未强制）
- 新增/修改 i18n key 时必须同时补全所有 `SUPPORTED_LOCALES` 的翻译（8 语言，见 `src/config/i18n.ts`；机制见根 `AGENTS.md`「i18n 共享约定」）。缺失即失败，不走 baseline（缺失翻译永远是 bug）（强制者:`lint:i18n`——跨语言 key 完整性 + 空值占位符 null/`""`/纯空白）
- 所有外部数据（LLM 输出、第三方 API 响应、缓存读取、`JSON.parse` 非可信输入）必须用 Zod 校验后再使用。`parseAIGeneratedJSON<T>()` 显式传 schema 校验；AI 缓存读取在 learn-ai 服务端自动按 `OPERATION_SCHEMAS` 注册表（`apps/learn-ai/src/modules/ai-cache/ai-cache-schemas.ts`）校验，新增 operation 必须登记 schema（`satisfies Record<AiOperation, ZodType>` 编译期强制完整性）（⚠ 未强制）
- **Zod v4 `.optional()` 不接受 `null`**：Zod v4 的 `.optional()` 严格只允许 `T | undefined`，不含 `null`。外部 API 返回 `null` 的字段（如 DeepSeek 流式 chunk 的 `"usage": null`）必须用 `.nullish()`（`= .nullable().optional()`，接受 `T | null | undefined`）。`.optional()` 会导致 `safeParse()` 静默失败，流式场景下表现为「数据到达但零输出、`finish_reason` 为 `null` 也不报错」——极难排查。写 schema 时对每个可能为 null 的外部字段逐一检查（⚠ 未强制）
- `prisma.*.findMany()` 在可增长表上必须有 `take` 限制（用户数据默认 200，decks 500）。禁止无限制 `findMany`（⚠ 未强制）
- Server Component 禁止将原始密钥（API key、密码、token）作为 prop 传给 Client Component。必须经 service 层 `maskSecret()` 脱敏后再传（⚠ 未强制）
- 用户输入拼入文件系统路径时必须先做白名单校验。禁止 `path.join(DIR, userInput, ...)` 未经校验直接访问文件系统（⚠ 未强制）
- 新增 `where` / `orderBy` 查询模式时，确认 `schema.prisma` 有对应的 `@@index`。高频查询（如每次 AI 调用的限流 count）必须有复合索引（⚠ 未强制）

## 架构不变量

### 模块三层

业务模块遵循 action → service → repository 三层：

```
src/modules/{name}/
├── {name}-action.ts       # Server Actions, "use server"
├── {name}-action-dto.ts   # Zod schemas + 类型
├── {name}-service.ts      # 业务逻辑
├── {name}-service-dto.ts  # Service 类型
├── {name}-repository.ts   # Prisma 查询
└── {name}-repository-dto.ts
```

组件分为两层：设计原语由 `@goddonebianu/design-system` 包提供（monorepo workspace 包 `workspace:*`，CVA + Radix 基础组件，导入路径 `@goddonebianu/design-system/{name}`；`cn` 从 `@goddonebianu/design-system/cn`、`ThemeProvider`/`useTheme` 从 `@goddonebianu/design-system/theme-provider` 消费），业务组件位于 `src/components/{ui,layout,follow}/`。页面专属组件随 page.tsx 放置，不放到 `src/components/`。接线细节见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。

`page.tsx` 是薄壳组件：如果页面需要客户端交互，提取 `*Client.tsx` 组件，`page.tsx` 只负责渲染壳和传递初始 props，不应超过 ~50 行。禁止在 `page.tsx` 中堆砌 10+ 个 state 和复杂业务逻辑。

### AI 网关：`callAI()`（HTTP 客户端 → learn-ai 服务）

AI 执行在独立服务 [`apps/learn-ai`](../../apps/learn-ai/AGENTS.md)（Hono），**本仓库不含任何 LLM/TTS 代码**。`callAI()` 是 HTTP 客户端，签名不变（operation + params + forceRefresh），认证在本端（session cookie）完成后把 `userId` 随请求体传给服务；AI 执行 / 缓存 / 限流 / 审计全在 learn-ai：

```typescript
const result = await callAI<ServiceOutputTranslateText>(
  "translate",
  { sourceText, sourceLanguage, targetLanguage, needIpa },
  forceRefresh
);
```

- **结构上不可能绕过网关**：LLM/TTS 代码不在本仓库。新增 operation 在 learn-ai 的 `AiOperation` + `OPERATION_SCHEMAS` + routes executors 三处登记，本端 `callAI` 泛型即用
- **TTS**：`synthesizeTts(text, voice, forceRefresh)` server action 保持同名同路径（`@/lib/ai/tts`，`useAudioPlayer` 零改动），内部调服务
- **讲解流**：`/api/explain/stream` 是 SSE 代理（本端认证 → 转发 learn-ai → 透传 stream），客户端 `useExplainStream` 零改动
- **用量**：`actionGetUsage`（`@/modules/rate-limit/rate-limit-action`）读 learn-ai 的 `/api/ai/usage`
- **env**：`AI_SERVICE_URL`（prod 默认 `http://learn-ai:3000`，dev `http://localhost:43225`）+ `AI_SERVICE_SECRET`（与 learn-ai 同值，`pnpm check-invariants` 强制）
- **TTS 细节**：`voice` 决定音色（`"male"` / `"female"`，默认 female，一律 young adult）；课程对话行 / 文章的 `gender` 字段为必选项，标记朗读者性别传入。客户端 `useAudioPlayer` 仅持有当前一条音频 blob（同会话复用；切换文本/刷新后服务端 AiCache 重新走 base64 → blob）

### 数据库

```bash
# schema 变更（只推 learn-languages schema；auth schema 由 learn-everything 宿主管）
DATABASE_URL=dev_db_url  pnpm db:push-safe   # 守卫在前，auth 镜像 drift 则不执行
DATABASE_URL=prod_db_url pnpm db:push-safe
```

- 用 `prisma db push`，不用 migration；**消费者必须用 `pnpm db:push-safe`**（`lint:auth-schema-drift && prisma db push`），不用裸 `db push`
- Prisma 7 `prisma-client` 生成器，PrismaPg adapter，输出到 `generated/prisma/`；`datasource.schemas = ["auth", "learn-languages", "public"]`（auth 镜像只读 + enum 在 public）
- `UserProfile`（`learn-languages.user_profile`）：`bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 的家，与 `auth.User` 一对一（`userId` 关联，`onDelete: Cascade`）。repository 层 flatten/split-write 吸收 schema 变化，action/service 零感知。**build 依赖 UserProfile 关系**：schema 变更（加列/改关系）须先 `db:push-safe` 两库再 build，否则 typecheck 报 `userProfile` 字段缺失
- **auth schema 只读镜像**：4 身份模型（User/Session/Account/Verification）+ AuthEvent 必须镜像，identity 列与宿主一致；本仓库的 back-relations（decks/follows/...）按 consumer 设计 diverge，drift 守卫忽略 relation 字段只比 identity 列（守卫机制见 [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md#漂移守卫runDriftCheck-mode))

## 关键业务规则

- SpeakButtons（`src/components/ui/SpeakButtons.tsx`）是项目唯一 TTS UI 组件，所有朗读场景必须用它，禁止内联按钮
- 文本讲解（text explainer）：课程页对话/文章中点词时弹出双面板浮窗（`LessonExplorerOverlay`），左侧 `DictionaryPanel` 查词、右侧 `TextExplainerPanel` 讲解该词所在句子（对话行）或段落（文章段）。讲解输出为 Markdown（翻译/句型句式/逐词变形/补充讲解四部分），走流式接口 `/api/explain/stream`（SSE），客户端 `useExplainStream` hook 增量渲染——用户看到文字逐 token 出现。缓存命中时整条一次性返回。流式路由内联复刻 callAI 关注点（认证 `getCurrentUserId` → 限流 → 缓存 → DeepSeek `stream:true` → 累积 → 写缓存），因为 `callAI` 是同步的、不支持流式。讲解的文本单元 = 对话行 `line.text`（对话）或 markdown `<p>` 段落（文章），由 `ClickableWords` 的 `context` 参数自动携带。课程页用 `useLessonWordExplorer`；背诵用 `useDictionaryLookup`（单词典浮窗）。`DictionaryPanel` 从 `DictionaryModal` 抽取，两者共享同一面板组件
- 能力系统：服务端用 `@/lib/capability`（`hasCapability(name)`, `getServices()`），客户端用 `@/lib/capability/capability-store`（`useCapabilityStore`）。不能混用。开关由 `src/lib/env.ts` 的 `ENABLE_*` env 变量控制，改值需 redeploy
- Course-Chapter-ChapterItem 三级结构：官方课程以 JSON 文件存放在 `src/data/courses/{course-slug}/`（`meta.json` + 每课 JSON）。运行时通过 `src/modules/course/course-data.ts` 加载器读取，用 `lessonContentSchema` 校验。课程/章节/课时用稳定字符串 slug ID（如 `"uyghur"`、`"ch01"`、`"l01"`）。用户数据（报名/进度/评论/评分）经字符串 slug 引用，DB 无课程表。课程词汇运行时由 `getChapterItem`/`getChapterVocabulary` 直读 JSON，不持久化到 DB
- 课程内容管线（外部仓库）：课程 JSON 与插图由独立仓库 course-generator（`~/Code/course-generator`，与 lernu.cc 平级）生成，产出课程包 zip 提交在本仓库 `course-packages/` 目录；`postinstall` 与 `dev`/`build` 前置步骤自动运行 `pnpm unpack:courses`（`scripts/courses/unpack-courses.ts`）——契约校验（Ajv + schemaVersion）+ sha256 校验和通过后解包到 `src/data/courses/{slug}/` 与 `public/courses/{slug}/illustrations/`（两目录已 gitignore，是编译期派生产物，勿手改；再生成/新课程一律走 course-generator）。解包时 zip 内 `lessons/` 拍平、`meta.json` 从包 manifest 派生，运行时加载器（`src/modules/course/course-data.ts`）零改动。两仓唯一耦合点是 `contracts/course-package.schema.json`（双仓字节一致的 vendored 副本，schemaVersion 不匹配即编译期失败）；`tests/course-packages.test.ts` 同时锁住「契约 ⇄ 运行时 zod schema」不漂移。插图约定：每课 JSON 可有 `illustration: { path, alt }` 字段（可选），PNG 为 `public/courses/{slug}/illustrations/{lesson-id}-{dialogue|article}.png`（512×512，FLUX 生成；风格统一与人物一致性由生成仓库的 ILLUSTRATION_STYLE_BASE 常量和 per-course 角色名册保证，名册随包分发为 roster.json）。本仓库其余内容生成工具（library-gen / model-bakeoff / seed）的入口与产出映射见 [`scripts/AGENTS.md`](scripts/AGENTS.md)
- 语法板块（multi-language 容器）：内容以 JSON 存放在 `src/data/grammar/{lang}/`（`manifest.json` + `outlines/*.json` + `tables/*.json`），运行时通过 `src/lib/grammar/grammar-data.ts` 静态 import + `grammarPageSchema`（Zod，`src/lib/grammar/grammar-schema.ts`）模块加载时 parse。路由：`/grammar`（语言选择）+ `/grammar/[language]`（章节目录，manifest 索引）+ `/grammar/[language]/[chapter]`（单章详情，generateStaticParams 枚举所有 manifest 条目）。新增语言：(1) 在 `src/app/(learn)/grammar/grammar-languages.ts` 把 `available` 设 true，(2) 建 `src/data/grammar/{slug}/`，(3) 在 `src/lib/grammar/` 加 `get{Lang}AllPages()`/`get{Lang}Manifest()`，(4) 在 `[language]/page.tsx` 与 `[language]/[chapter]/page.tsx` 分派。内容固定中文 + 内联老维文（不随 UI locale 切换）；老维文（阿拉伯字母区段）自动 RTL 由 `src/lib/grammar/grammar-rtl.ts` 的 `UG_RE` + `segmentByScript()` 驱动，`EnrichedText` 包 `<span dir="rtl" class="font-ug">`。`font-ug` utility 由 `@lernu/shared-business/globals.css` 的 `--font-ug` 主题 token（`@theme inline`，链 UKIJ/Alkatip/Scheherazade/Amiri，回落到 `next/font/local` 预加载的 `public/fonts/NotoNaskhArabic-VariableFont_wght.ttf`，配置在 `src/app/fonts.ts`）生成；本仓库 globals.css 经 `@import "@lernu/shared-business/globals.css"` 引入该 token，`.font-ug` class 规则（字号/行高）仍在 `src/app/globals.css`。注意：课程模块内嵌的 `lesson.grammar`（课时 grammar markdown 字段，`course-content-schemas.ts`）与本板块完全无关，命名冲突但独立维护

## 共享工具清单（写新代码前先查）

跨切面问题必须统一解决，禁止到处复制粘贴。3 个及以上地方做同样的事 → 抽成共享工具/hook。先在正确的抽象层写好基础设施（`src/lib/` 或 `src/hooks/`），再把每个调用点改成一行调用。

- **错误处理与结果**：`withActionErrorHandling()`（action try/catch HOF）、`errorMessage(e, fallback?)`、`UNAUTHORIZED_RESULT` / `UNKNOWN_ERROR_RESULT`（`@/lib/action-result`）
- **认证与结果**：`getCurrentUserId()`（`@/modules/shared/action-utils`）、`withActionErrorHandling()` / `UNAUTHORIZED_RESULT`（`@/lib/action-result`）
- **UI 组件**：`SpeakButtons`（项目唯一 TTS 组件）、`PageHeader`（统一页面头部）
- **AI 网关**：`callAI()`（统一入口，含认证/缓存/限流/日志）；未登录报错统一用 `isUnauthorizedMessage()` + `useAuthToast()` 检测提示，不在每处手写 toast

## 认证（auth 消费者）

**本仓库是 better-auth 的消费者**（thin consumer）。auth 生命周期（signup、邮件验证、IP 限流、signup/login hooks、AuthEvent 审计）全在 learn-everything 宿主（`lernu.cc`）。Session 在宿主签发，经 `.lernu.cc` 跨子域 cookie 共享；lang 只需用同 DB + 同 `BETTER_AUTH_SECRET` 校验那个 cookie。**消费者共性约束（登录入口 / secure cookies / username plugin / signOut 两步 / 禁推 auth DDL / secret 同值）见 [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md#消费者职责learn-languages--learn-together-共六条单一真源)，下文只列本仓库特有点。** 详细机制见根 `AGENTS.md`「SSO 架构」。

`getCurrentUserId()`（`@/modules/shared/action-utils`）永不抛错：`const userId = await getCurrentUserId(); if (!userId) return UNAUTHORIZED_RESULT;`。公开内容对未登录用户开放；AI 功能和个人内容需要登录。`src/lib/auth/index.ts` 用 `createConsumerAuth()` 工厂（`@lernu/auth-tooling`）创建薄实例——共享 SSO 配置（secure cookies / cookie 域 / trusted origins / plugins）焊在工厂里，只传 `prisma` + `secret` + `baseURL` + `nodeEnv`。**无** signup/emailVerification/hooks/databaseHooks——只 `auth.api.getSession` 读 session。

**本仓库特有点：**

- **登录 redirect 构造**：`src/lib/auth-redirect.ts` 的 `loginRedirectUrl(currentPath)` 统一构造（复用 `NEXT_PUBLIC_BASE_URL` 拼绝对目标，禁止散落手写 `encodeURIComponent`）。`NEXT_PUBLIC_BASE_URL` 生产必须设（`https://lang.lernu.cc`），未设时回退相对路径（dev 友好，prod 会丢子域）
- **`auth-client.ts` 仅 SecuritySection 使用**：`authClient.changePassword()` 是唯一保留的客户端 auth 调用（写操作，调宿主 `/api/auth/reset-password`）。session 读取改为 RSC 父组件调 `auth.api.getSession` 后传 prop——不再跨子域轮询
- **profile/streak 读写 `UserProfile`（split-write + flatten-read）**：`bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 已从 `auth.User` 迁到 `learn-languages.UserProfile`。`auth-repository.ts` 用 `select: { ...USER_IDENTITY_SELECT, userProfile: {...} }` 查关联，再 `flattenUserProfile()` 展平回原 DTO shape（action/service/consumer 零改动）。写用 split-write：`displayUsername`/`image` 写 `prisma.user.update`，`bio` 写 `prisma.userProfile.upsert`，包在 `$transaction` 里。`displayUsername` **留在 `auth.User`**（`username()` 插件身份字段，与 `username` 成对），不可误移到 UserProfile。无 profile 行的新用户 streak 返回 `{0,0,null}` default（匹配 `@default(0)` 列语义 + caller 控制流）

## secrets

密钥存 `secrets/` 目录（VPS / TCR / Cloudflare / Postgres 拓扑 / 端口 / git / 镜像源，均被 gitignore）。本 app 的密钥（`BETTER_AUTH_SECRET`、`LLM_API_KEY`、`TTS_API_KEY` 等）以 `.env` / `.env.production` 为单一来源，不重复存放于 `secrets/`。无脚本 source secrets 文件。

## 命令

<!-- generated:commands -->

| 命令                     | 执行                                                            |
| ------------------------ | --------------------------------------------------------------- |
| `dev`                    | `tsx scripts/courses/unpack-courses.ts && next dev`             |
| `build`                  | `tsx scripts/courses/unpack-courses.ts && next build`           |
| `start`                  | `next start`                                                    |
| `test`                   | `vitest run`                                                    |
| `lint`                   | `eslint`                                                        |
| `lint:i18n`              | `tsx ../../scripts/lint/find-unused-i18n-keys.ts --check`       |
| `lint:max-lines`         | `tsx ../../scripts/lint/check-file-length.ts`                   |
| `lint:auth`              | `tsx scripts/lint/check-auth.ts`                                |
| `lint:ai-gateway`        | `tsx scripts/lint/check-ai-gateway.ts`                          |
| `lint:auth-schema-drift` | `tsx scripts/lint/check-auth-schema-drift.ts`                   |
| `db:push-safe`           | `tsx scripts/lint/check-auth-schema-drift.ts && prisma db push` |
| `typecheck`              | `tsc --noEmit`                                                  |
| `format`                 | `prettier --check .`                                            |
| `format:fix`             | `prettier --write .`                                            |
| `unpack:courses`         | `tsx scripts/courses/unpack-courses.ts`                         |
| `postinstall`            | `prisma generate && tsx scripts/courses/unpack-courses.ts`      |

<!-- /generated:commands -->

## 维护

| 你改了                  | 必须同步                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `callAI` 签名 / AI 缓存 | 「架构不变量 · AI 网关」节                                                              |
| schema 变更             | 「架构不变量 · 数据库」+（auth 镜像时）根 `AGENTS.md`「SSO 架构」                       |
| 新增 lint               | 「任务完成流程」表                                                                      |
| 认证接线                | 「认证」节 + [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md) |
| 新增功能                | 「关键业务规则」                                                                        |

通用工程纪律（禁 as any / React Compiler / `.then()` 无 `.catch()` 等）见根 `AGENTS.md`「通用代码纪律」。
