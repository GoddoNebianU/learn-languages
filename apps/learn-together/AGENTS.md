# LEARN-TOGETHER · 学一起

lernu.cc 协作自习室（品牌「学一起」/「Learn Together」）。房间 / 实时 presence / 时段打卡 / 统计。部署 `room.lernu.cc`（Docker compose，详见根 `AGENTS.md`「部署拓扑」与 `DEPLOY.md`）。Next.js 16 App Router + React 19 + Tailwind v4 + next-intl（8 语言，cookie-based）+ Prisma 7（multiSchema：`learn-together` 业务 + `auth` 只读镜像）+ better-auth（**auth 消费者**，登录跳 `lernu.cc`）+ Zustand v5 + Zod v4。消费 `@goddonebianu/design-system` 与 `@lernu/shared-business`。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

```
1. pnpm lint                  # 代码质量
2. pnpm lint:auth-schema-drift # auth schema 镜像漂移自检（消费者禁止推 auth DDL）
3. pnpm lint:i18n             # i18n 死键 + 翻译完整性检查
4. pnpm lint:max-lines        # 文件行数检查
5. pnpm typecheck             # 类型检查
6. pnpm test                  # vitest 单测
7. pnpm build                 # 构建验证（依赖 schema 关系，schema 变更须先 db:push-safe 两库）
8. git commit                 # 提交改动
```

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。lint/build 失败说明改动有问题。删除/重命名文件时，必须同步更新引用该文件的测试和导入。`lint:auth-schema-drift` 也会被 `.husky/pre-push` 钩子 + `pnpm db:push-safe` 强制——任何 `git push` / `db push` 前都会拦截漂移的 auth 镜像。

## 工程原则

动手前先想清楚体系，再写代码。每段代码都要经得起复用、变更和审查——下面是底线纪律，硬约束与反模式是其具体落地。

- **体系化思考**：改之前先理解全局，定位改动应落在哪一层（`src/lib/` 基础设施 / `src/modules/` 业务层 / `src/components/` / 调用点）。修根因，不修症状；涉及多模块时先理清数据与调用路径再动手
- **高内聚低耦合**：一个模块只承担一个职责。依赖抽象而非实现，跨层只通过明确接口通信。业务模块严格遵循 action → service → repository 三层（见「模块架构」），跨切面逻辑沉淀到 `src/lib/`
- **模块化思维**：按职责切分文件，每个文件小而独立、可单独测试。复杂流程拆成可组合的阶段（纯函数优先：可测、确定性、无副作用），编排层只负责串联，不掺业务
- **优雅**：用问题最简单正确的表达。命名自解释，让代码讲清「在做什么」，注释只留代码无法表达的「为什么」与非显然约束
- **可复用**：同一逻辑出现 3 次以上，抽成共享工具一次写好，调用点收成一行。禁止复制粘贴
- **健壮**：所有外部数据（用户输入 / sync 轮询负载 / `JSON.parse` 非可信输入）经 Zod 校验后再用；错误显式处理，不留空 catch、不吞异常
- **拒绝屎山**：不为省事写「先这样吧」的临时方案。宁可多花时间把抽象做对，也不靠删注释、压缩逻辑、合并行、`as any` 把问题塞进现有结构。文件超 400 行就拆模块

## 硬约束

- 所有 server action 必须有认证检查（`getCurrentUserId` / `requireUserId`）。消费者只读 session，登录跳 `lernu.cc`，无本地 signup/login 路由
- 所有 API 路由必须校验 ownership（cron sweep 路由用 `CRON_SECRET` 守卫，不是 session），请求体用 Zod 校验
- schema 不允许裸 FK，必须用 Prisma relation + `onDelete` 规则（房间硬删 Cascade、用户删 SetNull 保分析）
- `.ts` / `.tsx` 不超过 400 行（`lint:max-lines` 强制）。超限时优先拆分为职责单一的多个模块/文件，不要靠删注释、压缩逻辑、合并行来硬塞
- **schema 变更时先 `pnpm db:push-safe` 到 `.env` 和 `.env.production` 两个库**（消费者禁止推 auth DDL，守卫在前）
- 新增/修改 i18n key 时必须同时补全所有 `SUPPORTED_LOCALES`（8 语言：en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE，见 `src/config/i18n.ts`）。`lint:i18n` 校验跨语言 key 完整性 + 空值占位符（null / `""` / 纯空白），缺失即失败，不走 baseline
- 所有外部数据（用户输入 / cron 负载 / `JSON.parse` 非可信输入）必须用 Zod 校验后再使用
- `prisma.*.findMany()` 在可增长表上必须有 `take` 限制（`ROOM_LIST_TAKE` / `ROOM_SEARCH_TAKE`，见 `src/config/app.ts`）。禁止无限制 `findMany`
- 实时 sync 行为常量集中在 `src/config/app.ts`（见「实时 sync 常量」），不在调用点硬编码。改常量是 deploy
- 新增 `where` / `orderBy` 查询模式时，确认 `schema.prisma` 有对应的 `@@index`

## 反模式（禁止）

- `as any` / `@ts-ignore` / `@ts-expect-error`：绕过类型系统
- `index.ts` barrel exports（例外：`logger/`, `db/`, `auth/`）：必须用显式导入路径
- `"use server"` 文件只能 export async function；禁止 `export type` / `export *`（Turbopack 运行时报 ReferenceError，`import type` 进来用是安全的）
- `console.log` 在服务端代码：用 Winston `createLogger("module")` 替代
- 原生 `confirm()` / `prompt()` / `alert()`：用设计系统组件替代
- 内联 SVG 图标：用 Lucide React
- 用 API routes 做数据操作：用 Server Actions（`app/api/cron/sweep` 是唯一例外，定时任务入口）
- 手动 `useMemo` / `useCallback` / `memo()`：React Compiler 已开启（`reactCompiler: true`），编译器自动处理所有 memoization
- 渲染阶段调用 `setState` / 读写 `localStorage` / `window` / `document`：浏览器 API 只能在 `useEffect` 或事件处理函数中使用。SSR 安全的初始值用 `useState(default) + useEffect(update)` 模式
- `.then()` 无 `.catch()`：用 `async/await` + try/catch，或链式 `.catch(() => {})`
- 内联 `{ success: false, message: "Unauthorized" }`：用 `UNAUTHORIZED_RESULT` 常量或 `requireUserId()` 守卫函数
- 手写 `try/catch` 处理 `ExpectedError` + 通用错误：用 `withActionErrorHandling(async () => { ... }, "log label")` HOF（`@/lib/action-result`）
- **裸 `prisma db push`**：消费者必须 `pnpm db:push-safe`（守卫在前），否则 auth 镜像漂移会静默 drop 宿主的表
- **上 WebSocket / Redis 做实时**：实时用 AJAX sync 轮询（Scope OUT），见「实时 sync」

## 模块架构

业务模块遵循 action → service → repository 三层（镜像 learn-languages 纪律）：

```
src/modules/{name}/
├── {name}-action.ts       # Server Actions, "use server"
├── {name}-action-dto.ts   # Zod schemas + 类型
├── {name}-service.ts      # 业务逻辑
├── {name}-service-dto.ts  # Service 类型
├── {name}-repository.ts   # Prisma 查询
└── {name}-repository-dto.ts
```

现有模块（`src/modules/`）：

| 模块         | 职责                                                                               |
| ------------ | ---------------------------------------------------------------------------------- |
| `room/`      | 房间 CRUD（建/搜/加入/离开/移交/解散/设密码/改 schedule）                          |
| `room-view/` | 房间内视图聚合（成员/消息/统计/tab 数据）                                          |
| `checkin/`   | 时段打卡（评分 0-5 + note + auto-0 兜底）                                          |
| `sync/`      | 实时 sync（presence 心跳 + 消息拉取 + auto-0 在线兜底 + cron 离线兜底 + 空房解散） |
| `shared/`    | 跨模块工具（`getCurrentUserId` / `requireUserId`，`action-utils.ts`）              |

组件分为两层：设计原语由 `@goddonebianu/design-system` 包提供（monorepo workspace 包 `workspace:*`，CVA + Radix 基础组件，导入路径 `@goddonebianu/design-system/{name}`；`cn` 从 `@goddonebianu/design-system/cn` 消费），业务组件位于 `src/components/`。页面专属组件随 page.tsx 放置，不放到 `src/components/`。

`page.tsx` 是薄壳组件：如果页面需要客户端交互，提取 `*Client.tsx` 组件，`page.tsx` 只负责渲染壳和传递初始 props，不应超过 ~50 行。

## 认证（消费者）

**本仓库是 better-auth 的消费者**（thin consumer）。auth 生命周期（signup、邮件验证、IP 限流、hooks、AuthEvent 审计）全在 learn-everything 宿主（`lernu.cc`）。Session 在宿主签发，经 `.lernu.cc` 跨子域 cookie 共享；本仓库只需用同 DB + 同 `BETTER_AUTH_SECRET` 校验那个 cookie。详细机制见根 `AGENTS.md`「共享资源 · 跨子域 SSO」。

```typescript
import { requireUserId } from "@/modules/shared/action-utils";
const auth = await requireUserId();
if (typeof auth !== "string") return auth; // returns UNAUTHORIZED_RESULT
const userId = auth;
```

`src/lib/auth/index.ts` 用 `@lernu/auth-tooling/create-consumer-auth` 的 `createConsumerAuth()` 工厂创建薄实例。共享 SSO 配置（secret/useSecureCookies/crossSubDomainCookies/trustedOrigins/session.cookieCache/plugins）焊在工厂里——本仓库只传 `prisma` + `secret` + `baseURL` + `nodeEnv`，**结构上不可能漂移**。**无** signup/emailVerification/hooks/databaseHooks——只 `auth.api.getSession` 读 session。`getCurrentUserId`（`src/modules/shared/action-utils.ts`）是唯一身份读取入口，永不抛错（DB/auth 抖动返回 null，页面降级为「未登录」而非 500）。

**关键约束（与 learn-languages 消费者一致）：**

- **登录入口在 `lernu.cc`**：本仓库无 login/signup/logout 页。所有「请登录」跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`，用 `src/lib/auth-redirect.ts` 的 `loginRedirectUrl(currentPath)` 统一构造（`NEXT_PUBLIC_BASE_URL` 拼绝对目标）。redirect 值必须绝对 URL，否则宿主回流丢子域。`NEXT_PUBLIC_BASE_URL` 生产必须设（`https://room.lernu.cc`）。
- **`useSecureCookies` 显式钉死** `NODE_ENV === "production"`（不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，避免 dev cookie 名 `__Secure-` 前缀不对称）。
- **`username()` plugin 必须保留**：让 session 形状与宿主一致。
- **signOut 两步**（RFC 6265）：子域无法清父域 `.lernu.cc` cookie。先 `auth.api.signOut({headers})` 作废 DB session，再 `redirect(hostLogoutUrl())` 跳宿主 `/logout` 清 cookie。
- **消费者绝不推 auth DDL**：`prisma/schema.prisma` 的 `datasource.schemas = ["auth", "learn-together"]`，4 身份模型 + AuthEvent 只读镜像（含本仓库 back-relations：`ownedRooms` / `roomMemberships` / `chatMessages` / `checkIns`）。`pnpm db:push-safe` 守卫在前。宿主新增 auth 表时必须同步镜像，否则 `db push` 静默 drop。
- **`BETTER_AUTH_SECRET` 与宿主同值**（per-environment）。改它必须同步改宿主 + learn-languages。

## 实时 sync

实时用 **AJAX 轮询**（客户端 `SYNC_INTERVAL_MS` 间隔调 `syncRoom` server action），**不上 WebSocket / Redis**（Scope OUT）。每次 sync 做四件事：拉新消息、刷新 presence（更新 `lastSeenAt`）、给在线用户的过期未填 slot 写 auto-0、解散无人房间。

**常量集中在 `src/config/app.ts`（改值是 deploy，不在调用点硬编码）：**

| 常量                   | 值      | 含义                                                            |
| ---------------------- | ------- | --------------------------------------------------------------- |
| `PRESENCE_TIMEOUT_MS`  | 60_000  | `lastSeenAt` 比此值旧即视为离线（sync 懒清理 + cron 扫描共用）  |
| `SYNC_INTERVAL_MS`     | 3_000   | 客户端 syncRoom 轮询间隔（新鲜度 vs QPS 平衡）                  |
| `CHECKIN_WINDOW_MS`    | 180_000 | slot 过期未填的宽限窗口（3 分钟），超此即 auto-0                |
| `SLOT_MINUTES`         | 30      | 每个打卡时段宽度（对齐 `:00`/`:30` 边界）                       |
| `MESSAGE_MAX_LEN`      | 5_000   | 单条聊天消息字符上限（写入强制）                                |
| `AUTOZERO_LOOKBACK_MS` | 24h     | auto-0 回看上限（离线超此则旧 slot 失覆盖，24h = 48 slot 上限） |
| `ROOM_LIST_TAKE`       | 100     | `getActiveRooms`（大厅初始）返回上限                            |
| `ROOM_SEARCH_TAKE`     | 50      | `searchRooms`（大厅搜索）返回上限                               |
| `ROOM_PASSWORD_ROUNDS` | 10      | 房间密码 bcrypt cost（bcryptjs）                                |

**auto-0 双保险**：时段结束未填的评分，在线用户由下次 sync 内嵌 auto-0 补，离线用户由 cron sidecar 扫描补。客户端 3 分钟倒计时只是 UI 引导，不保证兜底。触发对象 = 该时段 presence 覆盖的用户（服务端按 membership 区间判定，不信客户端时钟）。

**Cron sweep**（`app/api/cron/sweep/route.ts`，由 monorepo 的 cron sidecar 每分钟触发）：`CRON_SECRET` 守卫（`Authorization: Bearer $CRON_SECRET`，cron 容器自动发），扫描全库做离线用户 auto-0 + 无人房间解散。这是离线用户 auto-0 的唯一路径（sync 的懒变体只覆盖持续轮询的用户）。`CRON_SECRET` 生产必设，未配则路由返 503 拒绝执行。

**`CRON_SECRET` parity**（与 `BETTER_AUTH_SECRET` 跨端同值同理）：`CRON_SECRET` 经 `src/lib/env.ts`（serverEnv zod schema）校验，必须与 monorepo 根 `cron/.env` 同值——cron sidecar 用它发 `Authorization: Bearer $CRON_SECRET` 请求 `/api/cron/sweep`，本 app 用同值校验。改一边不改另一边 → cron 调用 401、离线用户的 auto-0 与无人房间解散全部失效（在线用户仍由 sync 懒变体兜底，但离线用户的兜底路径彻底断掉）。dev 环境两端的 `.env` 也必须同值（dev server + cron sidecar 同时跑时）。

## 房间生命周期

- **房间存在条件**：至少 1 个在线成员。无人房间由 sync（懒）或 cron（扫描）解散。
- **房主退出**：须移交所有权给另一成员，或解散房间（不允许多日无主悬空）。
- **房间字段不可变**：建房时定的核心字段（如 `schedule`）不可事后改写历史。改 schedule 只影响后续 slot，已过的 slot / CheckIn 记录原样保留。
- **删除语义**（`prisma/schema.prisma` 注释里写明）：
  - **房间硬删（dissolve）** → Cascade 清 memberships / messages / checkins。
  - **房间软删（设 `dissolvedAt`）** → Cascade 不触发，行保留供历史分析（CheckIn 统计等）。
  - **用户账号删除（宿主侧）** → 每个 `learn-together` 行的 `userId` FK `SetNull`，保留分析数据。房主拥有的房间由后续 sync 标记 dissolved；`Room.ownerId` 的 SetNull **不自身**解散房间。

## 打卡规则（CheckIn）

- **评分 0-5**：`0` = 没学；`>0` = 有学习。`rating > 0` 时 `note` **必填**（简述学了什么），`rating = 0` 时 note 可空。
- **3 分钟窗口**（`CHECKIN_WINDOW_MS`）：slot 结束后 3 分钟内可手填。`checkInDue` 由 sync 返回（`slotEnd` 在 `now - CHECKIN_WINDOW_MS .. now` 间 + 无 CheckIn + 用户在场）。
- **唯一性**：`@@unique([roomId, userId, slotStart])` 防同一用户同一 slot 重复。`submitCheckIn` server action 用 upsert 或 catch Prisma P2002 幂等处理（auto-0 与 submit 在 slotEnd 跨越 `now - CHECKIN_WINDOW_MS` 边界时可能并发，时间上已分离正常无冲突，边界竞态由唯一约束兜底、败方幂等 no-op）。
- **超时未提交**：在线则下次 sync 写 `rating=0`，离线则 Cron 写 `rating=0`。
- **校验**：`submitCheckIn` 校验窗口 + 唯一性 + rating 范围 + note 必要性。

## CI auth 漂移守卫

`scripts/lint/check-auth-schema-drift.ts`（与 learn-languages byte-identical）防消费者 auth 镜像漂移：

- **identity 列 diff**：直查 `information_schema.columns WHERE table_schema='auth'` + `pg_index` 比对 4 身份模型的标量字段（name/type/nullability/default/单列 unique），忽略 relation 字段（各 consumer 的 back-relations 按 design diverge）。
- **表存在性检测**：`pg_tables WHERE schemaname='auth'` ↔ 动态扫描 schema 里 `@@schema("auth")` 模型。DB 有 schema 无 → 「exists in DB only — a db push would DROP it」（AuthEvent 事故的教训）；schema 有 DB 无 → 「mirrored but missing — run host migration first」。先剥 `//` 注释行再匹配，注释掉的模型视为不存在。
- **三层强制**：(1) `pnpm db:push-safe`（守卫在前，drift 则 push 不执行）(2) `.husky/pre-push` 钩子（任何 `git push` 前）(3) `pnpm lint:auth-schema-drift`（CI gate）。

## 数据库

```bash
# schema 变更（只推 learn-together schema；auth schema 由 learn-everything 宿主管）
DATABASE_URL=dev_db_url  pnpm db:push-safe   # 守卫在前，auth 镜像 drift 则不执行
DATABASE_URL=prod_db_url pnpm db:push-safe
```

- 用 `prisma db push`，不用 migration；**消费者必须用 `pnpm db:push-safe`**，不用裸 `db push`
- Prisma 7 `prisma-client` 生成器，PrismaPg adapter，输出到 `generated/prisma/`；`datasource.schemas = ["auth", "learn-together"]`
- **auth schema 只读镜像**：4 身份模型 + AuthEvent，identity 列与宿主一致；back-relations（`ownedRooms` 等）按 consumer 设计 diverge
- **learn-together 业务表**：`rooms` / `room_memberships` / `chat_messages` / `checkins`（均在 `learn-together` schema）
- `Room.schedule` 用 `Json @default("[]")`（避 enum-@@schema 复杂度），时段数组 `[{startMin, endMin}, ...]`
- `CheckIn` 复合唯一 `@@unique([roomId, userId, slotStart])` 防重复打卡

## 目录结构

```
app/
├── globals.css                # @import "tailwindcss" + @source design-system + @import tokens.css
├── layout.tsx                 # 根布局：NextIntlClientProvider + getLocale + metadata
├── (app)/                     # 主应用（需登录）
│   ├── page.tsx               # / — 大厅（active rooms 列表 + 搜索 + 建房）
│   └── rooms/[roomId]/page.tsx # 房间详情（三 tab：聊天/统计/设置）
├── api/
│   └── cron/sweep/route.ts    # cron sidecar 入口（CRON_SECRET 守卫，每分钟 auto-0 + 解散）
proxy.ts                        # Cookie-based locale 检测（同 learn-everything 架构）
messages/<8 locales>.json
src/
├── components/                # 业务组件（房间/聊天/打卡 UI 等）
├── config/
│   ├── app.ts                 # 实时/房间/打卡常量（见「实时 sync 常量」）
│   └── i18n.ts                # SUPPORTED_LOCALES (8) + DEFAULT_LOCALE
├── i18n/request.ts            # getRequestConfig：读 locale cookie → import messages
├── lib/
│   ├── auth/index.ts          # createConsumerAuth() 薄消费者实例
│   ├── auth-redirect.ts       # loginRedirectUrl + hostLogoutUrl（指向 lernu.cc）
│   ├── action-result.ts       # ActionResult 类型 + UNAUTHORIZED_RESULT + withActionErrorHandling
│   ├── db/                    # Prisma client（PrismaPg adapter，generated/prisma/）
│   ├── env.ts                 # serverEnv zod 校验 DATABASE_URL/BETTER_AUTH_*/NEXT_PUBLIC_BASE_URL/CRON_SECRET（CRON_SECRET 必须与 cron sidecar 同值）
│   ├── errors.ts              # ExpectedError / ValidateError / LookUpError
│   └── logger/                # Winston
├── modules/                   # 业务三层（room/room-view/checkin/sync/shared）
└── utils/
scripts/lint/
├── check-auth-schema-drift.ts # auth 镜像漂移守卫（与 lang byte-identical）
├── check-file-length.ts       # 400 行上限
└── find-unused-i18n-keys.ts   # AST-based i18n 检查（双扫 src + app）
```

## 技术栈

Next.js 16 (App Router) · React 19 + Compiler · TypeScript · Tailwind CSS v4 · Zod v4 · Prisma 7（multiSchema：`learn-together` 业务 + `auth` 只读镜像）· better-auth（**消费者**，薄实例只读 session）· next-intl (8 语言) · Zustand v5 · ESLint ^9

## 约定

- **`@goddonebianu/design-system` 组件库（card/shadow 美学）**：通用 UI 元素一律用包内原语，禁重写本地等价物。Subpath 导入（`@goddonebianu/design-system/card`），禁 barrel 聚合导入。
- **i18n（cookie-based，8 语言，无 URL locale 段）**：Locale 从 `locale` cookie 解析（首次访问由 `proxy.ts` 按 Accept-Language 检测）。Client 组件 `useTranslations('Namespace')`，Server 组件 `getTranslations('Namespace')`。
- **Tailwind CSS v4**：`app/globals.css` 用 `@import "tailwindcss"` + `@source "../node_modules/@goddonebianu/design-system/src"` + `@import "@goddonebianu/design-system/tokens.css"`。
- **React Compiler** 已启用——不要手写 `useMemo`/`useCallback`/`memo()`。
- **路径别名** `@/*` → `./src/*`。

## 命令

```bash
pnpm dev                   # next dev
pnpm build                 # next build
pnpm start                 # next start
pnpm lint                  # eslint
pnpm lint:auth-schema-drift # auth 镜像漂移自检
pnpm lint:max-lines        # 400 行文件上限
pnpm lint:i18n             # AST-based i18n 死键 + 翻译完整性（--check）
pnpm typecheck             # tsc --noEmit
pnpm test                  # vitest run
pnpm db:push-safe          # lint:auth-schema-drift && prisma db push（守卫在前）
pnpm db:push               # prisma db push（无守卫，慎用）
pnpm format                # prettier --check .
pnpm format:fix            # prettier --write .
```

Husky `pre-commit` 运行 `lint-staged`（eslint on `*.{ts,tsx}`，prettier --check on `*.{ts,tsx,css,json,md}`）。`.husky/pre-push` 运行 `lint:auth-schema-drift`。

## 部署

Docker compose（service `learn-together`，子域名 `room.lernu.cc`）。构建经根 `docker-compose.yml` → `apps/learn-together/Dockerfile`（Next.js standalone），镜像推 TCR（`registry.example.com/lernu/learn-together:latest`），由 `scripts/deploy.sh` 一键部署。域名经 VPS 上的 cloudflared systemd 服务（remotely-managed 模式，ingress 在 CF Dashboard）路由到 `127.0.0.1:43224`。**必需环境变量**（见 `apps/learn-together/.env.example`）：`DATABASE_URL`（共享 Postgres）、`BETTER_AUTH_SECRET`（与宿主同值）、`BETTER_AUTH_URL`（`https://room.lernu.cc`）、`NEXT_PUBLIC_BASE_URL`（`https://room.lernu.cc`，回流子域必需）、`CRON_SECRET`（生产必设，与 `cron/.env` 同值——cron sidecar 每分钟 hit `/api/cron/sweep`）。可选 `NEXT_PUBLIC_LERNU_ORIGIN`（默认 `https://lernu.cc`，本地 dev 指向本地宿主）。改 `BETTER_AUTH_SECRET` 必须同步改宿主 + learn-languages，否则 SSO token 跨 app 解析失败。完整部署/更新/rollback runbook 见根 `DEPLOY.md`。
