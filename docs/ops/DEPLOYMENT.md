# 部署运维手册（DEPLOYMENT）

生命周期: 长期

唯一真源：build（本机 或 GitHub-hosted runner）→ push TCR → VPS pull → restart。VPS 2c2g，**绝不在 VPS 上编译**（OOM → SSH 不可达）。

## 唯一流程

**默认走 GitHub-hosted CI（push main → 自动部署，带 lint/typecheck gate）；本机 `scripts/deploy.sh` 是同一逻辑的 manual 执行体（回退/本地验证用）。CI 与脚本等价——workflow 只是触发 + 决策，部署动作永远调下面的脚本，不写第二遍逻辑。**

### CI（默认，`.github/workflows/deploy.yml`）

push main（命中 `apps/**` `packages/**` `cron/**` Dockerfile*/compose/package.json/pnpm-lock/scripts 路径）→ resolve job 按 diff 自动判定 scope（决策规则唯一真源：`.github/scripts/resolve-deploy.sh`）：

| push 内容                                                     | CI 动作                               |
| ------------------------------------------------------------- | ------------------------------------- |
| 共享包 / Dockerfile* / compose / pnpm-lock / scripts / 多 app | 全量 `./scripts/deploy.sh`            |
| 单个 app 源码（含 prisma、该 app 的 Dockerfile）              | `./scripts/deploy.sh <app>`           |
| 只改 `.env.production` 且 diff 无 `NEXT_PUBLIC_*`             | `./scripts/update-env.sh`（env-only） |
| 只改 `apps/*/.env`（dev）/ docs / .github                     | 不部署                                |

`workflow_dispatch`：手动选 app / env-only——远程发版、回滚后重推、env 修正的入口。并发串行化（concurrency group），同栈 compose 操作不会打架。

**CI 前置 gate**（run 内）：全仓 `pnpm lint` / `typecheck` / `lint:docs` / 各 app `lint:i18n`+`lint:auth`。auth schema 漂移守卫需直连 dev DB → **不进 CI**，仍由本地 `.husky/pre-push` 兜底。

**schema 变更顺序铁律（CI 时代新增责任）**：先推 dev + prod DB，**再** push 代码——CI 会立刻自动部署代码；CI 无法知道 DB 是否就绪，顺序只能由人保证（漏了 = 新代码读/写不存在的列 → 500）。

**runner 网络差异**：海外 runner 拉 `docker.1ms.run`（国内镜像）不可靠 → base image 已参数化（见下「CI 构建差异」）。跨洋 push（美国 runner → 腾讯 TCR）慢/可能不稳：全量一次可能 20–40+ 分钟；常规单 app 改动只重建/推送一个镜像。

### 本机脚本（manual / 回退）

```bash
./scripts/deploy.sh              # 全量：build + push + VPS deploy
./scripts/deploy.sh <app>        # 单 app：只 build/push/部署该 app（learn-everything | learn-languages | learn-music | learn-sciences | learn-together | cron）
./scripts/deploy.sh --push-only  # 跳过 build，只 push + deploy
./scripts/deploy.sh --vps-only   # 只 pull + restart
./scripts/update-env.sh          # 仅同步 .env + force recreate（~30s，改 runtime secret 用）
```

> **单 app 部署约束**（`./scripts/deploy.sh <app>`，不影响其他项目）：不清 VPS 目录；`.env` 直接覆盖写入目标 app；`docker compose up -d --no-deps <svc>`；smoke 只测目标。**docker-compose.yml 本地与 VPS 不一致时会被拒绝**——compose 变了必须走全量 `./scripts/deploy.sh`。

## 改了什么 → 要做什么

| 改了什么                                                                 | 要做什么                                                                                                                       | 漏了会怎样                            |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| 任何 `apps/*/src/` 或 `packages/*/src/` 代码                             | 本机 `docker compose build` 受影响的所有 app → push TCR → VPS pull + `up -d --force-recreate`                                  | 部署了旧镜像，改动没上线              |
| `apps/<app>/prisma/schema.prisma`                                        | **先** `pnpm db:push-safe`（dev DB）→ **再** SSH VPS `sudo -u postgres psql` 推 prod DB → **然后**部署                         | 新代码读/写不存在的列 → 500           |
| `.env.production` 改运行时 secret（非 NEXT_PUBLIC）                      | `./scripts/update-env.sh`（~30s，仅同步 .env + force recreate）。**不要用** `deploy.sh`——那是 ~3min 全量                       | 容器用的是旧 env 值                   |
| `.env.production` 改 `NEXT_PUBLIC_*`                                     | **必须 rebuild 镜像**（值烘焙进 JS bundle）→ `./scripts/deploy.sh` 全量                                                        | bundle 里是旧 NEXT_PUBLIC 值          |
| `env.ts`（加/删 zod 变量）                                               | 更新所有环境的 `.env` + `.env.production` → `./scripts/deploy.sh` 全量                                                         | boot 时 zod 校验失败 → 容器反复 crash |
| 共享包（design-system / shared-business / auth-tooling / infra-tooling） | **所有消费端**的 Docker 镜像都要重新 build                                                                                     | 消费端用旧共享包，行为不一致          |
| 新增 workspace 包                                                        | **所有 Dockerfile** 的 deps 阶段加 `COPY packages/<new>/package.json`                                                          | `pnpm install --frozen-lockfile` 失败 |
| `docker-compose.yml`                                                     | 全量 `./scripts/deploy.sh` 自动 scp 覆盖 VPS `/opt/lernu.cc/docker-compose.yml`；**单 app 部署会被拒绝**（见「唯一流程」守卫） | VPS 用旧 compose 配置                 |

## Docker build 规则

- **Docker build 时无 DB 连接**。layout.tsx 的 `auth.api.getSession` 必须 try/catch；需 DB 数据的页面加 `export const dynamic = "force-dynamic"`。
- **`pnpm install --frozen-lockfile` 不要加 `--offline`**（Docker cache 可能不完整）。
- **镜像内不带任何 `.env` 文件**：`.env*` 在 `.dockerignore`，secret 只在 VPS 文件系统 + 容器运行时。镜像可外发不可泄密。
- **build 时只暴露 `NEXT_PUBLIC_*`**（必须烘焙进 JS bundle）：`deploy.sh` 在 build 前从所有 `.env.production` 提取 `NEXT_PUBLIC_*` 行到 `/tmp/lernu.cc_additional_contexts/<path>/.env`，`docker-compose.yml` 的 `additional_contexts: env:` 把它喂给 build；Dockerfile builder 阶段 `COPY --from=env .env apps/<app>/.env`，`next build` 自动加载。其他 secret（DB URL / API key / `BETTER_AUTH_SECRET` / `CRON_SECRET` 等）build 时不可见。
- **runner 阶段不 COPY `.env`，CMD 不带 `--env-file=`**。运行时 env 由 `docker-compose.yml` 的 `env_file:` 注入容器环境变量（`process.env.X` 直接可读，不需要 Node `--env-file`）。
- **`additional_contexts` 是 BuildKit 特性**，需 `DOCKER_BUILDKIT=1`（`deploy.sh` 已设；本地手动 `docker compose build` 也要设）。
- **cron sidecar**：不跑 `next build`，但 `docker-compose.yml` 同样配 `additional_contexts: env:`（为未来可能的 `NEXT_PUBLIC_*` 预留）；`cron/entrypoint.sh` 直接从容器环境变量读 `CRON_SECRET`（不再 `source .env.production`）。

## env 文件体系

| 本机文件（git 内）              | VPS 路径（由 `deploy.sh` 自动 scp 同步） | 何时加载                                                                                                                            |
| ------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `apps/<app>/.env`               | —（仅本机 dev）                          | `next dev` 自动加载                                                                                                                 |
| `apps/<app>/.env.production`    | `/opt/lernu.cc/apps/<app>/.env`          | (1) build 时：`deploy.sh` 提取 `NEXT_PUBLIC_*` 到 `additional_contexts` 喂给 `next build`；(2) 运行时：compose `env_file:` 注入容器 |
| `cron/.env.production`          | `/opt/lernu.cc/cron/.env`                | compose `env_file:` 注入容器（`entrypoint.sh` 直接读 `$CRON_SECRET`）                                                               |
| `apps/learn-ai/.env.production` | `/opt/lernu.cc/apps/learn-ai/.env`       | compose `env_file:` 注入容器（Hono 服务运行时 env；tsx 加载 `dotenv/config`）                                                       |

VPS `/opt/lernu.cc/` 由 `deploy.sh` 在**全量**部署时清空（保留 `docker-compose.yml`）后重新同步——只保留 `docker-compose.yml` + 各 `.env`，结构与本机目录镜像一致。**单 app 部署**（`./scripts/deploy.sh <app>`）不清目录，只覆盖写入目标 app 的 `.env`。所有文件都在 git 里（信任私有仓库）。

- **运行时 secret 改值**：编辑本机 `.env.production` → `./scripts/update-env.sh`（无需 rebuild）。
- **改 `NEXT_PUBLIC_*`**：必须 rebuild 镜像（值烘焙进 JS bundle），用 `./scripts/deploy.sh`。

## GitHub-hosted CI 特有（接线 + 长期注意）

- **repo secrets**（Settings → Secrets and variables → Actions）：`TCR_USERNAME` / `TCR_PASSWORD`（runner push 镜像用）；`VPS_SSH_KEY`（专用 ed25519 私钥，公钥已在 VPS `~/.ssh/authorized_keys`；runner 每次写入 `~/.ssh/id_ed25519`）。缺 secret 时 workflow 显式报错，不静默失败。
- **CI build 与本地差异（base image 参数化，真源 = `docker-compose.yml` build args 默认值）**：
  - 本机默认 `docker.1ms.run/library/node:22-slim` / `alpine:3.20`（国内镜像，本地快）。
  - CI 海外 runner export `NODE_BASE_IMAGE=node:22-slim`、`CRON_BASE_IMAGE=alpine:3.20`（Docker Hub 官方，runner 有镜像缓存）；`NPM_REGISTRY` 默认仍是腾讯镜像（海外可达），若变慢可加 export `NPM_REGISTRY=https://registry.npmjs.org`。Dockerfile 的 ARG 默认值与 compose 默认保持一致（standalone build 也能跑）。
- **CI 与 env**：`.env.production` 在 git（信任私有仓库），CI checkout 后行为与本机一致（NEXT_PUBLIC 提取 → build；其余 scp → VPS）。`apps/*/.env`（dev）改动不触发部署。
- **镜像 tag 仍是 git short sha**（`deploy.sh` 在 runner 的 checkout HEAD 处计算）——CI 部署与回滚记录有据可依。
- **runner 是临时机器**：无本地 docker 层缓存，冷构建全量较慢；常规单 app 部署只重建一个镜像，是全 GH-hosted 下的推荐日常路径。

## 部署前必检（CI 自动跑；本机 manual 时自查）

1. CI gate（lint / typecheck / i18n / docs）绿；本机 manual 时本地 `docker compose build` 全通过（不跳过！）
2. schema 变了？dev + prod DB 已更新——**先于 push**（CI 会立刻自动部署代码）
3. 共享包变了？所有消费端都 rebuild 了（CI 判定为全量，覆盖此条）

## smoke test

```bash
# VPS 上 curl 各端口（部署后必跑）
for port in 43220 43221 43222 43223 43224; do
  curl -so /dev/null -w "%{http_code}" http://localhost:$port/; echo
done
curl -so /dev/null -w "%{http_code}" http://localhost:43225/health       # learn-ai（Hono 服务）
curl -so /dev/null -w "%{http_code}" http://localhost:43220/api/auth/get-session  # SSO
docker compose logs cron --tail 5  # cron sweep
```

## rollback

- **CI（默认）**：`git revert <good-sha>` 推 main → workflow 自动全量重建部署（镜像 tag = 新 commit sha，代码回到旧行为）。schema 变更不可自动回滚。
- **本机 manual**：`git reset --hard <good-sha>` → 本机 rebuild → push → VPS pull + recreate。
- **点单回滚**：`workflow_dispatch` 手动选 app（部署当前 main HEAD 对应镜像），适合单个 app 紧急回退。

## CF Tunnel

生产 cloudflared 是 VPS 上的 systemd 服务（remotely-managed，`cloudflared tunnel run --token <JWT>` 模式，ingress 在 CF Dashboard，路由到 VPS loopback）。`docker-compose.yml` 给每个 app 发布 `127.0.0.1:4322N:3000`，systemd cloudflared 打这些 loopback 端口。compose 里**没有** cloudflared 容器服务。整个 stack 共 7 个 service（5 app + learn-ai + cron sidecar）共享 `edge` bridge 网络。

ingress 映射（真源在 CF Dashboard——本表是它的镜像记录，改 Dashboard 后必须同步本表）：

| 域名             | → loopback 端口   | 服务             |
| ---------------- | ----------------- | ---------------- |
| `lernu.cc`       | `127.0.0.1:43220` | learn-everything |
| `lang.lernu.cc`  | `127.0.0.1:43221` | learn-languages  |
| `music.lernu.cc` | `127.0.0.1:43222` | learn-music      |
| `sci.lernu.cc`   | `127.0.0.1:43223` | learn-sciences   |
| `room.lernu.cc`  | `127.0.0.1:43224` | learn-together   |
| —（不路由）      | `127.0.0.1:43225` | learn-ai（内部） |

learn-ai 是内部服务，仅 learn-languages 经 `http://learn-ai:3000` 访问（host 端口 43225 仅为本地 dev 暴露，CF 不路由它）。
