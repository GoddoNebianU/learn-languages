# LEARN-LANGUAGES

全栈语言学习平台。AI 翻译、词典、TTS、课程系统、牌组背单词。Next.js 16 App Router + PostgreSQL + better-auth（**auth 消费者**，登录跳 `lernu.cc`）+ next-intl。本仓库只管 `learn-languages` 业务 schema，auth schema 只读镜像（DDL 由 learn-everything 宿主推），见「认证」。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

```
1. pnpm lint                  # 代码质量
2. pnpm lint:auth             # 认证检查
3. pnpm lint:auth-schema-drift # auth schema 镜像漂移自检（消费者禁止推 auth DDL）
4. pnpm lint:ai-gateway       # AI 网关检查
5. pnpm lint:i18n             # i18n 死键 + 翻译完整性检查
6. pnpm lint:max-lines        # 文件行数检查
7. pnpm build                 # 构建验证（依赖 UserProfile 关系，schema 变更须先 db push 两库）
8. git commit                 # 提交改动
```

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。lint/build 失败说明改动有问题。改动后确认新功能的用法是否在本文档中体现。删除/重命名文件时，必须同步更新引用该文件的测试和导入。`lint:auth-schema-drift` 也会被 `.husky/pre-push` 钩子 + `pnpm db:push-safe` 强制——任何 `git push` / `db push` 前都会拦截漂移的 auth 镜像。

## 工程原则

动手前先想清楚体系，再写代码。每段代码都要经得起复用、变更和审查——下面是底线纪律，硬约束与反模式是其具体落地。

- **体系化思考**：改之前先理解全局，定位改动应落在哪一层（`src/lib/` 基础设施 / `src/hooks/` / `src/modules/` 业务层 / 调用点）。修根因，不修症状；涉及多模块时先理清数据与调用路径再动手
- **高内聚低耦合**：一个模块只承担一个职责。依赖抽象而非实现，跨层只通过明确接口通信。业务模块严格遵循 action → service → repository 三层（见「模块架构」），跨切面逻辑沉淀到 `src/lib/` 或 `src/hooks/`
- **模块化思维**：按职责切分文件，每个文件小而独立、可单独测试。复杂流程拆成可组合的阶段（纯函数优先：可测、确定性、无副作用），编排层只负责串联，不掺业务
- **优雅**：用问题最简单正确的表达——顺序依赖就用顺序循环，别硬套并行框架；条件分支膨胀就重构为策略表。命名自解释，让代码讲清「在做什么」，注释只留代码无法表达的「为什么」与非显然约束
- **可复用**：同一逻辑出现 3 次以上，抽成共享工具/hook 一次写好，调用点收成一行（见「修改原则」的工具清单）。禁止复制粘贴
- **健壮**：所有外部数据（LLM/API/缓存/`JSON.parse` 非可信输入）经 Zod 校验后再用；错误显式处理，不留空 catch、不吞异常；不偏离类型的 happy path 之外留死角
- **拒绝屎山**：不为省事或嫌麻烦写「先这样吧」的临时方案——临时代码会变永久债。宁可多花时间把抽象做对，也不靠删注释、压缩逻辑、合并行、`as any` 把问题塞进现有结构。文件超 400 行就拆模块，别硬塞

## 硬约束

- 所有 AI 调用必须经过 `callAI` 网关（`src/lib/ai/gateway.ts`）。禁止在 action 中直接 import `src/lib/ai/` 下的 orchestrator/llm/tts。`lint:ai-gateway` 强制检查
- 所有 server action 必须有认证检查（`getCurrentUserId` / `callAI` / `verifyAdminSession`）。`lint:auth` 强制检查；公开函数用 `// @public` 标记豁免
- 所有 API 路由必须校验 ownership（GET 也不例外），请求体用 Zod 校验
- schema 不允许裸 FK，必须用 Prisma relation + `onDelete` 规则
- `.ts` / `.tsx` 不超过 400 行（`lint:max-lines` 强制）。超限时优先拆分为职责单一的多个模块/文件，不要靠删注释、压缩逻辑、合并行来硬塞进限制
- schema 变更时先 `pnpm db:push-safe` 到 `.env` 和 `.env.production` 两个库（消费者禁止推 auth DDL，守卫在前）
- AI 相关代码统一在 `src/lib/ai/`（`gateway`、`llm`、`tts`、`orchestrators`），不再使用 `bigmodel/` 或 `providers/llm|tts`
- 新增/修改 i18n key 时必须同时补全所有 `SUPPORTED_LOCALES` 的翻译（8 语言：en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE，见 `src/config/i18n.ts`）。`lint:i18n` 校验跨语言 key 完整性 + 空值占位符（null / `""` / 纯空白），缺失即失败，不走 baseline（缺失翻译永远是 bug）
- 所有外部数据（LLM 输出、第三方 API 响应、缓存读取、`JSON.parse` 非可信输入）必须用 Zod 校验后再使用。`parseAIGeneratedJSON<T>()` 显式传 schema 校验；AI 缓存读取（`getCached`/`callAI`）自动按 `OPERATION_SCHEMAS` 注册表（`src/modules/ai-cache/ai-cache-schemas.ts`）校验，新增 operation 必须登记 schema（`satisfies Record<AiOperation, ZodType>` 编译期强制完整性）
- **Zod v4 `.optional()` 不接受 `null`**：Zod v4 的 `.optional()` 严格只允许 `T | undefined`，不含 `null`。外部 API 返回 `null` 的字段（如 DeepSeek 流式 chunk 的 `"usage": null`）必须用 `.nullish()`（`= .nullable().optional()`，接受 `T | null | undefined`）。`.optional()` 会导致 `safeParse()` 静默失败，流式场景下表现为"数据到达但零输出、`finish_reason` 为 `null` 也不报错"——极难排查。写 schema 时对每个可能为 null 的外部字段逐一检查
- `prisma.*.findMany()` 在可增长表上必须有 `take` 限制（用户数据默认 200，decks 500）。禁止无限制 `findMany`
- Server Component 禁止将原始密钥（API key、密码、token）作为 prop 传给 Client Component。必须经 service 层 `maskSecret()` 脱敏后再传
- 用户输入拼入文件系统路径时必须先做白名单校验。禁止 `path.join(DIR, userInput, ...)` 未经校验直接访问文件系统
- `?redirect=` 参数必须经 `getSafeRedirectPath()`（`src/lib/safe-redirect.ts`）校验后才能用于 `router.push()` / `redirect()`
- 新增 `where` / `orderBy` 查询模式时，确认 `schema.prisma` 有对应的 `@@index`。高频查询（如每次 AI 调用的限流 count）必须有复合索引

## 反模式（禁止）

- `as any` / `@ts-ignore` / `@ts-expect-error`：绕过类型系统
- `index.ts` barrel exports（例外：`logger/`, `db/`, `email/`, `capability/`, `auth/`）：必须用显式导入路径
- `"use server"` 文件只能 export async function；禁止 `export type` / `export *`（Turbopack 运行时报 ReferenceError，`import type` 进来用是安全的）
- `console.log` 在服务端代码：用 Winston `createLogger("module")` 替代
- 原生 `confirm()` / `prompt()` / `alert()`：用设计系统组件替代
- 内联 SVG 图标：用 Lucide React
- 用 API routes 做数据操作：用 Server Actions
- 手动 `useMemo` / `useCallback` / `memo()`：React Compiler 已开启（`reactCompiler: true`），编译器自动处理所有 memoization。不要手动添加。`react-hooks/exhaustive-deps` 规则已关闭
- 渲染阶段调用 `setState` / 读写 `localStorage` / `window` / `document`：浏览器 API 只能在 `useEffect` 或事件处理函数中使用。SSR 安全的初始值用 `useState(default) + useEffect(update)` 模式
- `.then()` 无 `.catch()`：用 `async/await` + try/catch，或链式 `.catch(() => {})`。拒绝未处理的 Promise rejection
- 内联 `{ success: false, message: "Unauthorized" }`：用 `UNAUTHORIZED_RESULT` 常量或 `requireUserId()` 守卫函数
- 手写 `try/catch` 处理 `ExpectedError` + 通用错误：用 `withActionErrorHandling(async () => { ... }, "log label")` HOF。`ExpectedError`（`@/lib/errors`）是"消息可安全透传给客户端"的基类，`ValidateError` / `LookUpError` / `AIGatewayError` 都继承它；HOF 自动透传其 message，其他异常日志化并返回兜底 message（防止内部细节泄露）

## 修改原则

跨切面问题必须统一解决，禁止到处复制粘贴。 需要在 3 个及以上地方做同样的事 → 抽成共享工具/hook。先在正确的抽象层写好基础设施（`src/lib/` 或 `src/hooks/`），再把每个调用点改成一行调用。

写新代码前，先检查是否已有共享工具可直接使用：

- **错误处理**：`withActionErrorHandling()`（action try/catch HOF）、`errorMessage(e, fallback?)`（安全提取 unknown 错误消息）
- **认证守卫**：`requireUserId()` / `requireAdmin()`（返回 userId/admin 或 `UNAUTHORIZED_RESULT`）
- **结果常量**：`UNAUTHORIZED_RESULT` / `UNKNOWN_ERROR_RESULT`（`@/lib/action-result`）
- **安全重定向**：`getSafeRedirectPath()`（`@/lib/safe-redirect`）
- **TTS UI**：`SpeakButtons`（项目唯一 TTS 组件）
- **页面标题**：`PageHeader`（统一页面头部）
- **AI 网关**：`callAI()`（统一入口，含认证/缓存/限流/日志）

> 例：未登录用户调用 AI 功能显示 "Unauthorized" — 不应在每个页面写 `if (message === "Unauthorized") toast.error(...)`。正确做法：`isUnauthorizedMessage()` 检测函数 + `useAuthToast()` hook + `handleResultMessage()` 工具，每处调用改成一行。

## AI 网关：`callAI()`

所有 AI 操作（translate / dictionary / ipa / language / tts / explain）通过 `callAI()` 统一入口：

```typescript
const result = await callAI(
  "translate",
  { sourceText, sourceLanguage, targetLanguage },
  forceRefresh,
  () => serviceTranslateText(validated)
);
```

`callAI` 自动处理：认证 → 缓存命中返回 → 限流 → 执行 → 写缓存 → 日志。加新 AI 功能只需调一次。

缓存是强制的：translate/dictionary/ipa/language/tts/explain 的结果必须走 `callAI` 缓存，不允许在 action 中绕过网关直接调用 LLM/TTS 并自己管理缓存。

缓存校验：每个 operation 的输出 schema 集中登记在 `OPERATION_SCHEMAS`（`src/modules/ai-cache/ai-cache-schemas.ts`）。`getCached` 读取时自动按注册表校验，脏数据/旧 schema 数据不会流到前端。新增 operation 必须在此登记，`satisfies Record<AiOperation, ZodType>` 在编译期强制完整性——漏登记是编译错误而非静默缓存失效。`callAI` 的第一个参数类型为 `AiOperation` 联合，未注册的 operation 无法通过编译。

缓存 TTL：AiCache 结果有效期 `AI_CACHE.TTL_MS`（`src/config/app.ts`，默认 90 天）。`getCached` 读取时检查 `updatedAt`，过期当 miss（不返回过期数据）。过期行的物理清理由 `scripts/cleanup-ai-cache.ts` 负责（幂等，建议 cron 定期执行）。

缓存容错：getCached/setCached 失败永不阻断主操作。`forceRefresh=true` 跳过缓存读取（但仍写入覆盖）。

TTS：`synthesizeTts(text, voice, forceRefresh)` server action，`voice` 决定音色（`"male"` / `"female"`，默认 female，一律 young adult）；课程对话行 / 文章的 `gender` 字段为必选项（`"male"` / `"female"`），标记朗读者性别传入。客户端 `useAudioPlayer` hook 仅持有当前一条音频 blob（同会话内复用，切换文本/刷新页面后依赖服务端 AiCache 重新走 base64 → blob）。ApiKey 服务端消费，永不暴露前端。

## 认证

**本仓库是 better-auth 的消费者**（thin consumer）。auth 生命周期（signup、邮件验证、IP 限流、signup/login hooks、AuthEvent 审计）全在 learn-everything 宿主（`lernu.cc`）。Session 在宿主签发，经 `.lernu.cc` 跨子域 cookie 共享；lang 只需用同 DB + 同 `BETTER_AUTH_SECRET` 校验那个 cookie。详细机制见根 `AGENTS.md`「共享资源 · 跨子域 SSO」。

```typescript
import { requireUserId } from "@/lib/action-guards";
const auth = await requireUserId();
if (typeof auth !== "string") return auth; // returns UNAUTHORIZED_RESULT
const userId = auth;
```

`requireUserId()` 自动适配单/多用户模式，返回 userId 或 `UNAUTHORIZED_RESULT`。公开内容对未登录用户开放；AI 功能和个人内容需要登录。`src/lib/auth/index.ts` 是薄实例（~45 行）：`prismaAdapter(同 DB)` + `secret(同值)` + `baseURL` + `crossSubDomainCookies(对称)` + `trustedOrigins` + `plugins:[nextCookies(), username()]`。**无** signup/emailVerification/hooks/databaseHooks——只 `auth.api.getSession` 读 session。

**关键约束：**

- **登录入口在 `lernu.cc`，不在本仓库**：本仓库无 login/signup/logout 页（已删）。所有「请登录」跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`，用 `src/lib/auth-redirect.ts` 的 `loginRedirectUrl(currentPath)` 统一构造（复用 `NEXT_PUBLIC_BASE_URL` 拼绝对目标，禁止散落手写 `encodeURIComponent`）。redirect 值必须是绝对 URL（不是相对 pathname），否则宿主回流会跳到 `lernu.cc/decks` 而非 `lang.lernu.cc/decks`。`NEXT_PUBLIC_BASE_URL` 生产必须设（`https://lang.lernu.cc`），未设时回退相对路径（dev 友好，prod 会丢子域）。
- **`useSecureCookies` 显式钉死** `NODE_ENV === "production"`：不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，否则 dev 一端 http 一端 https（experimental-https）会让 cookie 名 `__Secure-` 前缀不对称，lang 读不到宿主发的 cookie。
- **`username()` plugin 必须保留**：宿主 session 的 user 对象带 `username` / `displayUsername`，plugin 让 lang 侧 `auth.api.getSession()` 返回类型与宿主形状一致。
- **`auth-client.ts` 仅 SecuritySection 使用**：`authClient.changePassword()` 是唯一保留的客户端 auth 调用（写操作，调宿主 `/api/auth/reset-password`）。session 读取改为 RSC 父组件调 `auth.api.getSession` 后传 prop——不再跨子域轮询。
- **signOut 两步**（RFC 6265）：子域无法清父域 `.lernu.cc` cookie。`signOutAction` 先 `auth.api.signOut({headers})` 作废共享 DB 的 session 记录，再 `redirect(hostLogoutUrl())` 跳宿主 `/logout` 清 cookie。删第二步会「DB session 作废但浏览器 cookie 仍在」→ 登出无效。注释里写明此约束。
- **profile/streak 读写 `UserProfile`（split-write + flatten-read）**：`bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 已从 `auth.User` 迁到 `learn-languages.UserProfile`。`auth-repository.ts` 用 `select: { ...USER_IDENTITY_SELECT, userProfile: {...} }` 查关联，再 `flattenUserProfile()` 展平回原 DTO shape（action/service/consumer 零改动）。写用 split-write：`displayUsername`/`image` 写 `prisma.user.update`，`bio` 写 `prisma.userProfile.upsert`，包在 `$transaction` 里。`displayUsername` **留在 `auth.User`**（`username()` 插件身份字段，与 `username` 成对），不可误移到 UserProfile。无 profile 行的新用户 streak 返回 `{0,0,null}` default（匹配 `@default(0)` 列语义 + caller 控制流）。
- **admin 已整块移除**：SMTP 配置在 learn-everything 的 env，不在本仓库。原 `AdminSettings` UI + `/admin` 路由 + `services-schema` / `admin-action` / `admin-service` 链路已全删（详见「关键业务规则」）。capability 开关不再存 DB，改读 `src/lib/env.ts` 的 `process.env.ENABLE_*`（`hasCapability()` / `getServices()` 直读 `serverEnv`）
- **消费者绝不推 auth DDL**：`prisma/schema.prisma` 的 `datasource.schemas = ["auth", "learn-languages", "public"]`，4 身份模型 + AuthEvent 只读镜像（含本仓库的 back-relations，按 consumer 设计合法 diverge）。`pnpm db:push-safe` = `lint:auth-schema-drift && prisma db push`，守卫在前拦截漂移。宿主新增 auth 表时本仓库必须同步镜像，否则 `db push` 静默 drop（AuthEvent 事故的教训）。
- **`BETTER_AUTH_SECRET` 与宿主同值**（per-environment：dev 一组、prod 一组）。改它必须同步改宿主 + learn-together，否则 SSO token 跨 app 解析失败。

## 关键业务规则

- SpeakButtons（`src/components/ui/SpeakButtons.tsx`）是项目唯一 TTS UI 组件，所有朗读场景必须用它，禁止内联按钮
- 文本讲解（text explainer）：课程页对话/文章中点词时弹出双面板浮窗（`LessonExplorerOverlay`），左侧 `DictionaryPanel` 查词、右侧 `TextExplainerPanel` 讲解该词所在句子（对话行）或段落（文章段）。讲解输出为 Markdown（翻译/句型句式/逐词变形/补充讲解四部分），走流式接口 `/api/explain/stream`（SSE），客户端 `useExplainStream` hook 增量渲染——用户看到文字逐 token 出现。缓存命中时整条一次性返回。流式路由内联复刻 callAI 关注点（认证 `getCurrentUserId` → 限流 → 缓存 → DeepSeek `stream:true` → 累积 → 写缓存），因为 `callAI` 是同步的、不支持流式。讲解的文本单元 = 对话行 `line.text`（对话）或 markdown `<p>` 段落（文章），由 `ClickableWords` 的 `context` 参数自动携带。目前仅课程页启用（`useLessonWordExplorer`），其他页面（图书馆/背诵）仍用 `useDictionaryLookup` 单词典浮窗。`DictionaryPanel` 从 `DictionaryModal` 抽取，两者共享同一面板组件
- 能力系统：服务端用 `@/lib/capability`（`hasCapability(name)`, `getServices()`），客户端用 `@/lib/capability/capability-store`（`useCapabilityStore`）。不能混用
- Course-Chapter-ChapterItem 三级结构：官方课程以 JSON 文件存放在 `src/data/courses/{course-slug}/`（`meta.json` + 每课 JSON）。运行时通过 `src/modules/course/course-data.ts` 加载器读取，用 `lessonContentSchema` 校验。课程/章节/课时用稳定字符串 slug ID（如 `"uyghur"`、`"ch01"`、`"l01"`）。DB 中不再有 Course/Chapter/ChapterItem 表，用户数据（报名/进度/评论/评分）通过字符串 slug 引用课程。课程词汇运行时由 `getChapterItem`/`getChapterVocabulary` 直读 JSON，不持久化到 DB
- 课程插图：每课 JSON 可有 `illustration: { path, alt }` 字段（可选）。插图 PNG 存放在 `public/courses/{slug}/illustrations/{lesson-id}.png`（512×512），由 `scripts/course-gen/generate-illustrations.ts` 生成。风格一致性由 `illustration-prompt.ts` 中的 `ILLUSTRATION_STYLE_BASE` 常量（调色板 + 画法）统一控制；构图按 cast 规模切换（单人 vs. 多人 side-by-side）。人物一致性由 `character-roster.ts` 维护的 per-course 角色名册保证：首次运行扫描所有课文的 dialogue speakers，DeepSeek 为每个角色生成一句外貌描述，缓存到 `src/data/courses/{slug}/character-roster.json`；后续每课的 dialogue/article 插图都从名册查表并显式写入 scene + image prompt（强制正确人数、正确性别、跨课一致）。生成流程：DeepSeek 合成英文场景描述（含 cast）→ FLUX 生图。已有插图的课程自动跳过（幂等），`--force` 强制重生图，`--regen-roster` 强制重建角色名册
- 管理后台已整块移除：`/admin` 路由 + `AdminSettings` UI + admin-action/service/module 链路全删。`ADMIN_PASSWORD` / `ADMIN_JWT_SECRET` 作为死配置 drop（`src/` 零消费方，已验证）。capability 开关改由 `src/lib/env.ts` 的 `ENABLE_*` env 变量控制（见「认证」节），改值需 redeploy，不再有热改路径
- 语法板块（multi-language 容器）：内容以 JSON 存放在 `src/data/grammar/{lang}/`（`manifest.json` + `outlines/*.json` + `tables/*.json`），运行时通过 `src/lib/grammar/grammar-data.ts` 静态 import + `grammarPageSchema`（Zod，`src/lib/grammar/grammar-schema.ts`）模块加载时 parse。路由：`/grammar`（语言选择）+ `/grammar/[language]`（章节目录，manifest 索引）+ `/grammar/[language]/[chapter]`（单章详情，generateStaticParams 枚举所有 manifest 条目）。新增语言：(1) 在 `src/app/(learn)/grammar/grammar-languages.ts` 把 `available` 设 true，(2) 建 `src/data/grammar/{slug}/`，(3) 在 `src/lib/grammar/` 加 `get{Lang}AllPages()`/`get{Lang}Manifest()`，(4) 在 `[language]/page.tsx` 与 `[language]/[chapter]/page.tsx` 分派。内容固定中文 + 内联老维文（不随 UI locale 切换）；老维文（阿拉伯字母区段）自动 RTL 由 `src/lib/grammar/grammar-rtl.ts` 的 `UG_RE` + `segmentByScript()` 驱动，`EnrichedText` 包 `<span dir="rtl" class="font-ug">`。`font-ug` utility 由 `globals.css` 的 `--font-ug` 主题 token（链 UKIJ/Alkatip/Scheherazade/Amiri，回落到 `next/font/local` 预加载的 `public/fonts/NotoNaskhArabic-VariableFont_wght.ttf`，配置在 `src/app/fonts.ts`）生成。注意：课程模块内嵌的 `lesson.grammar`（课时 grammar markdown 字段，`course-content-schemas.ts`）与本板块完全无关，命名冲突但独立维护

## 模块架构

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

组件分为两层：设计原语由 `@goddonebianu/design-system` 包提供（monorepo workspace 包 `workspace:*`，CVA + Radix 基础组件，导入路径 `@goddonebianu/design-system/{name}`；`cn` 从 `@goddonebianu/design-system/cn`、`ThemeProvider`/`useTheme` 从 `@goddonebianu/design-system/theme-provider`、主题预设从 `@goddonebianu/design-system/theme-presets` 消费），业务组件位于 `src/components/{ui,layout,follow}/`。页面专属组件随 page.tsx 放置，不放到 `src/components/`。

`page.tsx` 是薄壳组件：如果页面需要客户端交互，提取 `*Client.tsx` 组件，`page.tsx` 只负责渲染壳和传递初始 props，不应超过 ~50 行。禁止在 `page.tsx` 中堆砌 10+ 个 state 和复杂业务逻辑。

## 数据库

```bash
# schema 变更（只推 learn-languages schema；auth schema 由 learn-everything 宿主管）
DATABASE_URL=dev_db_url  pnpm db:push-safe   # 守卫在前，auth 镜像 drift 则不执行
DATABASE_URL=prod_db_url pnpm db:push-safe
```

- 用 `prisma db push`，不用 migration；**消费者必须用 `pnpm db:push-safe`**（`lint:auth-schema-drift && prisma db push`），不用裸 `db push`
- Prisma 7 `prisma-client` 生成器，PrismaPg adapter，输出到 `generated/prisma/`；`datasource.schemas = ["auth", "learn-languages", "public"]`（auth 镜像只读 + enum 在 public）
- `UserProfile`（`learn-languages.user_profile`）：`bio` / `currentStreak` / `longestStreak` / `lastActiveDate` 的家，与 `auth.User` 一对一（`userId` 关联，`onDelete: Cascade`）。repository 层 flatten/spit-write 吸收 schema 变化，action/service 零感知。**build 依赖 UserProfile 关系**：schema 变更（加列/改关系）须先 `db:push-safe` 两库再 build，否则 typecheck 报 `userProfile` 字段缺失
- `SystemConfig` 表已从 Prisma schema 移除（capability 改读 `src/lib/env.ts` 的 `process.env`，4 个 `ENABLE_*` flag + LLM/TTS/rate-limit 配置全部 env 化）；DB 中的 `system_config` 表为孤儿（Prisma 不再管理，待后续手动 `DROP TABLE system_config` 清理）
- `AiCache` 用 `cacheKey @unique` upsert，`@@index([operation])`；结果有效期见 `AI_CACHE.TTL_MS`，过期清理见 `scripts/cleanup-ai-cache.ts`
- **auth schema 只读镜像**：4 身份模型（User/Session/Account/Verification）+ AuthEvent 必须镜像，identity 列与宿主一致；本仓库的 back-relations（decks/follows/...）按 consumer 设计 diverge，drift 守卫忽略 relation 字段只比 identity 列

## 技术栈

Next.js 16 (App Router) · React 19 + Compiler · TypeScript 6 · Tailwind CSS v4 · Zod v4 · Prisma 7（multiSchema：`learn-languages` 业务 + `auth` 只读镜像）· better-auth（**消费者**，薄实例只读 session）· next-intl (8 语言: en-US/zh-CN/ug-CN/eo/fr-FR/es-ES/it-IT/de-DE) · ESLint ^9

## secrets.txt

secrets.txt中存有openrouter.ai的apikey，用于scripts/。
