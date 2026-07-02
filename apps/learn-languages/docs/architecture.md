# 架构总览

全栈语言学习平台,集成 AI 翻译、词典和 TTS。Next.js 16 App Router + PostgreSQL + better-auth + next-intl。

> 项目原则见 [principles.md](./principles.md);数据模型见 [data-model.md](./data-model.md);认证/配置见 [config-and-auth.md](./config-and-auth.md);AI 管道+缓存见 [ai-and-cache.md](./ai-and-cache.md);页面见 [pages-and-routing.md](./pages-and-routing.md);功能页详解见 [feature-pages.md](./feature-pages.md);组件见 [components-and-design-system.md](./components-and-design-system.md)。

## 目录结构

```
src/
├── app/              # Next.js 路由 (详见 pages-and-routing.md)
│   ├── (auth)/       # 认证路由组
│   ├── (account)/    # 账户路由组 (profile, settings, api-docs)
│   ├── (learn)/      # 功能路由组 (translator, dictionary, decks, courses, memorize, ...)
│   ├── admin/        # 管理后台 (独立 JWT 认证)
│   ├── error.tsx     # 根级错误边界
│   ├── not-found.tsx
│   ├── api/auth/     # better-auth catch-all
│   └── api/v1/       # REST API (Bearer API Key, deck/card CRUD)
├── modules/          # 业务逻辑 (action-service-repository)
├── design-system/    # CVA 基础组件 (20 文件, 平铺)
├── components/       # 业务组件 (layout/follow/ui + providers)
├── lib/              # 集成层 (env/db/auth/capability/api-auth/providers/bigmodel/email/logger/browser/theme)
│   ├── api-auth.ts   # REST API 认证: Bearer token → userId
│   ├── providers/    # 外部 API 对接统一层 (llm/tts/smtp)
│   └── bigmodel/     # AI 管道编排 (orchestrator/types)
├── shared/           # card-type, dictionary-type, translator-type, languages, theme-presets
├── utils/            # cn, validate, json, string
├── hooks/            # useAudioPlayer, useBatchedCards
├── config/           # i18n, images
└── i18n/             # next-intl 请求配置

非 src: prisma/ (schema.prisma, 使用 db push), messages/ (9 种语言), public/ (alphabets, fonts)
```

> 页面路由、渲染模式详见 [pages-and-routing.md](./pages-and-routing.md);功能页详解见 [feature-pages.md](./feature-pages.md);管理后台见 [config-and-auth.md](./config-and-auth.md);密度模式 (comfortable/compact) 详见 [components-and-design-system.md](./components-and-design-system.md)。

## 查找位置

| 任务 | 位置 | 备注 |
|------|------|------|
| 添加功能页面 | `src/app/(learn)/` | 路由组,无 URL 前缀 |
| 添加认证页面 | `src/app/(auth)/` | 登录、注册、找回密码 |
| 添加业务逻辑 | `src/modules/{name}/` | 遵循 action-service-repository |
| 添加 AI 管道 | `src/lib/bigmodel/{name}/` | 多阶段 orchestrator |
| 添加 AI 缓存调用 | `src/modules/ai-cache/ai-cache-service.ts` | normalizeText / getCached / setCached |
| 对接外部 API | `src/lib/providers/` | 统一接口层 (llm/tts/smtp) |
| 管理后台配置 | `src/app/admin/` | 独立认证,功能开关/services 管理 |
| REST API | `src/app/api/v1/` | Bearer API Key,deck/card CRUD |
| API Key 管理 | `src/modules/api-key/` | 生成/列表/撤销,SHA-256 hash |
| 添加 UI 组件 | `src/design-system/` | 平铺文件,CVA |
| 添加业务组件 | `src/components/{ui\|layout\|follow}/` | 非页面专属 |
| 数据库查询 | `src/modules/*/` Repository 层 | |
| i18n 翻译 | `messages/*.json` | 9 种语言 |
| 能力查询 | `src/lib/capability.ts` | hasCapability, getServices 等 |

## 模块架构: Action-Service-Repository

业务模块采用三层架构。每个模块最多 6 个文件:

```
{name}/
├── {name}-action.ts       # Server Actions, "use server"
├── {name}-action-dto.ts   # Zod schemas + 类型 + validate 函数
├── {name}-service.ts      # 业务逻辑, 跨模块调用
├── {name}-service-dto.ts  # Service 类型 (纯 TS, 无 Zod)
├── {name}-repository.ts   # Prisma 查询
└── {name}-repository-dto.ts # Repository 类型
```

AI 驱动模块 (dictionary, translator, reading) 跳过 repository 层——它们调用 AI 管道,不持久化业务数据 (但都走 AI 缓存,见 [ai-and-cache.md](./ai-and-cache.md))。

横切模块 `activity` 跳过 action 层——只对外暴露 `logActivity()` 供其他 action 调用做审计。

### 模块清单

| 模块 | 文件数 | 模式完整性 | 备注 |
|------|--------|-----------|------|
| auth | 12 | 完整 (两个子域) | auth + forgot-password 各 6 文件;signUp/signIn/signOut 由客户端直接调 authClient |
| deck | 6 | 完整 | 最复杂模块,386 行 repository |
| card | 6 | 完整 | 跨模块依赖 deck (所有权检查),hidden 字段 |
| course | 11 | 完整 (拆分) | action 拆为 course-action + course-chapter-action + course-enrollment-action |
| follow | 6 | 完整 | 自包含 |
| dictionary | 3 | 不完整 | 无 service/repo — AI 管道直接调,结果走 ai-cache |
| translator | 4 | 不完整 | 无 repo — AI 管道,genIPA/genLanguage 有 try/catch |
| reading | 4 | 不完整 | 无 repo — AI 管道 (翻译拆句+分词对齐) |
| ai-cache | 1 | N/A | 单文件 service,无 action/dto。被 5 个 AI operation 调用 |
| api-key | 标准 | 完整 | SHA-256 hash 存储,REST API 凭据 |
| shared | 1 | N/A | `getCurrentUserId` (action-utils.ts) |
| admin | 2 | service+repository only | action 在 `app/admin/` 页面内直接调 service |
| activity | 3 | 不完整 (横切) | constants + repository + service,无 action 层 |

### 模块拆分模式 (超 400 行时)

`course` 模块是拆分范例。原 `course-action.ts` 超过 400 行,按职责拆为:

```
course/
├── course-action.ts              # 课程本体 CRUD
├── course-chapter-action.ts      # 章节操作
├── course-enrollment-action.ts   # 报名/取消报名 + enrollment-repository
├── course-action-helpers.ts      # 共享鉴权工具 (checkOwnership)
└── ...
```

调用者从 `@/modules/course/course-action` 等按需导入。拆分信号: 单文件接近 400 行且包含多个独立子领域。`pnpm lint:max-lines` 强制。

### 不完整模块说明

- **dictionary (3 文件)**: 纯 AI 查询。action 调 orchestrator,结果存 ai_cache。无 service/repo
- **translator (4 文件)**: genIPA()/genLanguage() 失败返回空字符串 (text-speaker 兼容)
- **reading (4 文件)**: service 调 reading orchestrator
- **ai-cache (1 文件)**: `normalizeText` + `getCached` + `setCached`,被 5 个 operation 复用。详见 [ai-and-cache.md](./ai-and-cache.md)
- **activity (3 文件)**: 横切审计。`logActivity()` 被 auth (databaseHooks) / 所有 action / api/tts 调用。内部错误全吞,**绝不影响主操作**。schema 见 `ActivityLog`

### 跨模块依赖

```
card-service ──> deck-repository (所有权检查)
admin-service ──> capability (invalidateCapabilityCache)
所有 AI action (dictionary/translator/tts) ──> ai-cache-service (getCached/setCached)
所有 action + auth.ts (databaseHooks) + api/tts/route ──> activity-service (logActivity)
```

其余模块完全自包含。

### 命名约定

```typescript
type ActionInputCreateDeck = { ... };
async function actionCreateDeck(input): Promise<ActionOutputCreateDeck>
async function serviceCreateDeck(input: ServiceInputCreateDeck)
async function repoCreateDeck(input: RepoInputCreateDeck)

export const schemaActionInputCreateDeck = z.object({ ... });
export type ActionInputCreateDeck = z.infer<typeof schemaActionInputCreateDeck>;
export const validateActionInputCreateDeck = generateValidator(schemaActionInputCreateDeck);
```

### Action 模板

```typescript
"use server";

import { validate } from "@/utils/validate";
import { schemaActionInputCreateDeck, type ActionOutputCreateDeck } from "./deck-action-dto";
import { serviceCreateDeck } from "./deck-service";
import { createLogger } from "@/lib/logger";
import { getCurrentUserId } from "@/modules/shared/action-utils";
import { ValidateError } from "@/lib/errors";

const log = createLogger("deck-action");

export async function actionCreateDeck(input: unknown): Promise<ActionOutputCreateDeck> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { success: false, message: "Unauthorized" };

    const validated = validate(schemaActionInputCreateDeck, input);
    if (!validated.success) return { success: false, message: validated.message };

    return serviceCreateDeck({ ...validated.data, userId });
  } catch (e) {
    if (e instanceof ValidateError) return { success: false, message: e.message };
    log.error("Failed to create deck", { error: e });
    return { success: false, message: "Unknown error occurred" };
  }
}
```

### 受保护操作

```typescript
const userId = await getCurrentUserId();
if (!userId) return { success: false, message: "Unauthorized" };

const deckOwnerId = await repoGetUserIdByDeckId(deckId);
if (deckOwnerId !== userId) return { success: false, message: "Unauthorized" };
```

`getCurrentUserId()` 自动适配单/多用户模式,详见 [config-and-auth.md](./config-and-auth.md)。所有 action 统一返回 `{ success: boolean; message: string; data?: T }`。

## 集成层 lib/ 速查

| 文件 | 用途 |
|------|------|
| `db.ts` | Prisma 客户端单例 (Prisma 7 PrismaPg adapter),生成路径 `generated/prisma/` |
| `providers/llm.ts` | LLM API 封装 `getAnswer(prompt)` (含重试) |
| `providers/tts.ts` | TTS server action `synthesizeTts(text, forceRefresh)` (inference.sh OmniVoice) |
| `providers/smtp.ts` | SMTP 发送 |
| `email.ts` | 邮件模板 |
| `errors.ts` | 自定义错误类 `ValidateError`, `LookUpError` |
| `interfaces.ts` | 共享接口/Schema |
| `logger/` | Winston 日志 `createLogger("name")`,**唯一允许的 barrel export** |
| `browser/` | 客户端工具 (localStorage) |
| `theme/` | 主题颜色定义 |

> 配置相关 (env/auth-mode/capability/admin-auth) 详见 [config-and-auth.md](./config-and-auth.md);AI 管道+缓存详见 [ai-and-cache.md](./ai-and-cache.md)。

## Server/Client 划分

- 默认 Server Component;Client 仅在需要时 (useState, useEffect, 浏览器 API)
- 加载状态: Server 页面配 loading.tsx (Skeleton)
- 错误边界: AI 密集路由配独立 error.tsx
- React Compiler 已启用,**不写 useCallback/useMemo**
- Zod v4 校验,DTO 三件套
- 显式导入路径,无 barrel exports (例外: `logger/`)
- 日志: Winston `createLogger("module")`

## 反模式 (本项目)

- `index.ts` barrel exports (例外: `src/lib/logger/`)
- `as any`, `@ts-ignore`, `@ts-expect-error`
- 用 API routes 做数据操作 (使用 Server Actions)
- `"use server"` 文件中使用 `type` 别名 (Turbopack 运行时 ReferenceError)
- **`"use server"` 文件中使用 `export *`** (同上,类型擦除 bug)
- `console.log` 在服务端代码 (客户端例外)
- 原生 `confirm()` / `prompt()` / `alert()`
- 内联 SVG 图标 (使用 Lucide React)
- 文件超过 400 行 (按职责拆分)
- 不缓存 AI 结果 (translate/dictionary/ipa/language/tts 必走 ai_cache)

## 命令

```bash
pnpm dev                # 开发服务器
pnpm build              # 生产构建 (验证代码, 项目无测试套件)
pnpm lint               # ESLint
pnpm lint:i18n          # 检查 i18n key (baseline-gated, 仅在回归时失败)
pnpm lint:max-lines     # 检查所有 .ts/.tsx ≤ 400 行
pnpm prisma studio      # 数据库 GUI
```

### 数据库同步

```bash
DATABASE_URL=dev_db_url    pnpm prisma db push     # 先 push 开发库
DATABASE_URL=prod_db_url   pnpm prisma db push     # 再 push 生产库
DATABASE_URL=...           pnpm prisma generate    # 重新生成 client
```

> **schema 变更时,git push 前必须 push 两个数据库** (`.env` 和 `.env.production`)。

## 已知运行时陷阱

- **Turbopack `"use server"` type alias bug**: `"use server"` 模块中的 `type` 别名不被正确擦除 → 运行时 `ReferenceError`。类型必须内联或放在单独的非 `"use server"` 文件中。同样禁止 `export *`。详见 [ai-and-cache.md](./ai-and-cache.md) 的 provider 实现
- `"use server"` 用于 action 文件和 AI 工具文件 (providers/llm.ts, providers/tts.ts, bigmodel/reading/orchestrator.ts)
- Vercel 部署后旧 serverless 实例可能继续服务请求

## 技术栈

- Next.js 16 (App Router), React 19, React Compiler, TypeScript 6
- Tailwind CSS v4, ESLint ^9
- Zod v4, next-intl (9 种语言: en-US, zh-CN, ja-JP, ko-KR, de-DE, fr-FR, it-IT, ug-CN, eo;cookie 存储,无 URL 前缀)
- Prisma 7 (`prisma-client` 生成器, PrismaPg adapter, 使用 db push)
- better-auth (多用户模式), 自建单用户模式
- OpenAI-compatible LLM + inference.sh OmniVoice TTS
- 未配置测试基础设施,用 `pnpm build` 验证
