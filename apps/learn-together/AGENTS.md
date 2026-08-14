# LEARN-TOGETHER · 学一起

lernu.cc 协作自习室（品牌「学一起」）。房间 / 实时 presence / 时段打卡 / 统计。技术栈：Next.js 16 App Router + React 19 + Tailwind v4 + next-intl（8 语言，cookie-based）+ Prisma 7（业务库 lernu_together + 身份库 lernu 双 client）+ better-auth（**auth 消费者**，登录跳 `lernu.cc`）+ Zustand v5 + Zod v4。消费 `@goddonebianu/design-system` 与 `@lernu/shared-business`。部署 `room.lernu.cc`（Docker compose，runbook 见 [`docs/ops/DEPLOYMENT.md`](../../docs/ops/DEPLOYMENT.md)）。

## 任务完成流程

每次代码修改完成后，必须按顺序执行：

| #   | 命令                          | 作用                                              |
| --- | ----------------------------- | ------------------------------------------------- |
| 1   | `pnpm lint`                   | 代码质量                                          |
| 2   | `pnpm lint:auth`              | server action 认证守卫扫描（`// @public` 豁免）   |
| 3   | `pnpm lint:auth-schema-drift` | auth schema 镜像漂移自检（消费者禁止推 auth DDL） |
| 4   | `pnpm lint:i18n`              | i18n 死键 + 翻译完整性检查                        |
| 5   | `pnpm lint:max-lines`         | 文件行数检查                                      |
| 6   | `pnpm typecheck`              | 类型检查                                          |
| 7   | `pnpm test`                   | vitest 单测                                       |
| 8   | `pnpm build`                  | 构建验证（schema 变更须先 `pnpm db:push-safe`）   |
| 9   | `git commit`                  | 提交改动                                          |

改了 AGENTS.md / docs：加跑 `pnpm -w lint:docs`（根目录文档校验）。`lint:auth-schema-drift` 亦被 `.husky/pre-push` + `pnpm db:push-safe` 强制。

## 硬约束

- 所有 server action 必须有认证检查（`getCurrentUserId` / `requireUserId`）；API 路由必须校验 ownership + Zod 请求体（cron sweep 用 `CRON_SECRET` 守卫，不是 session）（强制者:`lint:auth` 限 action 扫描；路由 ownership ⚠ 未强制）
- schema 不允许裸 FK，必须用 Prisma relation + `onDelete` 规则（⚠ 未强制）
- `.ts` / `.tsx` 不超过 400 行，超限拆分而非压缩硬塞（强制者:`lint:max-lines`）
- **schema 变更时先 `pnpm db:push-safe` 到 `.env` 和 `.env.production` 两个库**，不用裸 `db push`（强制者:`lint:auth-schema-drift`，守卫在前）
- 新增/修改 i18n key 必须同时补全全部 8 个 `SUPPORTED_LOCALES`，空值占位即失败，不走 baseline（强制者:`lint:i18n`）
- `lint:i18n` 的 AST 分析器只认组件内字面量 `t("key")` 调用：translator 不作为 prop 穿透、绑定名固定 `t`、禁动态 key `t(varName)`——否则整组 key 误报未使用，且 `tsc`/`eslint` 不查这个（强制者:`lint:i18n`）
- 所有外部数据（用户输入 / cron 负载 / `JSON.parse` 非可信输入）必须 Zod 校验后再使用（⚠ 未强制）
- `prisma.*.findMany()` 在可增长表上必须有 `take` 限制（`ROOM_LIST_TAKE` / `ROOM_SEARCH_TAKE`）（⚠ 未强制）
- 实时 sync 行为常量集中在 `src/config/app.ts`，不在调用点硬编码；改常量是 deploy（⚠ 未强制）
- 新增 `where` / `orderBy` 查询模式时，确认 `schema.prisma` 有对应 `@@index`（⚠ 未强制）

## 架构不变量

### 模块三层

action → service → repository 三层，每模块六文件（`{name}-{action,action-dto,service,service-dto,repository,repository-dto}.ts`）。纪律细节、测试规则与 sync 语义见 [`src/modules/AGENTS.md`](src/modules/AGENTS.md)（L2）。

| 模块         | 职责                                                                               |
| ------------ | ---------------------------------------------------------------------------------- |
| `room/`      | 房间 CRUD（建/搜/加入/离开/移交/解散/设密码/改 schedule）                          |
| `room-view/` | 房间内视图聚合（成员/消息/统计/tab 数据）                                          |
| `checkin/`   | 时段打卡（评分 0-5 + note + auto-0 兜底）                                          |
| `sync/`      | 实时 sync（presence 心跳 + 消息拉取 + auto-0 在线兜底 + cron 离线兜底 + 空房解散） |
| `shared/`    | 跨模块工具（`getCurrentUserId` / `requireUserId`）                                 |

### 实时 sync

**AJAX 轮询**（`SYNC_INTERVAL_MS` 间隔调 `syncRoom`），**不上 WebSocket / Redis**（Scope OUT——重新评估条件：出现多房间广播或 >100 并发用户的真实需求）。每次 sync：拉新消息、刷新 presence、在线用户过期 slot auto-0、解散无人房间。

<!-- generated:constants(src="src/config/app.ts") -->

| 常量                   | 值                    | 含义                                                           |
| ---------------------- | --------------------- | -------------------------------------------------------------- |
| `PRESENCE_TIMEOUT_MS`  | `60_000`              | lastSeenAt 比此值旧即离线（sync 懒清理 + cron 共用）           |
| `SYNC_INTERVAL_MS`     | `3_000`               | 客户端 syncRoom 轮询间隔（新鲜度 vs QPS）                      |
| `CHECKIN_WINDOW_MS`    | `180_000`             | slot 过期未填的宽限窗口（3 分钟），超此即 auto-0               |
| `SLOT_MINUTES`         | `30`                  | 打卡 slot 宽度，对齐 :00/:30 边界                              |
| `MESSAGE_MAX_LEN`      | `5_000`               | 单条消息字符上限（写入强制）                                   |
| `AUTOZERO_LOOKBACK_MS` | `24 * 60 * 60 * 1000` | 24h。auto-0 回看上限（最坏 48 slot），离线更久的旧 slot 失覆盖 |
| `ROOM_LIST_TAKE`       | `100`                 | 大厅初始渲染返回上限                                           |
| `ROOM_SEARCH_TAKE`     | `50`                  | 大厅搜索返回上限                                               |
| `ROOM_PASSWORD_ROUNDS` | `10`                  | 房间密码 bcrypt cost（bcryptjs）                               |

<!-- /generated:constants -->

**auto-0 双保险**：在线用户由下次 sync 内嵌补，离线用户由 cron sidecar 扫描补（`app/api/cron/sweep/route.ts`，每分钟，`CRON_SECRET` Bearer 守卫，未配则 503 拒执行）。客户端 3 分钟倒计时只是 UI 引导；触发对象按 membership 区间服务端判定，不信客户端时钟。

**`CRON_SECRET` parity**：与根 `cron/.env` 同值（一致性由根 `pnpm check-invariants` 强制校验）——改一边不改另一边 → cron 401、离线用户 auto-0 与无人房解散全断。dev 两端 `.env` 也须同值。

### 数据库（业务库 lernu_together + 身份库 lernu）

双 client 机制见 [`src/lib/AGENTS.md`](src/lib/AGENTS.md)（L2）。要点：`prisma/schema.prisma`（业务）+ `prisma/identity.prisma`（auth 只读镜像，**绝不 push**，postinstall 双 generate）；`Room.schedule` 用 Json 存 `[{startMin, endMin}]`；`CheckIn` 复合唯一 `@@unique([roomId, userId, slotStart])`。

## 关键业务规则

### 房间生命周期

- 房间存在条件：至少 1 个在线成员；无人房间由 sync（懒）或 cron（扫描）解散
- 房主退出：须移交所有权或解散（不允许多日无主悬空）
- 房间核心字段不可变：改 schedule 只影响后续 slot，已过的 slot / CheckIn 原样保留
- 删除语义：硬删（dissolve）Cascade 清全部子行；软删（设 `dissolvedAt`）行保留供统计；宿主删号走回调 `POST /api/internal/user-deleted`（`CRON_SECRET` 守卫，幂等：ownerId 置 null、删 membership/checkin、消息 userId 置 null 保留历史；`ownerId` 置 null **不自身**解散房间，由后续 sync/cron 解散）

### 打卡规则（CheckIn）

- 评分 0-5：`0` = 没学；`>0` = 有学习且 `note` 必填（简述学了什么）
- 3 分钟窗口（`CHECKIN_WINDOW_MS`）：`checkInDue` 由 sync 返回（`slotEnd` 在窗口内 + 无 CheckIn + 在场）
- 唯一性：`@@unique` + catch Prisma P2002 幂等 no-op（先写者胜语义与竞态场景见 [`src/modules/AGENTS.md`](src/modules/AGENTS.md)）
- 超时未提交：在线下次 sync 写 0，离线 cron 写 0

## 认证（auth 消费者）

消费者六条共性约束的单一真源在 [`packages/auth-tooling/AGENTS.md`](../../packages/auth-tooling/AGENTS.md)，此处不复述。`src/lib/auth/index.ts` 用 `createConsumerAuth()` 工厂创建薄实例（共享 SSO 配置焊在工厂里，只传 `prisma` + `secret` + `baseURL` + `nodeEnv`）；无 signup/emailVerification/hooks——只 `auth.api.getSession` 读 session。

- **身份读取唯一入口**：`getCurrentUserId`（`src/modules/shared/action-utils.ts`）永不抛错（DB/auth 抖动返回 null，页面降级为未登录而非 500）；无单用户 dev 兜底，永远走真实 session
- **登录 redirect 构造**：`src/lib/auth-redirect.ts` 的 `loginRedirectUrl(currentPath)` 统一构造；`NEXT_PUBLIC_BASE_URL` 生产必须设（`https://room.lernu.cc`）
- **机制级 SSO smoke**（cookie 签名配方 + 假阳性陷阱）：见 [`src/lib/AGENTS.md`](src/lib/AGENTS.md)

## 查找指引

| 任务                               | 位置                                                               | 说明                                   |
| ---------------------------------- | ------------------------------------------------------------------ | -------------------------------------- |
| 大厅（active rooms + 搜索 + 建房） | `app/(app)/page.tsx`                                               | 需登录                                 |
| 房间详情（聊天/统计/设置三 tab）   | `app/(app)/rooms/[roomId]/page.tsx`                                | 需登录                                 |
| cron sweep 入口                    | `app/api/cron/sweep/route.ts`                                      | `CRON_SECRET` 守卫，每分钟             |
| 用户删除回调                       | `app/api/internal/user-deleted/route.ts`                           | `CRON_SECRET` 守卫，幂等               |
| 常量 / 消费者 auth / redirect      | `src/config/app.ts` / `src/lib/auth/` / `src/lib/auth-redirect.ts` | 改值是 deploy                          |
| env 校验                           | `src/lib/env.ts`                                                   | serverEnv zod（含 CRON_SECRET parity） |
| 业务三层模块                       | `src/modules/`                                                     | 纪律见 L2                              |

## 命令

<!-- generated:commands -->

| 命令                     | 执行                                                                 |
| ------------------------ | -------------------------------------------------------------------- |
| `dev`                    | `next dev`                                                           |
| `build`                  | `next build`                                                         |
| `start`                  | `next start`                                                         |
| `lint`                   | `eslint`                                                             |
| `lint:auth`              | `tsx scripts/lint/check-auth.ts`                                     |
| `lint:i18n`              | `tsx ../../scripts/lint/find-unused-i18n-keys.ts --check`            |
| `lint:max-lines`         | `tsx ../../scripts/lint/check-file-length.ts`                        |
| `lint:auth-schema-drift` | `tsx scripts/lint/check-auth-schema-drift.ts`                        |
| `db:push-safe`           | `tsx scripts/lint/check-auth-schema-drift.ts && prisma db push`      |
| `typecheck`              | `tsc --noEmit`                                                       |
| `test`                   | `vitest run`                                                         |
| `format`                 | `prettier --check .`                                                 |
| `format:fix`             | `prettier --write .`                                                 |
| `postinstall`            | `prisma generate && prisma generate --schema prisma/identity.prisma` |

<!-- /generated:commands -->

## 部署

Docker compose（service `learn-together`，`room.lernu.cc`）→ TCR 镜像 → `scripts/deploy.sh`。必需 env 见 `.env.example`；`BETTER_AUTH_SECRET` 与宿主 + learn-languages 同值，`CRON_SECRET` 与 `cron/.env` 同值。完整 runbook：[`docs/ops/DEPLOYMENT.md`](../../docs/ops/DEPLOYMENT.md)。

## 维护

| 你改了              | 必须同步                                                          |
| ------------------- | ----------------------------------------------------------------- |
| 实时 sync 常量/逻辑 | 本文件常量块（`pnpm -w docs:sync`）+ L2「sync 语义」              |
| schema 变更         | 「架构不变量 · 数据库」+（auth 镜像时）根 `AGENTS.md`「SSO 架构」 |
| 房间/打卡规则       | 「关键业务规则」                                                  |
| 新增 lint           | 「任务完成流程」表                                                |
| 认证接线            | 「认证」节 + `packages/auth-tooling/AGENTS.md`                    |
| 测试 / DTO 拆分     | `src/modules/AGENTS.md`「三层纪律与测试」                         |
