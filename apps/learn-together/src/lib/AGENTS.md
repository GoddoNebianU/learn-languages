# src/lib — 底层机制与锋利边缘

Scope: `src/lib/**`（action-result / env / db / auth-redirect / auth 实例）。本文件优先于 app `AGENTS.md`（L1）；L1 只保留约束与指针。

## 机制

### `withActionErrorHandling<T>` 的 catch 是 `{success:false, message} as T`

现象：带非 `success`/`message` 必填字段的 action（如 `syncRoom` 的 `roomDissolved`），失败时客户端收到的对象**缺这些字段**——TypeScript 满意（有 cast），运行时没有。
处方：必填字段设计成 falsy-safe（缺失按 false 处理）；未授权路径显式补齐：`return { ...UNAUTHORIZED_RESULT, roomDissolved: false }`。每个新 action 继承这个锋利边缘。

### `env.ts` 模块加载即 `envSchema.parse`

任何传递导入它的文件（经 `@/lib/db` → prisma，或 `@/lib/auth`）在 `DATABASE_URL` / `BETTER_AUTH_SECRET` 缺失时让 vitest 直接崩溃。所以可单测的纯函数不进 lib（放 `{name}-service-dto.ts`，见 `src/modules/AGENTS.md` 测试纪律）。

### 双 Prisma client 与身份读取

`prisma`（业务库 lernu_together）+ `identityPrisma`（身份库 lernu，只读镜像）。业务表 `userId`/`ownerId` 是普通字符串列（跨库无 FK）；展示用户信息必须走 `@/lib/db/user-identity` 的 `loadUserIdentityMap` 批量取——禁止 N+1 逐条查身份库。

### session cookie 是签名值——机制级 SSO smoke 无需宿主/浏览器

机制：cookie 值 = `encodeURIComponent(rawToken + "." + base64(HMAC-SHA256(secret, rawToken)))`——**标准 base64 带 padding**（44 字符），不是 base64url-nopad；DB `session.token` 列存原始 token，直接塞 cookie 无效。与 cookie-cache 的 `base64urlnopad` 签名器是两个不同的东西，别混。
smoke 处方：按上式签名一个 DB 里的 token，`Cookie: better-auth.session_token=<signed>` 发给 dev server，断言 Navbar 用户名或 200/307 状态码。仅 `next dev` 可行（production 的 `__Secure-` 名 + http 不通过认证）。
假阳性陷阱：307 跳转的 body 含 RSC flight payload（序列化组件树 + i18n 文案）——grep 页面字符串会误报「已渲染」；可靠信号只有用户名 span 或状态码。
