# 学一切 · LERNU.CC

单 git monorepo：5 个 Next.js app + 1 个 Hono AI 服务 + 4 个共享包，Docker compose + Cloudflare Tunnel 部署。本文件是 **monorepo 宪法**。各 app 的 `AGENTS.md` 是地方法——冲突时地方法优先。

```
apps/{learn-everything,learn-languages,learn-music,learn-sciences,learn-together}  # Next.js 16
apps/learn-ai                                                                    # Hono（AI 网关，非 Next）
packages/{design-system,shared-business,auth-tooling,infra-tooling}
```

## 快速开始（Quickstart）

**要求**：Node.js 22 (LTS) · pnpm 11（corepack 自动锁定，见 `package.json#packageManager`）· Docker + compose 插件（仅部署需要，本地 dev 不需要）。

**安装**：

```bash
corepack enable
pnpm install
```

pnpm workspace 一次装好全部 6 个 app + 4 个共享包；`@goddonebianu/design-system` 等 workspace 包经 symlink 解析（`workspace:*`）——无 registry auth、无 git URL。`pnpm-workspace.yaml` 开了 `injectWorkspacePackages: true`（learn-ai 的 `pnpm deploy` 官方要求：workspace 依赖以复制形式进入独立部署产物；对 Next app 的 transpilePackages 构建无影响，已全量验证）。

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
./scripts/deploy.sh <app>        # 单 app：只 build/push/部署该 app（learn-everything | learn-languages | learn-music | learn-sciences | learn-together | cron）
./scripts/deploy.sh --push-only  # 跳过 build，只 push + deploy
./scripts/deploy.sh --vps-only   # 只 pull + restart
./scripts/update-env.sh          # 仅同步 .env + force recreate（~30s，改 runtime secret 用）
```

> **单 app 部署约束**（`./scripts/deploy.sh <app>`，不影响其他项目）：不清 VPS 目录；`.env` 直接覆盖写入目标 app；`docker compose up -d --no-deps <svc>`；smoke 只测目标。**docker-compose.yml 本地与 VPS 不一致时会被拒绝**——compose 变了必须走全量 `./scripts/deploy.sh`。

### 改了什么 → 要做什么

| 改了什么                                                 | 要做什么                                                                                                                       | 漏了会怎样                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| 任何 `apps/*/src/` 或 `packages/*/src/` 代码             | 本机 `docker compose build` 受影响的所有 app → push TCR → VPS pull + `up -d --force-recreate`                                  | 部署了旧镜像，改动没上线              |
| `prisma/schema.prisma`                                   | **先** `pnpm db:push-safe`（dev DB）→ **再** SSH VPS `sudo -u postgres psql` 推 prod DB → **然后**部署                         | 新代码读/写不存在的列 → 500           |
| `.env.production` 改运行时 secret（非 NEXT_PUBLIC）      | `./scripts/update-env.sh`（~30s，仅同步 .env + force recreate）。**不要用** `deploy.sh`——那是 ~3min 全量。                     | 容器用的是旧 env 值                   |
| `.env.production` 改 `NEXT_PUBLIC_*`                     | **必须 rebuild 镜像**（值烘焙进 JS bundle）→ `./scripts/deploy.sh` 全量                                                        | bundle 里是旧 NEXT_PUBLIC 值          |
| `env.ts`（加/删 zod 变量）                               | 更新所有环境的 `.env` + `.env.production` → `./scripts/deploy.sh` 全量                                                         | boot 时 zod 校验失败 → 容器反复 crash |
| 共享包（design-system / shared-business / auth-tooling） | **所有消费端**的 Docker 镜像都要重新 build                                                                                     | 消费端用旧共享包，行为不一致          |
| 新增 workspace 包                                        | **所有 Dockerfile** 的 deps 阶段加 `COPY packages/<new>/package.json`                                                          | `pnpm install --frozen-lockfile` 失败 |
| `docker-compose.yml`                                     | 全量 `./scripts/deploy.sh` 自动 scp 覆盖 VPS `/opt/lernu.cc/docker-compose.yml`；**单 app 部署会被拒绝**（见「唯一流程」守卫） | VPS 用旧 compose 配置                 |

### Docker build 规则

- **Docker build 时无 DB 连接**。layout.tsx 的 `auth.api.getSession` 必须 try/catch；需 DB 数据的页面加 `export const dynamic = "force-dynamic"`。
- **`pnpm install --frozen-lockfile` 不要加 `--offline`**（Docker cache 可能不完整）。
- **镜像内不带任何 `.env` 文件**：`.env*` 在 `.dockerignore`，secret 只在 VPS 文件系统 + 容器运行时。镜像可外发不可泄密。
- **build 时只暴露 `NEXT_PUBLIC_*`**（必须烘焙进 JS bundle）：`deploy.sh` 在 build 前从所有 `.env.production` 提取 `NEXT_PUBLIC_*` 行到 `/tmp/lernu.cc_additional_contexts/<path>/.env`，`docker-compose.yml` 的 `additional_contexts: env:` 把它喂给 build；Dockerfile builder 阶段 `COPY --from=env .env apps/<app>/.env`，`next build` 自动加载。其他 secret（DB URL / API key / `BETTER_AUTH_SECRET` / `CRON_SECRET` 等）build 时不可见。
- **runner 阶段不 COPY `.env`，CMD 不带 `--env-file=`**。运行时 env 由 `docker-compose.yml` 的 `env_file:` 注入容器环境变量（`process.env.X` 直接可读，不需要 Node `--env-file`）。
- **`additional_contexts` 是 BuildKit 特性**，需 `DOCKER_BUILDKIT=1`（`deploy.sh` 已设；本地手动 `docker compose build` 也要设）。
- **cron sidecar**：不跑 `next build`，但 `docker-compose.yml` 同样配 `additional_contexts: env:`（为未来可能的 `NEXT_PUBLIC_*` 预留）；`cron/entrypoint.sh` 直接从容器环境变量读 `CRON_SECRET`（不再 `source .env.production`）。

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
curl -so /dev/null -w "%{http_code}" http://localhost:43225/health       # learn-ai（Hono 服务）
curl -so /dev/null -w "%{http_code}" http://localhost:43220/api/auth/get-session  # SSO
docker compose logs cron --tail 5  # cron sweep
```

### rollback

`git reset --hard <good-sha>` → 本机 rebuild → push → VPS pull + recreate。schema 变更不可自动回滚。

### CF Tunnel

生产 cloudflared 是 VPS 上的 systemd 服务（remotely-managed，`cloudflared tunnel run --token <JWT>` 模式，ingress 在 CF Dashboard，路由到 VPS loopback）。`docker-compose.yml` 给每个 app 发布 `127.0.0.1:4322N:3000`，systemd cloudflared 打这些 loopback 端口。compose 里**没有** cloudflared 容器服务。整个 stack 共 7 个 service（5 app + learn-ai + cron sidecar）共享 `edge` bridge 网络。learn-ai 是内部服务，仅 learn-languages 经 `http://learn-ai:3000` 访问（host 端口 43225 仅为本地 dev 暴露，CF 不路由它）。

## env 文件体系

| 本机文件（git 内）              | VPS 路径（由 `deploy.sh` 自动 scp 同步） | 何时加载                                                                                                                            |
| ------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `apps/<app>/.env`               | —（仅本机 dev）                          | `next dev` 自动加载                                                                                                                 |
| `apps/<app>/.env.production`    | `/opt/lernu.cc/apps/<app>/.env`          | (1) build 时：`deploy.sh` 提取 `NEXT_PUBLIC_*` 到 `additional_contexts` 喂给 `next build`；(2) 运行时：compose `env_file:` 注入容器 |
| `cron/.env.production`          | `/opt/lernu.cc/cron/.env`                | compose `env_file:` 注入容器（`entrypoint.sh` 直接读 `$CRON_SECRET`）                                                               |
| `apps/learn-ai/.env.production` | `/opt/lernu.cc/apps/learn-ai/.env`       | compose `env_file:` 注入容器（Hono 服务运行时 env；tsx 加载 `dotenv/config`）                                                       |

VPS `/opt/lernu.cc/` 由 `deploy.sh` 在**全量**部署时清空（保留 `docker-compose.yml`）后重新同步——只保留 `docker-compose.yml` + 各 `.env`，结构与本机目录镜像一致。**单 app 部署**（`./scripts/deploy.sh <app>`）不清目录，只覆盖写入目标 app 的 `.env`。所有文件都在 git 里（信任私有仓库）。**运行时 secret 改值**：编辑本机 `.env.production` → `./scripts/update-env.sh`（~30s，仅同步 .env + force recreate，无需 rebuild）。**改 `NEXT_PUBLIC_*`**：必须 rebuild 镜像（值烘焙进 JS bundle），用 `./scripts/deploy.sh`。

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

| 包                | 耦合度          | 可 import                                                                     | 不可 import                                       |
| ----------------- | --------------- | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| `design-system`   | 零业务          | cn/CVA/Radix                                                                  | next/better-auth/Prisma/next-intl                 |
| `shared-business` | i18n/auth-aware | next-intl                                                                     | better-auth（auth shape 经 props 透传）           |
| `auth-tooling`    | auth 基础设施   | better-auth                                                                   | —                                                 |
| `infra-tooling`   | 运行时基础设施  | winston / @prisma/adapter-pg / next/server（仅 `locale.ts` proxy 单一真源用） | better-auth/Prisma client（app 专属，用工厂注入） |

- **design-system 间距基准 = Tailwind 标准 4px**（`h-N = N×4px`）：**禁止覆盖 `--spacing`/`--text-*`**（理由：任何覆盖都会静默缩放全站 spacing/text utility，破坏数值类心智模型；强制者：`pnpm lint` 的 check-tokens-no-override）。
- `createConsumerAuth(opts)`——消费者 better-auth 工厂。共享配置焊在工厂里，**结构上不可能漂移**。
- `resolveTrustedOrigins()`——SSO origins 单一来源（prod + dev）。
- `runDriftCheck({ mode, databaseUrl?, schemaFile? })`——auth schema 漂移检测（learn-together 传 identity DB + `prisma/identity.prisma`）。
- `@lernu/infra-tooling/*`——`createLogger`/`createPrismaClient`/`ExpectedError` 体系/`checkIpLimit` 限流/`handleLocaleProxy`（4 app 的 proxy 单一真源，禁复制）；subpath exports，禁 barrel 聚合导入。

## SSO 架构

1 宿主（learn-everything）+ 2 消费者（learn-languages + learn-together），跨子域 cookie SSO。

- 宿主独占 auth schema DDL + 注册/登录/登出页面。消费者用 `createConsumerAuth()` 工厂，只 `auth.api.getSession` 读 session。
- `BETTER_AUTH_SECRET` 三端同值（per-environment）。`useSecureCookies` 钉死 `NODE_ENV === "production"`。
- 登录入口唯一：消费者跳 `lernu.cc/login?redirect=<绝对 *.lernu.cc URL>`。
- 登出跳宿主 `/logout`（RFC 6265：子域无法清父域 cookie）。
- 消费者客户端不用 `useSession()`——session 通过 RSC 传 prop。
- `session.cookieCache` 已开启（maxAge: 60）。
- 消费者 auth schema 只读镜像，`pnpm db:push-safe`（守卫在前）。

消费者六条共性职责（登录入口/secure cookies/username plugin/signOut 两步/禁推 auth DDL/secret 同值）的**单一真源**在 [`packages/auth-tooling/AGENTS.md`](packages/auth-tooling/AGENTS.md#消费者职责learn-languages--learn-together-共六条单一真源)——两个消费者 app 的 `AGENTS.md` 只指向它，不复述。

## i18n 共享约定

**8 语言**：en-US / zh-CN / ug-CN / eo / fr-FR / es-ES / it-IT / de-DE（`SUPPORTED_LOCALES` 每 app 在 `src/config/i18n.ts`）。

- **默认 cookie-based，无 URL locale 段**：`proxy.ts`（根）首次访问按 `Accept-Language` 检测并写 `locale` cookie。Client 组件 `useTranslations('Namespace')`，Server 组件 `getTranslations('Namespace')`。切换语言经 `LanguageSwitcher` 写 cookie + `window.location.reload()`。
- **有意分歧**：learn-sciences 用 `[locale]` URL 段路由 + `generateStaticParams`（standalone 下作为预渲染提示保留）——那是该 app 自己的选择，不改变默认约定。
- **新增/修改 i18n key 必须同时补全所有 8 个 locale**（缺失即失败，不走 baseline）。`lint:i18n`（AST 死键 + 翻译完整性）是各 app 的 CI gate。
- 共享 messages 的跨 app 复用走 `@lernu/shared-business`；主题 token 走 `@goddonebianu/design-system`。

## AGENTS.md 体系

本仓库的 AGENTS.md 是**操作手册**（防止错误 / 省搜索 / 锚定决策），不是文档库。三层结构：

| 层级 | 文件                                        | 职责                                                           |
| ---- | ------------------------------------------- | -------------------------------------------------------------- |
| L0   | 根 `AGENTS.md`（本文件）                    | 宪法：monorepo 形状、部署、纪律、分层、SSO、i18n、文档体系自身 |
| L1   | `apps/*/AGENTS.md` + `packages/*/AGENTS.md` | 地方法：只写本层特有内容，跨切面规则一律链接不转述             |
| L2   | 目录级（`src/lib`、`scripts/*`、`docs/*`）  | 局部不变量：依赖图、哨兵值、扩展步骤                           |

### 阅读协议

1. 根 `AGENTS.md` 对所有代理自动注入；L1/L2 按需就近读取（先目标 app，再所在目录的 L2）。
2. **冲突时地方法优先**（L2 > L1 > L0）。
3. 跨切面规则（SSO / i18n / design-system 接线 / 通用纪律）只在 L0 或所属包文档写一次，其余文件只留链接。

### 写作规则

- **准入**：只写 (a) 防止错误的硬约束（含理由 + 强制者）、(b) 省搜索的查找指引、(c) 锚定决策的 Scope 决定。目录树、静态清单、历史、纯历史决策、可推导事实一律不入。
- **墓碑禁令**：永不写「已废弃 / 待清理 / 无害可留 / 暂未使用」。过时内容当场删除；底层代码债建 GitHub issue 追踪。
- **行数**：L1 软上限 ~200 行。超了 → 下放到 L2 子文档或上提到 L0。
- **更新触发器**：改动涉及架构 / 规则 / 流程时，同步更新受影响文档节；每个 L1 文档末尾有「维护」小表（你改了 → 必须同步哪一节）。
- **文档链接由 `pnpm lint:docs` 校验**（`scripts/lint/check-doc-links.ts`）：所有指向 AGENTS.md 的 markdown 链接必须可解析。

### 文档地图

| 文件                                                                                                           | 层级 | 用途                                                        |
| -------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------- |
| [`AGENTS.md`](AGENTS.md)（根）                                                                                 | L0   | 宪法：部署铁律 / 纪律 / 分层 / SSO / i18n / 本文档体系      |
| [`apps/learn-everything/AGENTS.md`](apps/learn-everything/AGENTS.md)                                           | L1   | SSO 宿主 + 门户（auth DDL 唯一推方）                        |
| [`apps/learn-languages/AGENTS.md`](apps/learn-languages/AGENTS.md)                                             | L1   | 语言学习平台（auth 消费者，AI 网关）                        |
| [`apps/learn-together/AGENTS.md`](apps/learn-together/AGENTS.md)                                               | L1   | 协作自习室（auth 消费者，实时 sync，业务库 lernu_together） |
| [`apps/learn-ai/AGENTS.md`](apps/learn-ai/AGENTS.md)                                                           | L1   | AI 网关独立服务（Hono，非 Next）                            |
| [`apps/learn-music/AGENTS.md`](apps/learn-music/AGENTS.md)                                                     | L1   | 音乐工具（无 auth、无 env）                                 |
| [`apps/learn-sciences/AGENTS.md`](apps/learn-sciences/AGENTS.md)                                               | L1   | 科学学习（PWA 离线，`[locale]` 路由分歧）                   |
| [`packages/design-system/AGENTS.md`](packages/design-system/AGENTS.md)                                         | L1   | UI 原语 + 消费接线唯一真源                                  |
| [`packages/shared-business/AGENTS.md`](packages/shared-business/AGENTS.md)                                     | L1   | 业务共享组件（type passthrough）                            |
| [`packages/auth-tooling/AGENTS.md`](packages/auth-tooling/AGENTS.md)                                           | L1   | auth 基础设施 + 消费者六条职责真源                          |
| [`packages/infra-tooling/AGENTS.md`](packages/infra-tooling/AGENTS.md)                                         | L1   | 运行时基础设施（logger/errors/db 工厂/限流/locale）         |
| [`apps/learn-music/src/lib/AGENTS.md`](apps/learn-music/src/lib/AGENTS.md)                                     | L2   | 音频流水线文件表 + 依赖图                                   |
| [`apps/learn-languages/scripts/model-bakeoff/AGENTS.md`](apps/learn-languages/scripts/model-bakeoff/AGENTS.md) | L2   | 模型选型脚本用法                                            |
| [`apps/learn-languages/docs/course-design/AGENTS.md`](apps/learn-languages/docs/course-design/AGENTS.md)       | L2   | 课程设计研究文档目录约定                                    |

## 本地开发

```bash
sudo sh scripts/dev/setup-hosts.sh   # 一次性 /etc/hosts 设置
pnpm dev:learn-everything             # http://dev.lernu.cc:43220
pnpm dev:learn-languages              # http://lang.dev.lernu.cc:43221
pnpm dev:learn-together              # http://room.dev.lernu.cc:43224
pnpm --filter learn-ai dev            # AI 网关服务（Hono，:43225；learn-languages dev 依赖它）
```

端口：43220-43224（learn-everything → learn-together）+ 43225（learn-ai）。dev 用 HTTP。每个 app 的 `.env` 已配好 dev URL + dev secret。

> **app/ 目录位置分歧**：learn-languages 用 `src/app/`（Next.js src 目录模式），其余 Next.js app（learn-everything/learn-music/learn-sciences/learn-together）用根 `app/`。这是历史分歧，非强制统一——新增 app 自行选择，但路径别名统一 `@/*` → `./src/*`。

auth 消费者（learn-languages、learn-together）登录跳 learn-everything 宿主——本地跨 app SSO 需同时跑 `pnpm dev:learn-everything` 并把 `NEXT_PUBLIC_LERNU_ORIGIN` 指向它。dev 细节见各 app 的 `AGENTS.md`。

## 跨项目原则

1. **动手前先读目标 app 的 AGENTS.md**（就近读取协议见「AGENTS.md 体系」）。
2. **改共享包后所有消费端 rebuild。**
3. **`pnpm --filter <app> <cmd>` 驱动一切。**
4. **改动涉及架构 / 规则 / 流程时，同步更新受影响 AGENTS.md**（见「AGENTS.md 体系」维护节）。
