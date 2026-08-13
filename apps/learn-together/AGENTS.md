# LEARN-TOGETHER · 学一起

lernu.cc 协作自习室（品牌「学一起」/「Learn Together」）。房间 / 实时 presence / 时段打卡 / 统计。技术栈：Next.js 16 App Router + React 19 + Tailwind v4 + next-intl（8 语言，cookie-based）+ Prisma 7（业务库 lernu_together + 身份库 lernu 双 client）+ better-auth（**auth 消费者**，登录跳 `lernu.cc`）+ Zustand v5 + Zod v4。消费 `@goddonebianu/design-system` 与 `@lernu/shared-business`。部署 `room.lernu.cc`（Docker compose，runbook 见根 [`AGENTS.md`](../../AGENTS.md#部署铁律)）。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

| #   | 命令                          | 作用                                                            |
| --- | ----------------------------- | --------------------------------------------------------------- |
| 1   | `pnpm lint`                   | 代码质量                                                        |
| 2   | `pnpm lint:auth-schema-drift` | auth schema 镜像漂移自检（消费者禁止推 auth DDL）               |
| 3   | `pnpm lint:i18n`              | i18n 死键 + 翻译完整性检查                                      |
| 4   | `pnpm lint:max-lines`         | 文件行数检查                                                    |
| 5   | `pnpm typecheck`              | 类型检查                                                        |
| 6   | `pnpm test`                   | vitest 单测                                                     |
| 7   | `pnpm build`                  | 构建验证（依赖 schema 关系，schema 变更须先 db:push-safe 两库） |
| 8   | `git commit`                  | 提交改动                                                        |

> 不要跳过 lint 直接 commit，也不要跳过 build 直接结束。lint/build 失败说明改动有问题。删除/重命名文件时，必须同步更新引用该文件的测试和导入。`lint:auth-schema-drift` 也会被 `.husky/pre-push` 钩子 + `pnpm db:push-safe` 强制——任何 `git push` / `db push` 前都会拦截漂移的 auth 镜像。

## 硬约束

- 所有 server action 必须有认证检查（`getCurrentUserId` / `requireUserId`）。消费者只读 session，登录跳 `lernu.cc`，无本地 signup/login 路由
- 所有 API 路由必须校验 ownership（cron sweep 路由用 `CRON_SECRET` 守卫，不是 session），请求体用 Zod 校验
- schema 不允许裸 FK，必须用 Prisma relation + `onDelete` 规则（房间硬删 Cascade；用户删除不在 schema 层——跨库无 FK，走宿主回调，见「关键业务规则 · 删除语义」）
- `.ts` / `.tsx` 不超过 400 行（`lint:max-lines` 强制）。超限时优先拆分为职责单一的多个模块/文件，不要靠删注释、压缩逻辑、合并行来硬塞
- **schema 变更时先 `pnpm db:push-safe` 到 `.env` 和 `.env.production` 两个库**（消费者禁止推 auth DDL，守卫在前）
- 新增/修改 i18n key 时必须同时补全所有 `SUPPORTED_LOCALES`（8 语言，见 `src/config/i18n.ts`；机制见根 `AGENTS.md`「i18n 共享约定」）。`lint:i18n` 校验跨语言 key 完整性 + 空值占位符（null / `""` / 纯空白），缺失即失败，不走 baseline
- 所有外部数据（用户输入 / cron 负载 / `JSON.parse` 非可信输入）必须用 Zod 校验后再使用
- `prisma.*.findMany()` 在可增长表上必须有 `take` 限制（`ROOM_LIST_TAKE` / `ROOM_SEARCH_TAKE`，见 `src/config/app.ts`）。禁止无限制 `findMany`
- 实时 sync 行为常量集中在 `src/config/app.ts`（见「架构不变量 · 实时 sync」），不在调用点硬编码。改常量是 deploy
- 新增 `where` / `orderBy` 查询模式时，确认 `schema.prisma` 有对应的 `@@index`

## 架构不变量

### 模块三层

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

组件分为两层：设计原语由 `@goddonebianu/design-system` 包提供（monorepo workspace 包 `workspace:*`，CVA + Radix 基础组件，导入路径 `@goddonebianu/design-system/{name}`；`cn` 从 `@goddonebianu/design-system/cn` 消费），业务组件位于 `src/components/`。页面专属组件随 page.tsx 放置，不放到 `src/components/`。接线细节见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。

`page.tsx` 是薄壳组件：如果页面需要客户端交互，提取 `*Client.tsx` 组件，`page.tsx` 只负责渲染壳和传递初始 props，不应超过 ~50 行。

### 实时 sync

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

**`CRON_SECRET` parity**（与 `BETTER_AUTH_SECRET` 跨端同值同理）：`CRON_SECRET` 经 `src/lib/env.ts`（serverEnv zod schema）校验，必须与 monorepo 根 `cron/.env` 同值——cron sidecar 用它发 `Authorization: Bearer $CRON_SECRET` 请求 `/api/cron/sweep`，本 app 用同值校验（一致性由根 `pnpm check-invariants` 强制校验）。改一边不改另一边 → cron 调用 401、离线用户的 auto-0 与无人房间解散全部失效（在线用户仍由 sync 懒变体兜底，但离线用户的兜底路径彻底断掉）。dev 环境两端的 `.env` 也必须同值（dev server + cron sidecar 同时跑时）。

### 数据库（业务库 lernu_together + 身份库 lernu）

**双 Prisma client**：`prisma`（业务，连 `DATABASE_URL` = lernu_together）+ `identityPrisma`（auth 镜像，连 `IDENTITY_DATABASE_URL` = lernu）。业务表（rooms/memberships/messages/checkins）与用户身份**跨库**——业务表的 `userId`/`ownerId` 是普通字符串列（无 FK），展示用户信息用 `@/lib/db/user-identity` 的 `loadUserIdentityMap` 批量从身份库取（禁止 N+1 逐条查）。

```bash
# schema 变更：只推业务库（lernu_together）；身份库 lernu 由宿主管，本端绝不 push
pnpm db:push-safe   # lint:auth-schema-drift（比对 identity.prisma ↔ 身份库）&& prisma db push
```

- 用 `prisma db push`，不用 migration；**必须用 `pnpm db:push-safe`**，不用裸 `db push`
- Prisma 7 `prisma-client` 生成器，双 schema：`prisma/schema.prisma`（业务 → `generated/prisma`）+ `prisma/identity.prisma`（auth 镜像 → `generated/prisma-identity`）；postinstall 两个都 generate
- **auth 镜像在 `prisma/identity.prisma`**（只读、仅生成 identity client 供 better-auth session 校验 + 漂移守卫比对，**绝不 push**）；守卫传 `databaseUrl: IDENTITY_DATABASE_URL` + `schemaFile: prisma/identity.prisma`（`runDriftCheck` 支持自定义路径，见 [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md#漂移守卫runDriftCheck-mode)）
- **learn-together 业务表**：`rooms` / `room_memberships` / `chat_messages` / `checkins`（均在 `learn-together` schema）
- `Room.schedule` 用 `Json @default("[]")`（避 enum-@@schema 复杂度），时段数组 `[{startMin, endMin}, ...]`
- `CheckIn` 复合唯一 `@@unique([roomId, userId, slotStart])` 防重复打卡

## 关键业务规则

### 房间生命周期

- **房间存在条件**：至少 1 个在线成员。无人房间由 sync（懒）或 cron（扫描）解散
- **房主退出**：须移交所有权给另一成员，或解散房间（不允许多日无主悬空）
- **房间字段不可变**：建房时定的核心字段（如 `schedule`）不可事后改写历史。改 schedule 只影响后续 slot，已过的 slot / CheckIn 记录原样保留
- **删除语义**（`prisma/schema.prisma` 注释里写明）：
  - **房间硬删（dissolve）** → Cascade 清 memberships / messages / checkins
  - **房间软删（设 `dissolvedAt`）** → Cascade 不触发，行保留供历史分析（CheckIn 统计等）
  - **用户账号删除（宿主侧）** → 跨库无 FK，宿主回调 `POST /api/internal/user-deleted`（`CRON_SECRET` Bearer 守卫 + Zod body `{ userId }`，幂等）：`Room.ownerId` 置 null、删 `RoomMembership`、`ChatMessage.userId` 置 null（消息保留供历史）、删 `CheckIn`。房主拥有的房间由后续 sync/cron 解散；`Room.ownerId` 置 null **不自身**解散房间

### 打卡规则（CheckIn）

- **评分 0-5**：`0` = 没学；`>0` = 有学习。`rating > 0` 时 `note` **必填**（简述学了什么），`rating = 0` 时 note 可空
- **3 分钟窗口**（`CHECKIN_WINDOW_MS`）：slot 结束后 3 分钟内可手填。`checkInDue` 由 sync 返回（`slotEnd` 在 `now - CHECKIN_WINDOW_MS .. now` 间 + 无 CheckIn + 用户在场）
- **唯一性**：`@@unique([roomId, userId, slotStart])` 防同一用户同一 slot 重复。`submitCheckIn` server action 用 upsert 或 catch Prisma P2002 幂等处理（auto-0 与 submit 在 slotEnd 跨越 `now - CHECKIN_WINDOW_MS` 边界时可能并发，时间上已分离正常无冲突，边界竞态由唯一约束兜底、败方幂等 no-op）
- **超时未提交**：在线则下次 sync 写 `rating=0`，离线则 Cron 写 `rating=0`
- **校验**：`submitCheckIn` 校验窗口 + 唯一性 + rating 范围 + note 必要性

## 认证（auth 消费者）

**本仓库是 better-auth 的消费者**（thin consumer）。auth 生命周期（signup、邮件验证、IP 限流、hooks、AuthEvent 审计）全在 learn-everything 宿主（`lernu.cc`）。Session 在宿主签发，经 `.lernu.cc` 跨子域 cookie 共享；本仓库经 `identityPrisma` 连身份库（lernu）校验那个 cookie，业务数据在 lernu_together。**消费者共性约束（登录入口 / secure cookies / username plugin / signOut 两步 / 禁推 auth DDL / secret 同值）见 [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md#消费者职责learn-languages--learn-together-共六条单一真源)，下文只列本仓库特有点。** 详细机制见根 `AGENTS.md`「SSO 架构」。

```typescript
import { requireUserId } from "@/modules/shared/action-utils";
const auth = await requireUserId();
if (typeof auth !== "string") return auth; // returns UNAUTHORIZED_RESULT
const userId = auth;
```

`src/lib/auth/index.ts` 用 `@lernu/auth-tooling/create-consumer-auth` 的 `createConsumerAuth()` 工厂创建薄实例。共享 SSO 配置（secret/useSecureCookies/crossSubDomainCookies/trustedOrigins/session.cookieCache/plugins）焊在工厂里——本仓库只传 `prisma` + `secret` + `baseURL` + `nodeEnv`，**结构上不可能漂移**。**无** signup/emailVerification/hooks/databaseHooks——只 `auth.api.getSession` 读 session。

**本仓库特有点：**

- **身份读取唯一入口**：`getCurrentUserId`（`src/modules/shared/action-utils.ts`）永不抛错（DB/auth 抖动返回 null，页面降级为「未登录」而非 500）
- **登录 redirect 构造**：`src/lib/auth-redirect.ts` 的 `loginRedirectUrl(currentPath)` 统一构造（`NEXT_PUBLIC_BASE_URL` 拼绝对目标）。`NEXT_PUBLIC_BASE_URL` 生产必须设（`https://room.lernu.cc`）

## 查找指引

| 任务                               | 位置                                                | 说明                                                         |
| ---------------------------------- | --------------------------------------------------- | ------------------------------------------------------------ |
| 大厅（active rooms + 搜索 + 建房） | `app/(app)/page.tsx`                                | 需登录                                                       |
| 房间详情（聊天/统计/设置三 tab）   | `app/(app)/rooms/[roomId]/page.tsx`                 | 需登录                                                       |
| cron sweep 入口                    | `app/api/cron/sweep/route.ts`                       | `CRON_SECRET` 守卫，每分钟                                   |
| 用户删除回调                       | `app/api/internal/user-deleted/route.ts`            | `CRON_SECRET` 守卫，宿主删号后匿名化业务行（幂等）           |
| 实时/房间/打卡常量                 | `src/config/app.ts`                                 | 改值是 deploy                                                |
| 消费者 auth 实例                   | `src/lib/auth/index.ts`                             | `createConsumerAuth()` 薄实例                                |
| 登录/登出跳转                      | `src/lib/auth-redirect.ts`                          | loginRedirectUrl + hostLogoutUrl                             |
| 结果类型/守卫                      | `src/lib/action-result.ts`                          | ActionResult + UNAUTHORIZED_RESULT + withActionErrorHandling |
| 身份读取                           | `src/modules/shared/action-utils.ts`                | getCurrentUserId / requireUserId                             |
| env 校验                           | `src/lib/env.ts`                                    | serverEnv zod（含 `CRON_SECRET` parity）                     |
| 业务三层模块                       | `src/modules/{room,room-view,checkin,sync,shared}/` | 见「架构不变量 · 模块三层」                                  |

## 命令

```bash
pnpm dev                   # next dev
pnpm build                 # next build
pnpm start                 # next start
pnpm lint                  # eslint
pnpm lint:auth             # server action 认证守卫扫描（// @public 豁免公开函数）
pnpm lint:auth-schema-drift # auth 镜像漂移自检
pnpm lint:max-lines        # 400 行上限
pnpm lint:i18n             # AST-based i18n 死键 + 翻译完整性（--check）
pnpm typecheck             # tsc --noEmit
pnpm test                  # vitest run
pnpm db:push-safe          # lint:auth-schema-drift && prisma db push（守卫在前）
pnpm format                # prettier --check .
pnpm format:fix            # prettier --write .
```

## 部署

Docker compose（service `learn-together`，子域名 `room.lernu.cc`）→ TCR 镜像 → `scripts/deploy.sh` 一键部署。域名经 VPS 上的 cloudflared systemd 服务（remotely-managed 模式，ingress 在 CF Dashboard）路由到 `127.0.0.1:43224`。**必需环境变量**（见 `.env.example`）：`DATABASE_URL`（业务库 lernu_together）、`IDENTITY_DATABASE_URL`（身份库 lernu，better-auth session 校验用）、`BETTER_AUTH_SECRET`（与宿主同值）、`BETTER_AUTH_URL`（`https://room.lernu.cc`）、`NEXT_PUBLIC_BASE_URL`（`https://room.lernu.cc`，回流子域必需）、`CRON_SECRET`（生产必设，与 `cron/.env` 同值——cron sidecar 每分钟 hit `/api/cron/sweep`）。可选 `NEXT_PUBLIC_LERNU_ORIGIN`（默认 `https://lernu.cc`，本地 dev 指向本地宿主）。改 `BETTER_AUTH_SECRET` 必须同步改宿主 + learn-languages，否则 SSO token 跨 app 解析失败。完整部署/更新/rollback runbook 见根 `AGENTS.md`。

## 维护

| 你改了              | 必须同步                                                                                |
| ------------------- | --------------------------------------------------------------------------------------- |
| 实时 sync 常量/逻辑 | 「架构不变量 · 实时 sync」                                                              |
| schema 变更         | 「架构不变量 · 数据库」+（auth 镜像时）根 `AGENTS.md`「SSO 架构」                       |
| 房间/打卡规则       | 「关键业务规则」                                                                        |
| 新增 lint           | 「任务完成流程」表                                                                      |
| 认证接线            | 「认证」节 + [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md) |

通用工程纪律（禁 as any / React Compiler / `.then()` 无 `.catch()` 等）见根 `AGENTS.md`「通用代码纪律」；design-system 接线见 [`packages/design-system/AGENTS.md`](../../packages/design-system/AGENTS.md)。
