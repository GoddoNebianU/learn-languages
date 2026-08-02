# 学一切 · LERNU.CC

单 git monorepo：5 个 Next.js app + 3 个共享包，Docker compose + Cloudflare Tunnel 部署。本文件是 **monorepo 宪法**。各 app 的 `AGENTS.md` 是地方法——冲突时地方法优先。

## 仓库拓扑

```
lernu.cc/
├── apps/
│   ├── learn-everything/   # lernu.cc — 门户 + SSO 宿主
│   ├── learn-languages/    # lang.lernu.cc — AI 翻译/词典/TTS/课程
│   ├── learn-music/        # music.lernu.cc
│   ├── learn-sciences/     # sci.lernu.cc — PWA
│   └── learn-together/     # room.lernu.cc — 自习室
├── packages/
│   ├── design-system/      # @goddonebianu/design-system — 纯 UI 原语
│   ├── shared-business/    # @lernu/shared-business — i18n/auth-aware 组件
│   └── auth-tooling/       # @lernu/auth-tooling — SSO 配置工厂 + drift guard
├── docker-compose.yml      # 5 apps + cron sidecar
├── scripts/deploy.sh       # 一键部署（本机 build → push TCR → VPS pull → restart）
└── DEPLOY.md               # 部署 runbook
```

所有包以 `workspace:*` 消费。改共享包源码后消费端下次 build/dev 即生效。

## 通用硬约束

### 代码纪律

- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**
- **禁内联 SVG**——统一用 [lucide-react](https://lucide.dev/)
- **禁原生 `confirm()` / `prompt()` / `alert()`**
- **禁手动 `useMemo` / `useCallback` / `memo()`**——React Compiler 已开启
- **`.then()` 无 `.catch()` 禁止**——用 `async/await` + try/catch
- **3 处以上同样逻辑必须抽共享工具**

### RSC 约束（Server → Client Component 数据传递）

- **RSC 不能向 Client Component 传函数**——React 序列化限制。传字符串/数字/布尔/普通对象。需要客户端逻辑的，把逻辑放 Client Component 内部（如 `usePathname()` 取路径后拼接 URL），RSC 只传基础配置字符串。
- **共享包组件（`@lernu/shared-business`）的 props 必须是可序列化值**——这些组件被 RSC 父组件渲染，函数 prop 会导致 500。

### schema 变更

- **改 `prisma/schema.prisma` 后 dev + prod 两库必须先更新再部署**。顺序：`pnpm db:push-safe`（dev DB）→ 推 prod DB → 部署新代码。反了 → 运行时 500。
- **host 改 auth schema 时消费者镜像必须同步**——否则消费者 `db push` 静默 drop 未镜像的表。
- VPS 生产 DB：`ssh root@vps.example.com` → `sudo -u postgres psql` 执行 DDL。

### env 变量变更

- **改 `env.ts`（加/删/改必需变量）后必须同步更新 VPS `.env`**——env.ts 的 zod 校验在 boot 时执行，缺变量直接 crash 不 boot。
- **改 `.env` 后必须 `docker compose up -d --force-recreate`**（不是 `restart`——restart 不重载 env_file）。

## 部署流程（踩坑高发区）

### 铁律

**Docker 镜像编译只在本机做，绝不在 VPS 上编译。** VPS 2c2g，`docker compose build` 会 OOM 导致 SSH 不可达。流程固定：本机 build → push TCR → VPS pull → restart。

### 部署前检查清单

每次部署前逐项确认：

1. **本地 `pnpm --filter <app> typecheck` 全通过**
2. **本地 `pnpm --filter <app> build` 全通过**（需要 env vars 的 app 加 placeholder：`ENABLE_SIGNUP=true ... LLM_API_KEY=REDACTED
3. **schema 变更？→ dev + prod DB 已更新**
4. **env.ts 变更？→ VPS `.env` 已同步**
5. **改了共享包（design-system / shared-business / auth-tooling）？→ 所有消费端 Docker 镜像都要重新 build**
6. **新增 workspace 包？→ 所有 Dockerfile 的 deps 阶段加 `COPY packages/<new-pkg>/package.json`**

### Docker build 注意事项

- **Docker build 时无 DB 连接**——任何 `auth.api.getSession` / `getCurrentUserId` / DB 查询在 build 时会失败。layout.tsx 中的 getSession 必须用 try/catch 包裹。
- **`generateStaticParams` 页面在 build 时预渲染**——需要 DB/运行时数据的页面加 `export const dynamic = "force-dynamic"` 跳过预渲染。
- **Dockerfile deps 阶段必须 COPY 所有 workspace 包的 package.json**——`pnpm install --frozen-lockfile` 需要全部包可见。当前包列表：`design-system` / `shared-business` / `auth-tooling`。新增包时同步更新**所有** Dockerfile。
- **`pnpm install --frozen-lockfile` 不要加 `--offline`**——Docker cache store 可能不完整，`--offline` 会导致找不到包。去掉 `--offline` 允许从 registry 补齐。
- **`next build` 时 `NEXT_PUBLIC_*` 烘焙进 client bundle**——Dockerfile 用 `ARG NEXT_PUBLIC_*` + `ENV` 设 build-time 默认值。server-side env（`DATABASE_URL` 等）运行时由 `env_file` 注入。
- **learn-languages Docker build `_global-error` crash 的 workaround**：本机 `pnpm --filter learn-languages build` → 复制 `.next/standalone` + `.next/static` + `public` 到临时目录 → 简单 Dockerfile `COPY` 打包。详见 `scripts/deploy.sh` 逻辑。

### 部署命令

```bash
# 全量（本机 build + push + VPS deploy）
./scripts/deploy.sh

# 只 push 已 build 的镜像 + VPS deploy
./scripts/deploy.sh --push-only

# 只在 VPS pull + restart（镜像已在 TCR）
./scripts/deploy.sh --vps-only
```

改了 VPS `.env` 后：`docker compose up -d --force-recreate`（不是 `restart`）。

### CI

- `.github/workflows/check-invariants.yml` 跑跨 app secret 一致性检查（doc parity 模式）。
- CI 需要 `DATABASE_URL` dummy 值（prisma generate 要求）——已配在 workflow `env` 中。
- CI 用 `pnpm check-invariants`（root script）运行 tsx——`npx tsx` / `pnpm exec tsx` 在 pnpm workspace 中找不到 tsx。
- `.env.example` 的 secret 占位符必须跨 app 一致（都用 `<generate-with-openssl-rand-hex-32>`），否则 CI doc parity 失败。

## 共享资源

### `@goddonebianu/design-system`（纯展示层 · 零业务耦合）

32 个 CVA + Radix 原语 + `cn` + theme 层。**零业务耦合**（无 next/better-auth/Prisma）。

- subpath exports（`/button`、`/cn`、`/theme-provider` 等），禁 barrel 聚合导入。
- 消费：`transpilePackages` + `@source` + `@import tokens.css`。

### `@lernu/shared-business`（业务耦合允许 · i18n/auth-aware）

跨 app 同构业务组件。可 import next-intl，auth shape 经 props 透传不直接 import better-auth。

- 组件：`language-switcher` / `auth-form-shell` / `nav-session` / `mobile-menu` / `navbar-shell` / `page-layout` / `error-states`。
- **props 必须可序列化**（RSC → Client Component 传递）。

### `@lernu/auth-tooling`（auth 基础设施）

SSO 配置工厂 + drift guard + SSO origins 常量。**唯一可以直接 import better-auth 的共享包**。

- `createConsumerAuth(opts)`——消费者 better-auth 工厂。共享配置（secret/useSecureCookies/crossSubDomainCookies/trustedOrigins/cookieCache/plugins）焊在工厂里，消费者**结构上不可能漂移**。
- `resolveTrustedOrigins()`——SSO origins 单一来源（prod + dev，NODE_ENV 守卫）。
- `runDriftCheck({ mode })`——auth schema 漂移检测（host/consumer 通用）。

## 跨子域 SSO 架构

lernu.cc 采用 better-auth 跨子域 cookie SSO：1 个宿主 + 2 个消费者。

- **宿主**：learn-everything。唯一拥有 auth schema DDL。注册/登录/邮件验证/忘记密码/登出全在宿主。消费者只 `auth.api.getSession` 读 session。
- **消费者**：learn-languages + learn-together。用 `createConsumerAuth()` 工厂创建实例。无 signup/login/hooks/databaseHooks。
- **`BETTER_AUTH_SECRET` 三端同值**（per-environment）。
- **`useSecureCookies` 钉死 `NODE_ENV === "production"`**——不让 better-auth 从 URL 协议推导。
- **登录入口唯一**：消费者无登录页，跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`。
- **登出跳宿主 `/logout`**：子域无法清父域 cookie（RFC 6265）。`hostLogoutUrl()` 统一构造。
- **消费者客户端不用 `useSession()`**——session 通过 RSC 传 prop。`auth-client.ts` 仅保留 SecuritySection 的 `changePassword`（指向宿主 URL）。
- **session.cookieCache** 已开启（maxAge: 60）——消除每 Navbar 渲染的 DB 查询。
- **消费者镜像 auth schema 只读**——`pnpm db:push-safe`（守卫在前）。`@lernu/auth-tooling/check-drift` 统一漂移检测。

## 本地开发

```bash
sudo sh scripts/dev/setup-hosts.sh   # 一次性 /etc/hosts 设置
pnpm dev:learn-everything             # http://dev.lernu.cc:43220
pnpm dev:learn-languages              # http://lang.dev.lernu.cc:43221
pnpm dev:learn-together              # http://room.dev.lernu.cc:43224
```

端口分配：43220-43224（learn-everything → learn-together）。dev 用 HTTP（无 `__Secure-` 前缀），完全复用生产 SSO 架构。

每个 auth app 的 dev `.env` 把 `BETTER_AUTH_URL` 钉到 dev URL。`BETTER_AUTH_SECRET` 三端同值。

## 跨项目工作原则

1. **动某项目前先读该项目的 AGENTS.md。**
2. **跨项目改动同时核对五个项目兼容性。**
3. **共享层严格分层**：design-system 零业务耦合；shared-business 允许 i18n 耦合但不直接 import better-auth；auth-tooling 可 import better-auth。
4. **从 monorepo root 一律用 `pnpm --filter <app> <cmd>` 驱动。**
5. **改共享包后所有消费端 Docker 镜像都要重新 build。**
