# learn-together — learnings

构建 learn-together 过程中积累的运维经验、坑点和非显而易见的机制。仅追加，最新内容在末尾。

---

## T18 — 轻量 better-auth 消费者 + SSO + app 壳

### 1. better-auth session cookie 是签名过的 —— 是 `token.base64hmac`，不是原始 token

本任务最大的一个坑。`auth.api.getSession` 不会直接拿原始 session token 去查库。better-auth（经 `better-call` 的 `crypto.mjs`）把 session 存成**签名 cookie**：cookie 值是 `${rawToken}.${signature}`，其中：

- `signature = base64( HMAC-SHA256(secret_utf8_bytes, rawToken_utf8_bytes) )`
  —— **标准 base64（带 padding）**（32 字节 SHA-256 输出对应 44 个字符），不是 base64url-nopad。`better-call/context.mjs:getSignedCookie` 会拒绝任何长度不正好是 44 且不以 `=` 结尾的签名。
- 整个 `${token}.${signature}` 在写入时还会被 `encodeURIComponent`（见 `signCookieValue`）。Cookie 解析器在读取时会解码回来，所以直接发原始形式也行。

DB 的 `session.token` 列存的是**原始** token（我们这里是 32 字符）。所以你不能直接把 `session.token` 塞进 `Cookie:` 头去做机制级 SSO 测试 —— 必须先用同一个 secret 签名。

未来任何 SSO / curl / 测试工作的要点：要为共享 DB 的消费者铸造一个合法的 session cookie，需复刻 `signCookieValue`：

```ts
import { createHmac } from "node:crypto";
const sig = createHmac("sha256", secret).update(token).digest("base64"); // 44 chars, padded
const cookieValue = encodeURIComponent(`${token}.${sig}`);
```

注意这和 `better-auth/dist/cookies/index.mjs`（约 105 行）里的 **cookie-cache** 签名不是一回事 —— 那个用的是对 JSON payload 做 `createHMAC("SHA-256", "base64urlnopad")`，对应可选的 `session_data` cookie，而不是权威的 `session_token` cookie。同一个库里有两个不同的签名器；别搞混。

### 2. 每个消费者都必须把 `useSecureCookies` 钉死在 `NODE_ENV === "production"`

这是 T12 的经验，现在为 together 再确认一次。better-auth 默认根据 `BETTER_AUTH_URL` 的协议推导 `useSecureCookies`。宿主（learn-everything）在 dev 下跑 http（`BETTER_AUTH_URL=http://localhost:3000` → 推导为 **false** → 普通 cookie 名 `better-auth.session_token`）。如果某个消费者在 dev 下跑 https（比如开了 experimental-https），就会推导为 **true** → `__Secure-better-auth.session_token`，于是读不到宿主的普通命名 cookie。在每个消费者上把 `useSecureCookies: NODE_ENV === "production"` 钉死，强制 dev 下用普通名字，与宿主对齐。Lang 和 together 都钉了这个；宿主让 better-auth 自行推导（它是名字的真源）。

### 3. 轻量消费者不需要 `/api/auth/[...all]` HTTP 路由处理器

learn-languages（参考消费者）没有 better-auth 路由处理器，together 也没有。`auth.api.getSession({ headers: await headers() })` 直接从请求头里读 cookie 并对 DB 校验 —— 它从不经 HTTP auth 处理器中转。唯一的 auth HTTP 入口在宿主（lernu.cc）上。消费者是纯 session 读取者；logout 是跳转到宿主的 `/logout`（只有宿主能清掉它自己设的 `.lernu.cc` cookie）。

### 4. 这里的 `getCurrentUserId` 没有单用户 dev 兜底

和 learn-languages 不同（`NEXT_PUBLIC_AUTH_MODE === "single"` → 返回硬编码的 dev userId），together 永远走 `auth.api.getSession`。本项目没有单用户 dev 模式。路由守卫用 `getCurrentUserId() === null → redirect(loginRedirectUrl(path))`；server action 用 `requireUserId()` → null 时返回 `UNAUTHORIZED_RESULT`。

### 5. dev SSO 的浏览器流程 vs 机制级测试

跨 `localhost:3000`/`3002` 的完整浏览器 SSO 开箱即用是跑不起来的（cookie 不跨端口，`.lernu.cc` 跨子域 domain 对 localhost 也不对）。可靠的 dev 验证是**机制级**：用共享 secret 签名原始 DB token（经验 #1），把它当 cookie 发给 together dev server，确认 Navbar 渲染出登录态（用户名 span + `/logout` 按钮）。这样就把 SSO 的三个要求 —— 同 secret、同 DB、对齐 cookie 名 —— 隔离开来验证，不需要跑宿主或真实浏览器。已验证：带签名 cookie 的请求 → `<span>goddonebianu</span>`

- logout 按钮；无 cookie 的请求 → `/login?redirect=…together…` 按钮。

### 6. `loginRedirectUrl` 需要宿主 origin 可被 dev 覆盖

`src/lib/auth-redirect.ts` 把 `NEXT_PUBLIC_LERNU_ORIGIN` 默认为 `https://lernu.cc`（生产正确），但 together 的 `.env` 把它设为 `http://localhost:3000`，这样 dev 登录跳转会落在本地 learn-everything 宿主上。redirect 目标（`APP_ORIGIN`）复用 `NEXT_PUBLIC_BASE_URL`，使回跳 URL 是一个绝对的 `*.lernu.cc` URL，被宿主的 safe-redirect 接受（`getSafeSubdomainRedirectPath` 只允许兄弟子域）。

---

## T19 — room 模块三层（CRUD + 生命周期）

### 1. 第一个业务模块拉起了四块 lang 有而 together 没有的共享基础设施

`src/lib/action-result.ts` 在 T18 里以最小形态交付，注释里写着 "Wave 5 room/sync actions 会用 `withActionErrorHandling` / `forbiddenResult` 扩展它"。T19 就是那个 Wave 5 任务，所以必须把它们加上。但这个 HOF 需要 `ExpectedError` + `errorMessage`（`src/lib/errors.ts`）和 Winston `createLogger`（`src/lib/logger/`）—— together 里两者都没有，而 deck blueprint 的 service/repository 到处调 `createLogger`。所以这里任何 `action→service→repository` 模块真正的依赖前置链是：`errors.ts` → `logger/` → `action-result.ts` HOF → `utils/validate.ts`（`generateValidator`，也缺）→ 然后才是模块本身。这四块都从 lang 逐字镜像，使两个仓库的纪律和调用点读起来完全一致。后续 Wave 5-6 模块（sync T21、check-in T23）免费继承它们。

### 2. 测试下的纯函数必须对 env/db/auth 零传递依赖

`src/lib/env.ts` 在模块加载时跑 `envSchema.parse(...)`，`DATABASE_URL` / `BETTER_AUTH_SECRET` 没设就抛错。任何传递导入它的文件（经 `@/lib/db` → prisma → adapter，或 `@/lib/auth`）在 CI 里这些变量缺失时会让 vitest 崩溃。所以被单测的纯函数（`validateSchedule`、`hashPassword`、`verifyPassword`、`canCallerLeaveRoom`）放在 `room-service-dto.ts` 里，它只 import `bcryptjs` 和 `@/config/app`（后者本身是纯常量文件，无任何 import）。测试 import `./room-service-dto`，保持与 DB/env 无关。这是本仓库未来所有纯函数测试的规则。

### 3. vitest 这里需要一个 config（lang 不需要）

lang 有 `.test.ts` 文件但没有 `vitest.config.ts` —— 它的测试只用相对路径 import，vitest 默认就能解析。together 的 room 纯函数 import `@/config/app`，而 vitest 自己不读 `tsconfig` 的 paths，所以需要一个带手动 `resolve.alias` 把 `@` → `src` 的 `vitest.config.ts`。零依赖实现（不用 `vite-tsconfig-paths`）：alias 指向 `path.resolve(process.cwd(), "src")`。T21-T23 的时间 mock 测试会复用它。

### 4. "活跃房间" 是一个 Prisma 过滤关联计数查询

大厅活跃 = `dissolvedAt` 为 null 且至少 1 个在线成员（在线 = `leftAt` 为 null 且 `lastSeenAt >= now - PRESENCE_TIMEOUT_MS`）。在 Prisma 7 里这是一个 `findMany`：

```ts
where: { dissolvedAt: null, memberships: { some: { leftAt: null, lastSeenAt: { gte: cutoff } } } },
include: { _count: { select: { memberships: { where: { leftAt: null, lastSeenAt: { gte: cutoff } } } } } },
```

`some` 过滤出至少有 1 个在线成员的房间；过滤后的 `_count` 返回精确的在线人数。在 `where` 和 `_count` 里复用同一个 `onlineMembershipWhere(cutoff)` 片段，让两者保持同步。

### 5. 不可变性（name/description/passwordHash）靠"缺失"而非守卫来强制

spec 说这些字段创建后不可变。没有 `repoUpdateRoom` 函数，也没有 `updateRoom` action —— 对这些列唯一的写发生在 `repoCreateRoomWithOwnerMembership` 内部。所以不可变性不会被一次误写的 update 调用绕过；增加编辑路径是一个明确的未来决策（schedule 字段确实在 T22 后续可编辑，经它自己专属的 repo 函数）。`passwordHash` 在创建时用 bcrypt（`ROOM_PASSWORD_ROUNDS = 10`）hash 一次，之后只读。

### 6. 在没有唯一约束的关联上做幂等 join

`RoomMemberships` 没有 `@@unique([roomId, userId])`（一个用户可以有多条历史 left 行）。所以 `repoEnsureOpenMembership` 不能盲目创建：它先查是否已有 OPEN 成员（→ no-op），再查最新的一条 LEFT 行（→ 重开：清 `leftAt`/`leftReason`，刷新 `joinedAt`/`lastSeenAt`），只有都没有才创建新行。没有这个顺序，重新 join 会铸造第二条 open 成员，导致 presence 重复计数。

### 7. 房主退出规则是纯守卫，不埋在编排里

`canCallerLeaveRoom(room, callerId)` 是 `room-service-dto` 里的纯函数，当 `room.ownerId === callerId` 时返回 `{ allowed: false; reason }`。它被直接单测，`serviceLeaveRoom` 调用它然后抛 `ExpectedError(reason)`，这样 `withActionErrorHandling` 会把消息透出来。业务规则（"房主必须先移交或解散"）是可测的单元；service 只把它接到 DB。transfer/dissolve 上仅房主可操作的守卫同理（直接对 `room.ownerId` 内联检查）。

---

## T20 — 大厅页 + i18n

### 1. 把 `/` 移进路由组 `(app)` 会让 `.next/types` 在重建前中毒

大厅是 app 首页，所以它住在 `app/(app)/page.tsx`（路由组，解析到 `/`）。占位用的 `app/page.tsx` 必须先删 —— 两个 page 都解析到 `/` 是构建期路由冲突。删除后，过期的 `.next/{dev,}/types/validator.ts` 仍然引用 `../../../app/page.js`（已不存在），`tsc --noEmit` 会报 TS2307 "Cannot find module '../../../app/page.js'"。修复：`rm -rf .next` 然后重建 —— validator 类型会针对新的 `(app)/page.tsx` 路径重新生成。这个报错是过期缓存产物，不是源码里真正的类型错误；未来任何页面搬迁都应预期会撞上。

### 2. 删除占位的 `home` namespace 需要从全部 8 个 locale 里删掉

`lint:i18n --check` 的 baseline 是空的（`scripts/lint/i18n-unused-baseline.json` 是 `{ "unused": [] }`）。旧的 `home.{title,subtitle,status}` key 只被删掉的占位页用。一旦大厅在新 `lobby` namespace 下接管 `/`，`home` 的 key 就成了新的未使用 key → `--check` 失败（"NEW unused key(s) not in baseline"）。所以 namespace 替换在全部 8 个 `messages/*.json` 里是全有或全无：同一次改动里删掉 `home`、加上 `lobby`。baseline 保持空 —— 不把任何 key 塞到它下面。

### 3. `react-hooks/set-state-in-effect` —— 靠卸载而非 effect 来重置 dialog 输入

第一个 JoinPasswordDialog 版本在 `useEffect(() => setPassword(""), [room])` 里重置密码输入（切换到另一个被门控的房间时清空）。ESLint 标记了它（`react-hooks/set-state-in-effect`）：在 effect 里同步调 setState 会引发级联渲染。地道的修法是 React 文档里 "adjust state when a prop changes" 的替代方案 —— 让卸载去做重置。Radix `Dialog` 关闭时会卸载它的 `DialogContent`（及子组件），所以把 `<form>` 及其 `password` state 移进一个只在 `DialogContent` 内部渲染的子组件，意味着每次关闭→重开 state 会自动重置，不需要 effect。在那个子组件上加 `key={room.id}` 还能在打开状态下切换被门控房间时重新挂载它。同样的模式适用于任何需要在打开之间清空输入的受控 dialog。

### 4. 已登录大厅的 smoke 仅限 DEV 模式 —— `next start` 拒绝 curl 的 cookie

针对大厅再确认一次 T18 #1/#5：已登录渲染只能通过 `next dev` 做 smoke（NODE_ENV=development → `useSecureCookies: false` → cookie 名 `better-auth.session_token`）。在 `next start` 下（production → `useSecureCookies: true` → `__Secure-better-auth.session_token`），用签名 cookie（原始或 url 编码都行，任一 cookie 名）经 http 发的 curl 请求不会通过认证 —— `getCurrentUserId` 返回 null，大厅 307 跳转到 login；Navbar 永远不显示用户名。所以生产 server 只对未登录 smoke（守卫跳转）有用。要测已登录 smoke（大厅渲染、用户名显示、0 房间的空态），跑 `next dev` 并发 `Cookie: better-auth.session_token=<urlenc(token.sig)>`。

### 5. 在 grep smoke-test body 时当心 redirect 响应的 RSC flight payload

当 `redirect()` 在大厅 Server Component 里抛出时，307 响应体并不是空的 —— Next 会流式传输 RSC flight payload，里面包含序列化的组件树和 i18n 字符串（"Study Rooms"、"No active rooms yet"、"Create room" 等）。在 body 里 grep 这些大厅字符串即使在未登录跳转的情况下也会返回 TRUE，产生假的"它渲染了"信号。可靠的 auth 信号是 Navbar 用户名的出现（如 `goddonebianu`）或 HTTP 状态码（200 vs 307），而不是 body 里大厅字符串的存在。

### 6. 德语排印可能悄悄搞挂 JSON.parse

`de-DE.json` 的 `joinDialog.description` 用了德语的下/上引号 `„{name}"`。预期的右引号是 U+201C（LEFT DOUBLE QUOTATION MARK），但如果右字符落成了 ASCII 的 U+0022（`"`），JSON.parse 会在 `{name}` 之后立即终止字符串并失败（"Expected ',' or '}' after property value"）。左边的 `„`（U+201E）没问题，因为它不是 JSON 分隔符；只有右引号会冲突。更安全的做法是用 node 一行命令写出精确码点（`\u201C`），而不是手敲可能被工具归一化成 ASCII 的曲引号。其他 locale 用书名号（`« »`）或 CJK 括号（`「 」`）规避了这一点，它们从不和 JSON 字符串分隔符冲突。

### 7. i18n 死键分析器不会追踪作为 prop 传入的 translator

`scripts/lint/i18n/i18n/ast-analyzer.ts` 通过把字面量 `X("key")` 调用匹配到同一个函数/组件内命名为 `X` 的最近的 `useTranslations("ns")` / `getTranslations("ns")` 绑定来关联 key。它不做跨组件的数据流分析。所以如果父组件绑定 `const t = useTranslations("lobby")` 并把它作为 `labels` 传给子组件，子组件的 `labels("joinDialog.title")` 调用不会被关联到 `lobby.joinDialog.title` —— 全部 8 个 `joinDialog.*` key 读起来都是未使用，`lint:i18n --check` 失败（"NEW unused key(s)"）。这在 `pnpm build`/`tsc`/`eslint` 期间是静默的（它们不跑 i18n 分析器），所以回归只在 `lint:i18n` 门禁暴露 —— 移动 `t(...)` 调用或重命名 translator 绑定的任何重构后都要重跑它。修法是在每个需要它的组件内部直接调 `useTranslations("lobby")`（这个 hook 很便宜且幂等），而不是把 translator 穿过 props 传。同样规则：永远不要把 `useTranslations` 绑定重命名成分析器期望的那个字面量 `t` 以外的名字，也永远不要动态构建 key（`t(varName)`）—— 那些会变成"未解析的动态 key 点位"同样会失败。

---

## T21 — 统一 sync action + 懒清理 sweep + Cron

### 1. JS Date 本地午夜运算 vs UTC 午夜 —— slot 推导必须用本地午夜

`Room.schedule` 以**本地**分钟偏移存 `[{ startMin, endMin }]`（540 = "宿主时区的 09:00"）。第一版 `enumerateSlots` 用 UTC 午夜（`Math.floor(fromMs / MS_PER_DAY) * MS_PER_DAY`）来迭代天。在非 UTC 的测试 runner 上（CI 是 UTC，dev 机器常常不是），本地的 09:00–11:00 schedule 套到 UTC 午夜上会落在比如本地 17:00–19:00 —— 每个枚举出的 slot 都在请求的 `[fromMs, toMs]` 窗口外，于是 auto-0 对 UTC 以外的用户静默地永不触发。修复：经 `new Date(ms); setHours(0,0,0,0); .getTime()`（本地午夜）推导天边界，用 `setDate(d +1)` 推进，而不是 `+= MS_PER_DAY`（后者在 DST 的 23/25 小时天上会坏）。纯函数测试在非 UTC 宿主上一跑就抓到了 —— vitest 跑在宿主时区里，所以时区不匹配的 enumerateSlots 返回 `[]`，断言大声失败。经验：任何把本地分钟偏移转成具体 Date 的函数都必须显式用本地午夜运算；永远不要 `Math.floor(ms / MS_PER_DAY)`。

### 2. `shouldDissolve` 的 EMPTY 分支在结构上不可达 —— 保留作防御

检查顺序是 `ALREADY_DISSOLVED → OWNER_NULL → OWNER_TIMEOUT → EMPTY → ACTIVE`。EMPTY（"零在线成员"）在生产中永远不会触发：OWNER_TIMEOUT 检查要求房主有一条新鲜的 OPEN 成员才能通过；那条成员也被计入 `onlineCount`，所以只要 EMPTY 会被检查，就有 `onlineCount ≥ 1`。第一版测试草稿试图构造一个 EMPTY 场景，结果"通过"是因为实际跑的是 OWNER_TIMEOUT —— 测试名字撒了谎，名不副实。保留的测试显式记录了 EMPTY 的不可达性：一个全过期的房间触发 OWNER_TIMEOUT（不是 EMPTY），而房主新鲜 + 其他人过期的房间保持 ACTIVE。EMPTY 作为防御性代码保留，以防检查顺序将来改变；测试现在钉住了实际行为而非表面意图。

### 3. `withActionErrorHandling<T>` 把 `{success:false,message}` `as T` —— 必填字段在运行时会缺失

这个 HOF 的 catch 块返回 `{ success: false, message: e.message } as T` 来绕过类型系统。对于 `T` 在 `success`/`message` 之外还有必填字段的 action（如 `syncRoom` 的 `roomDissolved: boolean`），运行时对象缺这些字段 —— 因为有 cast，TypeScript 很满意，但客户端收到的是比如 `{ success:false, message:"Failed to sync room" }` 而没有 `roomDissolved`。安全的约定：让任何这种必填字段的运行时默认是 falsy（`boolean → undefined`，被 `if (result.roomDissolved)` 当 false 处理）。对未授权路径，显式展开常量并补上字段：`return { ...UNAUTHORIZED_RESULT, roomDissolved: false }`。这是共享 action-result HOF 里一个潜伏的锋利边缘 —— 每个带非可选非 success/message 字段的 action 都继承它。

### 4. Auto-0 枚举：把 `fromMs` 往前扩一个 slot 宽度以捕获"中途加入 slot"的重叠

自然的调用是 `enumerateSlots(schedule, joinedAt, cutoff)`，再过滤 `isUserPresentDuringSlot`。但 `enumerateSlots` 过滤 `s >= fromMs`，所以一个 `start` 早于 `joinedAt` 的 slot 被排除 —— 即使用户中途加入且确实在场（重叠 `joinedAt..slotEnd`）。对于 9:55 加入的用户，09:30–10:00 slot 与 9:55–10:00 重叠但起于 9:30，所以被静默跳过、永不 auto-0。修复：传 `fromMs = joinedAt - SLOT_MS`（往前一个 slot 宽度）使部分重叠的 slot 被枚举到；`isUserPresentDuringSlot` 随后正确地把无重叠的情况过滤掉（比如正好在 `joinedAt` 结束的 slot）。`sync-service-dto.dissolve.test.ts` 里的纯函数组合测试（"skips slots before the user joined"）钉住了这个行为。

### 5. Cron auto-0 必须把 `joinedAt` 盖在最近截止线上，否则一次 tick 会回填好几个月

`repoAutoZeroExpiredSlots` 枚举 `[joinedAt, now − CHECKIN_WINDOW_MS]` 里的每个 30 分钟 slot。对一个几个月前加入、从未打卡的用户，那是几千个 slot —— 每个 cron tick 里每个 slot 一次 `prisma.checkIn.create`。Cron 用 `effectiveJoinedAt = max(membership.joinedAt, now − AUTOZERO_LOOKBACK_MS)`（24h，最坏 48 个 slot）封顶。这个取舍 —— 离线超过 24h 的用户丢失旧 slot 的 auto-0 覆盖 —— 是可接受的：那些 slot 代表他们可证明没在学的时间，而封顶让每个 cron tick 保持有界。`AUTOZERO_LOOKBACK_MS` 常量放在 `config/app.ts` 里和其他实时调参并列，使这个取舍可见。

### 6. 经条件 `updateMany where dissolvedAt: null` 实现竞态安全的房间解散

两个并发 sync（或一个 sync + 一个 cron tick）可能都决定房间该解散。朴素的 `room.update({ dissolvedAt: now })` 会双写（对列本身无害，但配套的 `roomMembership.updateMany where leftAt: null` 会跑两次 —— 第二次找到 0 行，所以也无害）。更干净的模式：在 `$transaction([...])` 里用 `room.updateMany({ where: { id, dissolvedAt: null }, data: { dissolvedAt: now } })` 配合成员关闭。条件 `dissolvedAt: null` 使败者的 update 影响 0 行；配合成员的 `leftAt: null` 过滤，两次并发解散变成一次有效解散 + 一次 no-op。不需要显式行锁。

### 7. Prisma 7 的 `cuid()` id 不可按时间排序 —— 消息分页必须用 `createdAt`

spec 的字面文本 "messages:[id>lastMessageId]" 暗示对 `id` 做字符串比较过滤。但 Prisma 7 的 `cuid()` 生成 cuid2（随机 base-N 字符串）—— 不是带时间前缀的 cuid1 —— 所以 `id > '...'` 返回的是任意子集，而不是"此条之后的消息"。`repoGetMessagesAfter` 查游标消息的 `createdAt` 并按 `createdAt: { gt: cursor.createdAt }` 过滤（`@@index([roomId, createdAt])` 使这很高效）。客户端仍传 `lastMessageId`（它知道的是 id 不是时间戳）；这次查询是每次 sync 多一次 `findUnique`。字面理解 "id>lastMessageId" 是 spec 的简化 —— 经 createdAt 实现，不是 id。

### 8. Vercel Cron 路由需要 `export const dynamic = "force-dynamic"` + `maxDuration`

一个不读 cookie/header/searchParam 的 Next 16 路由处理器可以被静态分析；cron sweep 路由在请求时读 `process.env.CRON_SECRET` 和 `req.headers`，但 Next 的静态分析阶段不会把那些当成和别的同等的动态信号。标记路由 `export const dynamic = "force-dynamic"` 是显式的，也防未来 Next 改静态检测规则。`export const maxDuration = 300`（5 分钟）给 sweep 留余量 —— `vercel.json` 每分钟调度一次，所以一个慢 tick 不会在默认 10 秒限制下被杀，而下一个 tick 排队等。Vercel Cron 自动发 `Authorization: Bearer $CRON_SECRET`；环境变量未设时路由拒绝运行（503），这样配置错误的生产部署会大声失败而不是静默跳过 sweep。

## T22 — 房间页三 tab + sync 循环 + Zustand

### 1. 组件作用域的 Zustand store 绝不能用模块级单例

一个房间页为每个 `/rooms/[id]` 挂载一个 store 实例。模块级 `create(...)` store 在导航间持久 —— 从房间 A 去房间 B 会复用同一个 store，于是房间 A 的 presence/message 会渗进房间 B 直到下一次 sync。修法是 vanilla `createStore` + React Context 模式：`createStore`（来自 `zustand`/`zustand/vanilla`）建 store，`RoomStoreProvider` 经 `useState(createRoomStore)` 创建一个并通过 context 传下去，`useRoomStore(selector)` / `useRoomStoreApiPublic()` 读它。sync 循环在其 `setInterval` 回调里经 vanilla API 的 `getState()` 读 `lastMessageId` —— 这是在 interval 里读当前 state 而无闭包过期的唯一方式。

### 2. 用 `useState(createRoomStore)`，而不是 `useRef`，作为 provider 的 store

教科书 Zustand provider 模式在 render 期间读 `storeRef.current` 来种子懒 ref。`react-hooks/refs` 会把它标成 "Cannot access refs during render"（本仓库 eslint 配置里是个 warning）。`useState(() => store)` 配懒初始化器只创建 store 一次并在重渲染间保持稳定（React 保证 state 持久），且 render 期间无 ref 读。意图相同，lint 干净。传工厂本身（`useState(createRoomStore)`，无括号），这样 React 只在首次渲染时懒调用它。

### 3. sync 循环的 `setInterval` 回调必须经 `getState()` 读 state，而不是捕获的 props

interval 在 `useEffect` 里创建一次。它闭包捕获的任何 state（`lastMessageId`）在创建时就冻结了 —— 游标永远不会前进，每个 tick 都会永远重新拉同一个窗口。在每次 tick 里读 `store.getState().lastMessageId` 永远返回当前游标。同理 `applySync`/`setRoomDissolved` 也经 `getState()` 调，使循环始终经活 store 分发，而不是过期引用。

### 4. tab 隐藏时暂停 sync 循环，而不仅是卸载时

后台 tab 仍每 3s 触发 `setInterval` —— 纯浪费（用户没在看，而 QPS 随打开的 tab 数增长）。`visibilitychange` → 若 `document.hidden`，`clearInterval`；回到前台时立即 `tick()` + 新 interval 重启。这是 1 房间 × 1 tab = 0.33 QPS 和 N 个后台 tab 各烧 0.33 QPS 的区别。

### 5. 大厅链接打开房间时不加入 —— 房间页必须自己确保成员关系

`RoomCard` 为开放房间渲染 `<Link href="/rooms/[id]}">`（可爬、可中键点），没有 `joinRoom` 调用。但 `syncRoom` 对非成员抛 "You are not a member"，所以房间页（Server Component）必须在渲染前确保成员关系：它调 `getRoomView`（返回 `isMember`），若 `!isMember` 对开放房间调 `joinRoom({roomId})`（幂等 —— 已是成员时 `repoEnsureOpenMembership` 是 no-op），或对密码房间跳转 `/`（它们必须经密码门进来）。直接从 Server Component 调 `"use server"` action 是一次直接函数调用，不是 client→server RPC —— 与大厅用于 `getActiveRooms` 的路径相同。

### 6. 不存在 `updateSchedule` action —— Settings tab 只读展示 schedule

T19（房间生命周期）从没加 `updateSchedule` server action，而 T22 的"不改 sync/room 模块"规则禁止加。任务自带的兜底（"否则展示 schedule"）适用：为所有人把 `room.schedule`（`[{startMin,endMin}]`，分钟偏移）渲染成只读时间窗 badge。页面经 `sync-service-dto` 的纯函数 `parseSchedule` 解析原始 JSON（可安全 import —— 它只碰 `@/config/app` 常量，无 db/auth）。复用那个解析器而非重写一个，保持单一 schedule 形状真源。

### 7. Stats 需要一个新的只读模块 —— CheckIn 没有现成读路径

T19/T21 写了 CheckIn（sync auto-0）但没暴露读查询，而 T22 不能改那些模块。新建了 `src/modules/room-view/`（dto/repository/service/action）镜像 room/sync 的三层纪律：`getRoomView`（房间元信息 + isMember + isOwner）和 `getRoomStats`（近期 CheckIn + 计数）。两者都是 `@public`（函数内无 auth）—— 房间路由在调用前已强制登录 + 成员，与 `getActiveRooms` 同模式。这让页面始终调 action，绝不直接调 repo，且 T19/T21 保持不动。

### 8. 乐观聊天回显推进游标，使服务端那份不再被重投

`sendMessage` 成功时，本地追加消息（发送者字段从实时 `presence` 列表取 —— 发送者在线，所以在里面）并把 `lastMessageId` 设为新消息 id。下一次 sync 把这个 id 当游标发；`repoGetMessagesAfter` 把它解析成一个 `createdAt` 并只返回之后的 message —— 于是刚发的消息永不被重投，避免重复。无乐观回显 → 自己的消息要等最多 3s 才出现（任务的"≤3s 到达感"下限）；有回显 → 即时。

### 9. Server action 返回值在客户端保留 `Date` 实例

Next.js 经 RSC flight 协议序列化 server action 的参数和返回值，它用 header tag 编码 `Date` 并在客户端重建为真正的 `Date`。所以 `message.createdAt`、`checkInDue.slotStart`、`serverTime` 到达时都是 `Date` 对象 —— `Intl.DateTimeFormat(locale).format(d)` 直接能用，不需要 `new Date(string)` 重新解析。Server-Component → Client-Component 的 props 同理。把这些 Date 存进 Zustand 没问题。

### 10. i18n lint 把新的未使用 key 当回归 —— 只定义你渲染的

`lint:i18n --check` 对任何出现在 `messages/*.json` 但没被字面量 `t("...")` 调用引用的 key 失败（baseline 豁免既存的未使用 key，但新的会失败）。我一开始"求全"地加了 `room.stats.title` 和 `room.settings.owner` —— 都没用 → 1 个回归，构建门禁失败。要恰好定义每个组件调用的 key，不要投机性地多加。这个检查还要求全部 8 个 locale 以非空值定义完整 key 集（不要 `""`/空白占位），且只解析字面量 `t("key")` 调用 —— 动态 `t(variable)` 和根命名空间 `useTranslations()` 都是硬失败。

---

## T23 — 打卡对话框 + 提交 + 服务端兜底

### 1. 打卡模块是新建的（不是 sync 扩展），但 import 了 sync 的纯 helper

MUST NOT（"不改 sync/room 模块核心，T19/T21 产出"）意味着 submitCheckIn 不能住在 `src/modules/sync/` 里。新建了 `src/modules/checkin/`，遵循同样的三层纪律（checkin-action / checkin-service / checkin-repository / checkin-service-dto + checkin-action-dto）。service 层从 sync-service-dto import 纯 helper（`parseSchedule`、`enumerateSlots`、`isUserPresentDuringSlot`）而不改 sync 模块 —— 与 T22 的 room-view import `parseSchedule` 同模式。从兄弟模块 import 不是"改"它；约束是不要编辑 T19/T21 文件。checkin 的 dto 层保持完全独立（零 import —— 无 config/db/auth），使其纯校验 helper（isValidRating、isNoteRequired、isWithinCheckInWindow、canSubmitCheckIn）可隔离单测，镜像 T19 #2 的纪律。

### 2. P2002 catch 是幂等原语 —— 不是 upsert

submitCheckIn 在 slotEnd/now 边界与两个 auto-0 写者竞态：sync 内部的 auto-0（T21 step④，slotEnd 一过 now−CHECKIN_WINDOW_MS 就在调用者下次 sync 时触发）和 Cron auto-0（每分钟为离线用户触发）。@@unique[roomId, userId, slotStart] 约束使任何这种竞态的败方命中 Prisma P2002。`repoCreateCheckIn` 捕获 P2002 并返回 `{ created: false }`（幂等 no-op），而不是用 upsert。刻意拒绝了 upsert：upsert 得决定冲突时哪些字段胜出，而"先写者胜"（用户的显式自评压过竞态的 auto-0）才是正确语义 —— create-or-skip 精确保留了这一点。同样的 isUniqueViolation 模式已经在 sync-repository 的 repoAutoZeroExpiredSlots 里存在；checkin-repository 重新声明了自己的副本以保持模块解耦。

### 3. 3 分钟倒计时是派生的，不是 effect 驱动

对话框的"到期关闭"不是一个在 0 时触发 setDismissed 的 `useEffect`。`remainingMs` 从一个固定的截止线（`slotEnd + CHECKIN_WINDOW_MS`）和外推的服务端当前时间派生，所以它单调递减到 0。`open` 布尔是 `checkInDue !== null && dismissedKey !== currentKey && remainingMs > 0` —— 当 remainingMs 到 0 时 `open` 翻转为 false，Radix 关闭对话框。无 setState-in-effect，无级联渲染。真正的 auto-0 写发生在服务端（T21 sync 为在线用户，Cron 为离线）；客户端倒计时纯粹是 UX 引导。service 在提交时用服务端 `now` 重新校验窗口（`isWithinCheckInWindow`），所以一个本地"来得及"的偏斜客户端时钟会在服务端得到窗口已关的错误，而不是一次错误写入（Metis#6 —— 永远不信客户端）。

### 4. react-hooks/set-state-in-effect + react-hooks/refs 都会标记自然的倒计时实现

显而易见的倒计时（dismissedKey 用 ref + "新 slot 时重置表单"和"在 serverTime 上重新锚定"的 effect）会触发两条 React Compiler lint 规则：render 期间读 `ref.current`（react-hooks/refs —— `open` 读 `dismissedKey.current`）和在 effect body 里直接调 `setState`（react-hooks/set-state-in-effect —— 表单重置和锚定 effect）。修法：(a) `dismissedKey` 用 `useState` 而不是 `useRef`，因为它驱动 `open` prop（render 相关的 state 必须是 state）；(b) 表单重置和 serverTime 锚定都用 React 的 "adjust state during render" 模式（`if (external !== tracked) { setTracked(external); setDerived(...) }`）—— https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes。这是规范的修法，产生零 lint 警告。1s 本地 ticker 保留它的 `useEffect`，因为 `setInterval` 的回调调 setState（不是 effect body）—— 规则允许的标准"订阅时钟"形态。
