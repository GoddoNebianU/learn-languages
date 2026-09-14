# 学一切 · LERNU.CC

单 git monorepo：5 个 Next.js app + 1 个 Hono AI 服务 + 4 个共享包，Docker compose + Cloudflare Tunnel 部署。本文件是 **monorepo 宪法**；各 app 的 `AGENTS.md`（L1）与更深的 L2 是地方法，冲突时**地方法优先**。文档体系规范（层级预算/内容准入/生成块/校验）见 [`docs/standards/AGENTS-SYSTEM.md`](docs/standards/AGENTS-SYSTEM.md)，改任何文档前先读它。

```
apps/{learn-everything,learn-languages,learn-music,learn-sciences,learn-together}  # Next.js 16
apps/learn-ai                                                                    # Hono（AI 网关，非 Next）
packages/{design-system,shared-business,auth-tooling,infra-tooling}
```

## 任务路由

| 你要做什么                           | 先读                                                                                           |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 改任何 app / packages 代码           | 就近 `AGENTS.md`（L1）+ 目标目录的 L2（如有）                                                  |
| 部署 / 改 env / compose / 回滚       | [`docs/ops/DEPLOYMENT.md`](docs/ops/DEPLOYMENT.md)——铁律：**VPS 绝不编译**，全部细节在其中     |
| 改文档 / 新建 AGENTS.md / 写 runbook | [`docs/standards/AGENTS-SYSTEM.md`](docs/standards/AGENTS-SYSTEM.md)                           |
| SSO / auth 接线                      | [`packages/auth-tooling/AGENTS.md`](packages/auth-tooling/AGENTS.md)（消费者六条职责单一真源） |
| design-system 消费接线               | [`packages/design-system/AGENTS.md`](packages/design-system/AGENTS.md)                         |
| AI 网关 / 新增 AI operation          | [`apps/learn-ai/AGENTS.md`](apps/learn-ai/AGENTS.md)                                           |

## 通用代码纪律

- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**（强制者:各 app `lint`，`no-explicit-any` / `ban-ts-comment`）
- **禁内联 SVG**——用 [lucide-react](https://lucide.dev/)（强制者:各 app `lint`，`forbid-elements`）
- **禁原生 `confirm()` / `prompt()` / `alert()`**（强制者:各 app `lint`，`no-alert`）
- **禁手动 `useMemo` / `useCallback` / `memo()`**——React Compiler 已开启（强制者:各 app `lint`，react-hooks 系列规则）
- **`.then()` 无 `.catch()` 禁止**——用 `async/await` + try/catch（强制者:各 app `lint`，`catch-or-return`）
- **3 处以上同样逻辑抽共享工具**（⚠ 未强制：约定，宁重复勿过早抽象）
- **RSC 不能向 Client Component 传函数**——传字符串/数字/布尔/普通对象；共享包组件 props 必须可序列化（⚠ 未强制：运行时才暴露）
- **文件 ≤400 行**（`.ts`/`.tsx`/`.css` 与 `content/**/*.json`；`content/*/symbols.json` 全局查表例外）——超限拆分而非压缩硬塞（强制者:各 app 与 learn-ai 的 `lint:max-lines`）
- **DB 查询卫生**：schema 的 FK 侧 `@relation` 必须显式 `onDelete`；`findMany` 必须带 `take`，有界构造/必须全量时行内 `// findmany-no-take: 理由` 豁免（强制者:learn-languages / learn-together `lint:db-hygiene`）
- **新增 `where`/`orderBy` 查询须确认 `@@index`；外部数据（用户输入/LLM 输出/`JSON.parse` 非可信输入）必须 Zod 校验后再使用**（⚠ 未强制）

## 共享包分层

| 包                | 耦合度          | 可 import                                                                                                 | 不可 import                                       |
| ----------------- | --------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `design-system`   | 零业务          | cn/CVA/Radix/lucide-react                                                                                 | next/better-auth/Prisma/next-intl                 |
| `shared-business` | i18n/auth-aware | next-intl                                                                                                 | better-auth（auth shape 经 props 透传）           |
| `auth-tooling`    | auth 基础设施   | better-auth                                                                                               | —                                                 |
| `infra-tooling`   | 运行时基础设施  | winston / @prisma/adapter-pg / zod（仅 AI wire DTO 契约）/ next/server（仅 `locale.ts` proxy 单一真源用） | better-auth/Prisma client（app 专属，用工厂注入） |

- design-system 间距基准 = Tailwind 标准 4px：**禁止覆盖 `--spacing`/`--text-*`**（强制者:`lint` 的 check-tokens-no-override）
- `createConsumerAuth(opts)`——消费者 better-auth 工厂，共享配置焊在工厂里，结构上不可能漂移
- `resolveTrustedOrigins()`——SSO origins 单一来源（prod + dev）
- `runDriftCheck({ mode, databaseUrl?, schemaFile? })`——auth schema 漂移检测
- `@lernu/infra-tooling/*`——`createLogger`/`createPrismaClient`/`ExpectedError` 体系/`checkIpLimit`/`handleLocaleProxy`（4 app 的 proxy 单一真源，禁复制）；subpath exports，禁 barrel 聚合导入

## SSO 架构

1 宿主（learn-everything）+ 2 消费者（learn-languages + learn-together），跨子域 cookie SSO。

- 宿主独占 auth schema DDL + 注册/登录/登出页面；消费者用 `createConsumerAuth()` 工厂，只 `auth.api.getSession` 读 session
- `BETTER_AUTH_SECRET` 三端同值（per-environment）；`useSecureCookies` 钉死 `NODE_ENV === "production"`
- 登录入口唯一：消费者跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`；登出跳宿主 `/logout`（RFC 6265：子域无法清父域 cookie）
- 消费者客户端不用 `useSession()`——session 通过 RSC 传 prop；`session.cookieCache` 已开启（maxAge: 60）
- 消费者 auth schema 只读镜像，`pnpm db:push-safe`（守卫在前）
- **Prisma 集成策略三种有意分歧**：宿主单 auth schema / learn-languages multiSchema 单库 / learn-together 双库双 client（`identity.prisma` 绝不 push）——地方法优先，不强制统一；重新评估条件：出现第 4 种策略或跨库事务需求

消费者六条共性职责（登录入口/secure cookies/username plugin/signOut 宿主一步/禁推 auth DDL/secret 同值）的**单一真源**在 [`packages/auth-tooling/AGENTS.md`](packages/auth-tooling/AGENTS.md)——两个消费者 app 的 `AGENTS.md` 只指向它，不复述。

## i18n 共享约定

**8 语言**：en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE（`SUPPORTED_LOCALES` 每 app 自定义，见各 L1）。

- **默认 cookie-based，无 URL locale 段**：根 proxy 首访按 `Accept-Language` 检测写 `locale` cookie；`LanguageSwitcher` 写 cookie + reload
- **有意分歧**：learn-sciences 用 `[locale]` URL 段路由 + `generateStaticParams`——该 app 自己的选择，不改变默认约定；重新评估条件：出现需要可分享/可收藏的 locale URL 的产品需求
- **新增/修改 i18n key 必须同时补全所有 locale**（缺失即失败，不走 baseline）（强制者:各 app `lint:i18n`——AST 死键 + 翻译完整性；各 app 任务完成流程本地执行，monorepo 无 CI）
- 共享 messages 跨 app 复用走 `@lernu/shared-business`；主题 token 走 `@goddonebianu/design-system`

## 本地开发

```bash
corepack enable && pnpm install      # Node 22 + pnpm 11（corepack 锁定版本）
pnpm build                           # 全量构建；单 app：pnpm --filter <app> build
pnpm lint / pnpm typecheck           # 所有 app；文档：pnpm lint:docs；生成块：pnpm docs:sync
sudo sh scripts/dev/setup-hosts.sh   # 一次性 /etc/hosts 设置
pnpm dev:learn-everything            # http://dev.lernu.cc:43220
pnpm dev:learn-languages             # http://lang.dev.lernu.cc:43221
pnpm dev:learn-music                 # http://music.dev.lernu.cc:43222
pnpm dev:learn-sciences              # http://sci.dev.lernu.cc:43223
pnpm dev:learn-together              # http://room.dev.lernu.cc:43224
pnpm dev:learn-ai                    # AI 网关（Hono，:43225；learn-languages dev 依赖它）
```

端口 43220-43224（learn-everything → learn-together）+ 43225（learn-ai）。dev 用 HTTP，每个 app 的 `.env` 已配好 dev URL + dev secret。auth 消费者本地跨 app SSO 需同时跑 `pnpm dev:learn-everything` 并把 `NEXT_PUBLIC_LERNU_ORIGIN` 指向它。

> **dev hostname 白名单铁律**：`/etc/hosts` 把 `dev.lernu.cc` 与全部 `*.dev.lernu.cc` 子域都指向本机，任意 hostname+port 组合都能到达任意 app。每个 Next app 的 `allowedDevOrigins` 必须同时含 `dev.lernu.cc` 与 `*.dev.lernu.cc`——缺失的 hostname 会被 Next dev 拒绝 HMR websocket 并**静默挂起 hydration**（页面渲染正常但零交互，控制台仅有 WS 连接报错；新增 app 必须照抄这组白名单）（强制者:根 `lint` 的 check-dev-origins）。

> **app/ 目录位置分歧**：learn-languages 用 src 目录模式（路由住 src/app），其余 Next app 用根 app 目录。历史分歧，非强制统一——新增 app 自行选择，路径别名统一 `@/*` → `./src/*`；重新评估条件：出现需要统一构建/路径配置的工具链需求。**跨项目原则**：动手前先读目标 L1；改共享包后所有消费端 rebuild；`pnpm --filter <app> <cmd>` 驱动一切。
