# src/modules — 三层纪律、测试纪律与 sync 语义

Scope: `src/modules/**`（room / room-view / checkin / sync / shared）。本文件优先于 app `AGENTS.md`（L1）；L1 保留模块清单与约束。

## 三层纪律与测试

- action（`"use server"` + 认证）→ service（业务规则）→ repository（Prisma）。每模块六文件：`{name}-{action,action-dto,service,service-dto,repository,repository-dto}.ts`
- **被单测的纯函数放 `{name}-service-dto.ts`，对 env/db/auth 零传递依赖**——`src/lib/env.ts` 模块加载即 parse，CI 缺 env 时任何传递导入它的测试文件崩溃（机制见 `src/lib/AGENTS.md`）。DTO 层只 import 纯常量（如 `@/config/app`）或零 import
- `vitest.config.ts` 用手动 `resolve.alias`（`@` → `src`）：vitest 不读 tsconfig paths，零依赖实现（不用 vite-tsconfig-paths）。测试 import `@/...` 的模块都依赖它
- 从兄弟模块 import 纯 helper（如 checkin 复用 sync 的 `parseSchedule`）不是「改」它——约束是不编辑对方的文件

## sync 语义（非显而易见）

- **slot 时间运算用本地午夜**推导天边界（`setHours(0,0,0,0)` + `setDate(d+1)`，DST 安全）；禁 `Math.floor(ms / MS_PER_DAY)`——UTC 午夜让非 UTC 宿主上全部 slot 落窗口外，auto-0 静默失效。vitest 跑在宿主时区，时区错了纯函数断言会大声失败（这是特性）
- **消息分页按 `createdAt` 游标**（`@@index([roomId, createdAt])`）：Prisma 7 `cuid()` 生成 cuid2（随机、无时间序），`id > lastId` 字符串比较无意义。客户端传 `lastMessageId`，服务端解析成 createdAt 再过滤
- **auto-0 枚举把 `fromMs` 前扩一个 slot 宽度**（`joinedAt - SLOT_MS`）——否则 9:55 加入的用户，9:30-10:00 的 slot 起点早于 joinedAt 被静默跳过，永不 auto-0
- **cron auto-0 把 `joinedAt` 盖在回看上限上**（`max(joinedAt, now - AUTOZERO_LOOKBACK_MS)`）——否则一个几个月前加入的用户让每次 tick 回填几千个 slot
- **竞态安全解散**：`$transaction` 里 `room.updateMany({ where: { id, dissolvedAt: null }, ... })` + 成员 `updateMany where leftAt: null`——败者影响 0 行，并发解散 = 一次有效 + 一次 no-op，无需行锁
- `shouldDissolve` 的 EMPTY 分支在结构上不可达（OWNER_TIMEOUT 已含房主在线 → onlineCount ≥ 1），保留作防御；测试钉住实际行为

## 模式（写新交互前先查）

- **组件作用域 Zustand**：vanilla `createStore` + Context provider + `useState(createXStore)` 惰性创建。禁模块级 `create()` 单例——跨房间导航泄漏 presence/message。`useState(() => store)` 而非 `useRef`（render 期读 ref 会触发 `react-hooks/refs`）
- **`setInterval` 回调经 `store.getState()` 读游标**——闭包捕获的 state 在 interval 创建时就冻结，游标永不前进
- **tab 隐藏暂停轮询**：`visibilitychange` → hidden 清 interval，回前台立即 tick + 重启——N 个后台 tab 各烧 0.33 QPS 是纯浪费
- **乐观回显推游标**：`sendMessage` 成功后本地追加消息并把游标设为新消息 id，服务端不再重投（无回显则自己的消息等 3s）
- **join 幂等三步顺序**：查 OPEN（no-op）→ 查最新 LEFT（重开）→ 创建。顺序错了铸造第二条 OPEN 行，presence 重复计数
- **P2002 catch 是幂等原语，先写者胜**（用户显式自评压过竞态 auto-0）；刻意不用 upsert——upsert 须决定冲突字段谁胜出，而先写者胜才是正确语义
- **倒计时是派生值**：`remainingMs` 从固定截止线 + 外推服务端时间派生，`open` 布尔随它翻转——无 setState-in-effect。服务端提交时用服务端 `now` 重校验窗口（永远不信客户端时钟）
- **dialog 输入重置靠卸载**：受控输入放进只在 `DialogContent` 内渲染的子组件 + `key={id}`，关闭即重置——不用 effect
