# @lernu/auth-tooling

lernu.cc 的 auth 基础设施包：SSO origins 单一来源 + 消费者 auth 工厂 + schema 漂移守卫。**只有本包与 learn-everything 宿主直接 import better-auth**；消费者（learn-languages / learn-together）一律经 `createConsumerAuth()` 工厂接线，**结构上不可能漂移**。

完整 SSO 架构与角色定义见根 [`AGENTS.md`](../../AGENTS.md#SSO-架构)。

## 导出（subpath，禁 barrel）

| 入口                                       | 内容                                                                                         |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `@lernu/auth-tooling/sso-origins`          | `SSO_ORIGINS`（prod 3 origin）+ `SSO_DEV_ORIGINS`（dev 3 origin）+ `resolveTrustedOrigins()` |
| `@lernu/auth-tooling/create-consumer-auth` | `CreateConsumerAuthOptions` + `createConsumerAuth()` 工厂                                    |
| `@lernu/auth-tooling/check-drift`          | `runDriftCheck({ mode, databaseUrl?, schemaFile? })` 漂移守卫                                |
| `@lernu/auth-tooling/check-auth`           | `runAuthCheck({ appName, patterns, fixHints? })`——lint:auth 共享引擎（3 app 薄包装）         |

## 配置契约

- **本包禁止读取除 `NODE_ENV` 外的 `process.env`**（`resolveTrustedOrigins` 用它守卫 dev origins；`runDriftCheck` 读 `DATABASE_URL` 直连 DB）。业务 secret 由消费端经 opts 传入，本包不落盘。
- **`createConsumerAuth(opts)` 焊死共享 SSO 配置**：`useSecureCookies: nodeEnv === "production"`、`crossSubDomainCookies { domain: "lernu.cc" }`、`trustedOrigins`（调 `resolveTrustedOrigins`）、`session.cookieCache { maxAge: 60 }`、`plugins: [nextCookies(), username()]`。消费者只传 `prisma` + `secret` + `baseURL` + `nodeEnv`——cookie 域名、secure 前缀、trusted origins **不在消费者代码里**。
- `username()` plugin 必须保留（工厂已含）：消费者不触发其 `databaseHooks`（user 创建只在宿主），但 plugin 保证消费者 `auth.api.getSession()` 返回的 user 形状与宿主一致。
- **无跨包 PrismaClient 类型耦合**：`prisma` 参数类型用 `Parameters<typeof prismaAdapter>[0]` 结构化声明，各 app 的 generated client 结构不同但 adapter 兼容。
- 禁止 `next/*` 运行时 import（peer-dep 仅类型层面），禁止任何业务类型。

## 消费者职责（learn-languages / learn-together 共六条，单一真源）

两个消费者 app 的 `AGENTS.md` 不再逐条复述以下内容，只指向本节：

1. **登录入口在 `lernu.cc`，不在消费者**：消费者无 login/signup/logout 页。「请登录」跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`——redirect 必须是绝对 URL（相对 pathname 会丢子域）。
2. **`useSecureCookies` 钉死** `NODE_ENV === "production"`：不让 better-auth 从 `BETTER_AUTH_URL` 协议推导，否则 dev http / prod https 不对称会让 cookie 名 `__Secure-` 前缀错位，消费者读不到宿主 cookie。（工厂已焊死，消费者无需也不得改。）
3. **`username()` plugin 必须保留**：session user 形状与宿主一致。（工厂已焊死。）
4. **signOut 只在宿主**（RFC 6265）：子域无法清父域 `.lernu.cc` cookie。消费者登出直接跳宿主 `/logout`（Navbar `hostLogoutUrl()`）——宿主服务端 `auth.api.signOut` 一步完成「作废共享 DB 的 session 行 + 清父域 cookie」。消费者自身不写登出 action（曾有的两步 `signOutAction` 已删：宿主作废 session 行后 cookie 指向的 session 已不存在，拆两步无增益）。
5. **消费者绝不推 auth DDL**：`datasource.schemas` 含 `auth` 只读镜像。用 `pnpm db:push-safe`（守卫在前）不用裸 `db push`。宿主新增 auth 表时消费者必须同步镜像，否则 `db push` 静默 drop。
6. **`BETTER_AUTH_SECRET` 三端同值**（per-environment）：一致性由根 `pnpm check-invariants`（`scripts/check-cross-app-invariants.ts`）强制校验，不一致则 SSO token 跨 app 解析失败。

## 漂移守卫：`runDriftCheck({ mode, databaseUrl?, schemaFile? })`

防消费者 `prisma db push` 静默 drop auth 表/identity 列（auth schema 归宿主所有）。每次运行做两种检查，任一失败 exit 1：

1. **表存在性**：DB `pg_tables` 中每个 auth 表必须被 schema.prisma 的 `@@schema("auth")` 模型镜像——未镜像的表会被 db push DROP。
2. **identity 列**：4 身份模型（User/Session/Account/Verification）的标量 name/type/nullability/default/单列 unique 逐一比对 `information_schema.columns` + `pg_index`。relation 字段忽略（各消费者 back-relations 按 design diverge）。

**三层强制**：(1) `pnpm db:push-safe` 守卫在前（drift 则 push 不执行）(2) `.husky/pre-push` 钩子（任何 `git push` 前）(3) 根 `pnpm lint:auth-schema-drift` 链 + 各 app 任务完成流程（本地执行——monorepo 无 CI）。消费者与宿主的 lint 脚本都调本守卫；`mode` 仅影响输出标签。

## 维护

| 你改了                             | 必须同步                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------- |
| 工厂配置（cookie/plugins/origins） | 「配置契约」+ 根 `AGENTS.md`「SSO 架构」                                   |
| 新增/移除 SSO origin               | `sso-origins.ts` + 根「SSO 架构」+ 宿主 `safe-subdomain-redirect` 放行集合 |
| 守卫逻辑                           | 「漂移守卫」节 + 两消费者的 `lint:auth-schema-drift` 接线                  |
