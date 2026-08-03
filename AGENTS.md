# 学一切 · LERNU.CC

单 git monorepo：5 个 Next.js app + 3 个共享包，Docker compose + Cloudflare Tunnel 部署。本文件是 **monorepo 宪法**。各 app 的 `AGENTS.md` 是地方法——冲突时地方法优先。

```
apps/{learn-everything,learn-languages,learn-music,learn-sciences,learn-together}
packages/{design-system,shared-business,auth-tooling}
```

## 快速开始（Quickstart）

**要求**：Node.js 22 (LTS) · pnpm 11（corepack 自动锁定，见 `package.json#packageManager`）· Docker + compose 插件（仅部署需要，本地 dev 不需要）。

**安装**：

```bash
corepack enable
pnpm install
```

pnpm workspace 一次装好全部 5 个 app + 3 个共享包；`@goddonebianu/design-system` 等 workspace 包经 symlink 解析（`workspace:*`）——无 registry auth、无 git URL。

**构建全部 / 单个**：

```bash
pnpm build                      # pnpm -r --filter='./apps/*' build
pnpm --filter <app> build       # 单个 app
```

**Lint / typecheck**：

```bash
pnpm lint                  # 所有 app
pnpm typecheck             # 所有 app
pnpm lint:auth-schema-drift # auth 镜像漂移守卫（host + 2 消费者）
```

## 部署铁律（最容易踩坑，放最前面）

### 唯一流程

**本机 build → push TCR → VPS pull → restart。** VPS 2c2g，**绝不在 VPS 上编译**（OOM → SSH 不可达）。

```bash
./scripts/deploy.sh              # 全量：build + push + VPS deploy
./scripts/deploy.sh --push-only  # 跳过 build，只 push + deploy
./scripts/deploy.sh --vps-only   # 只 pull + restart
```

### 改了什么 → 要做什么

| 改了什么                                                 | 要做什么                                                                                                               | 漏了会怎样                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 任何 `apps/*/src/` 或 `packages/*/src/` 代码             | 本机 `docker compose build` 受影响的所有 app → push TCR → VPS pull + `up -d --force-recreate`                          | 部署了旧镜像，改动没上线              |
| `prisma/schema.prisma`                                   | **先** `pnpm db:push-safe`（dev DB）→ **再** SSH VPS `sudo -u postgres psql` 推 prod DB → **然后**部署                 | 新代码读/写不存在的列 → 500           |
| `.env.production`                                        | 重新 `docker compose build` 受影响的 app（`.env.production` 烘焙在镜像里）→ push → VPS pull + `up -d --force-recreate` | 容器用的是旧 env 值                   |
| `env.ts`（加/删 zod 变量）                               | 更新所有环境的 `.env` + `.env.production` → rebuild                                                                    | boot 时 zod 校验失败 → 容器反复 crash |
| 共享包（design-system / shared-business / auth-tooling） | **所有消费端**的 Docker 镜像都要重新 build                                                                             | 消费端用旧共享包，行为不一致          |
| 新增 workspace 包                                        | **所有 Dockerfile** 的 deps 阶段加 `COPY packages/<new>/package.json`                                                  | `pnpm install --frozen-lockfile` 失败 |
| `docker-compose.yml`                                     | `tar` 同步到 VPS `/opt/lernu.cc/`                                                                                      | VPS 用旧 compose 配置                 |

### Docker build 规则

- **Docker build 时无 DB 连接**。layout.tsx 的 `auth.api.getSession` 必须 try/catch；需 DB 数据的页面加 `export const dynamic = "force-dynamic"`。
- **`pnpm install --frozen-lockfile` 不要加 `--offline`**（Docker cache 可能不完整）。
- **`.env.production` 在 build 时被 `COPY . .` 复制**，`next build` 自动加载（`NODE_ENV=production`）。不需要 Dockerfile 里写 placeholder ENV。
- **runner 阶段 COPY `.env.production` + CMD `node --env-file=...`**（Node 22 原生 `.env` 加载）。镜像自带一切，VPS 不需要 `.env` 文件。

### 部署前必检

1. 本机 `docker compose build` 全通过（不跳过！）
2. schema 变了？dev + prod DB 已更新？
3. 共享包变了？所有消费端都 rebuild 了？

### smoke test

```bash
# VPS 上 curl 各端口（部署后必跑）
for port in 43220 43221 43222 43223 43224; do
  curl -so /dev/null -w "%{http_code}" http://localhost:$port/; echo
done
curl -so /dev/null -w "%{http_code}" http://localhost:43220/api/auth/get-session  # SSO
docker compose logs cron --tail 5  # cron sweep
```

### rollback

`git reset --hard <good-sha>` → 本机 rebuild → push → VPS pull + recreate。schema 变更不可自动回滚。

### CF Tunnel

生产 cloudflared 是 VPS 上的 systemd 服务（remotely-managed，`cloudflared tunnel run --token <JWT>` 模式，ingress 在 CF Dashboard，路由到 VPS loopback）。`docker-compose.yml` 给每个 app 发布 `127.0.0.1:4322N:3000`，systemd cloudflared 打这些 loopback 端口。compose 里**没有** cloudflared 容器服务（曾有的容器版 + `cloudflared/` 目录已移除）。整个 stack 共 6 个 service（5 app + cron sidecar）共享 `edge` bridge 网络。

## env 文件体系

| 文件                         | 用途                                  | 何时加载                                |
| ---------------------------- | ------------------------------------- | --------------------------------------- |
| `apps/<app>/.env`            | dev 环境值（`localhost` DB、dev URL） | `next dev` 自动加载                     |
| `apps/<app>/.env.production` | prod 环境值（真实 DB/secret/URL）     | Docker build + runner `--env-file` 加载 |
| `cron/.env.production`       | cron CRON_SECRET                      | cron entrypoint.sh `source`             |

两个文件都在 git 里（信任私有仓库）。改 `.env.production` 后必须重新 build 镜像。

## 通用代码纪律

- **禁 `as any` / `@ts-ignore` / `@ts-expect-error`**
- **禁内联 SVG**——用 [lucide-react](https://lucide.dev/)
- **禁原生 `confirm()` / `prompt()` / `alert()`**
- **禁手动 `useMemo` / `useCallback` / `memo()`**——React Compiler 已开启
- **`.then()` 无 `.catch()` 禁止**——用 `async/await` + try/catch
- **3 处以上同样逻辑抽共享工具**

### RSC 约束

- **RSC 不能向 Client Component 传函数**。传字符串/数字/布尔/普通对象。客户端逻辑放 Client Component 内部。
- **共享包组件（`@lernu/shared-business`）props 必须可序列化**。

## 共享包分层

| 包                | 耦合度          | 可 import    | 不可 import                             |
| ----------------- | --------------- | ------------ | --------------------------------------- |
| `design-system`   | 零业务          | cn/CVA/Radix | next/better-auth/Prisma/next-intl       |
| `shared-business` | i18n/auth-aware | next-intl    | better-auth（auth shape 经 props 透传） |
| `auth-tooling`    | auth 基础设施   | better-auth  | —                                       |

- `createConsumerAuth(opts)`——消费者 better-auth 工厂。共享配置焊在工厂里，**结构上不可能漂移**。
- `resolveTrustedOrigins()`——SSO origins 单一来源（prod + dev）。
- `runDriftCheck({ mode })`——auth schema 漂移检测。
- subpath exports，禁 barrel 聚合导入。

## SSO 架构

1 宿主（learn-everything）+ 2 消费者（learn-languages + learn-together），跨子域 cookie SSO。

- 宿主独占 auth schema DDL + 注册/登录/登出页面。消费者用 `createConsumerAuth()` 工厂，只 `auth.api.getSession` 读 session。
- `BETTER_AUTH_SECRET` 三端同值（per-environment）。`useSecureCookies` 钉死 `NODE_ENV === "production"`。
- 登录入口唯一：消费者跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`。
- 登出跳宿主 `/logout`（RFC 6265：子域无法清父域 cookie）。
- 消费者客户端不用 `useSession()`——session 通过 RSC 传 prop。
- `session.cookieCache` 已开启（maxAge: 60）。
- 消费者 auth schema 只读镜像，`pnpm db:push-safe`（守卫在前）。

## 本地开发

```bash
sudo sh scripts/dev/setup-hosts.sh   # 一次性 /etc/hosts 设置
pnpm dev:learn-everything             # http://dev.lernu.cc:43220
pnpm dev:learn-languages              # http://lang.dev.lernu.cc:43221
pnpm dev:learn-together              # http://room.dev.lernu.cc:43224
```

端口：43220-43224（learn-everything → learn-together）。dev 用 HTTP。每个 app 的 `.env` 已配好 dev URL + dev secret。

auth 消费者（learn-languages、learn-together）登录跳 learn-everything 宿主——本地跨 app SSO 需同时跑 `pnpm dev:learn-everything` 并把 `NEXT_PUBLIC_LERNU_ORIGIN` 指向它。dev 细节见各 app 的 `AGENTS.md`。

## CI

- `.github/workflows/check-invariants.yml` 跑跨 app `.env.example` 占位符一致性检查（doc parity）。
- CI 需要 dummy `DATABASE_URL`（prisma generate）+ `pnpm check-invariants`（root script，tsx 在 root devDeps）。

## 跨项目原则

1. **动手前先读目标 app 的 AGENTS.md。**
2. **改共享包后所有消费端 rebuild。**
3. **`pnpm --filter <app> <cmd>` 驱动一切。**
