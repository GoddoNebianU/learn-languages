# 部署运维手册（DEPLOYMENT）

生命周期: 长期

唯一真源：本机 build → push TCR → VPS pull → restart。VPS 2c2g，**绝不在 VPS 上编译**（OOM → SSH 不可达）。

## 唯一流程

```bash
./scripts/deploy.sh              # build + push + VPS deploy
./scripts/deploy.sh --push-only  # 跳过 build，只 push + deploy
./scripts/deploy.sh --vps-only   # 只 pull + restart
./scripts/deploy.sh --env-only   # 仅同步 .env + force recreate（改 runtime secret 用）
```

整个 stack 只有一个 service：`server`（`registry.example.com/lernu/server`）。镜像内含 Hono 后端与三个 Vite 产物，`WEB_ROOT=/app/web` 提供静态文件。

## 改了什么 → 要做什么

| 改了什么                                | 要做什么                                                        | 漏了会怎样           |
| --------------------------------------- | --------------------------------------------------------------- | -------------------- |
| `apps/server/src/` 或 `apps/web-*/src/` | `./scripts/deploy.sh`                                           | 部署旧镜像           |
| Prisma schema                           | 先 `bun run db:push-safe`（dev）→ VPS Postgres 推 prod → deploy | 新代码读写不存在的列 |
| `.env.production` 运行时 secret         | `./scripts/deploy.sh --env-only`                                | 容器用旧值           |
| `VITE_*`（构建期写入 bundle）           | 必须 rebuild → `./scripts/deploy.sh`                            | bundle 内是旧值      |
| `apps/server/src/env.ts` 增删变量       | 更新所有 `.env` / `.env.production` → deploy                    | boot 时 zod 校验失败 |
| `packages/*`                            | 全部重建（单镜像天然覆盖）                                      | —                    |

## Docker build 规则

- **build 时无 DB 连接**：`DATABASE_URL` 用占位符，只为 `prisma generate`。
- **镜像内不带 `.env`**：`.env*` 在 `.dockerignore`，secret 只在 VPS 文件系统 + 容器运行时。
- **只有 `VITE_*` 需要构建期注入**；三个 SPA 走同源 `/api`，默认无需注入。
- **运行时 env** 由 compose `env_file: apps/server/.env` 注入；Bun 直接读 `Bun.env`。
- **构建阶段**：`bun install --frozen-lockfile` → `bun run db:generate` → 三个 `bun run --filter @lernu/web-* build`。

## env 文件体系

| 本机文件                           | VPS 路径                         | 何时加载                          |
| ---------------------------------- | -------------------------------- | --------------------------------- |
| `apps/server` 的 `.env`            | —（仅本机 dev）                  | `bun run dev:*` 自动加载          |
| `apps/server` 的 `.env.production` | `/opt/lernu.cc/apps/server/.env` | 容器运行时（compose `env_file:`） |

`deploy.sh` 全量部署时清空 `/opt/lernu.cc`（保留 `docker-compose.yml`）后同步 `docker-compose.yml` + 各 `.env`。

## smoke test

```bash
curl -so /dev/null -w "%{http_code}\n" http://localhost:43220/healthz
curl -so /dev/null -w "%{http_code}\n" -H "Host: lernu.cc"      http://localhost:43220/api/health
curl -so /dev/null -w "%{http_code}\n" -H "Host: lang.lernu.cc" http://localhost:43220/api/lang/health
curl -so /dev/null -w "%{http_code}\n" -H "Host: music.lernu.cc" http://localhost:43220/api/health
curl -so /dev/null -w "%{http_code}\n" -H "Host: lernu.cc"      http://localhost:43220/api/auth/ok
```

## rollback

`git checkout <good-sha>` → 本机 rebuild → push → VPS pull + recreate。schema 变更不可自动回滚。

## CF Tunnel

生产 cloudflared 是 VPS 上的 systemd 服务（remotely-managed，ingress 在 CF Dashboard）。三个子域按 host 路由到三个 loopback 端口（同一容器，靠 Host 分流）：

| 域名             | → loopback 端口   | 服务                 |
| ---------------- | ----------------- | -------------------- |
| `lernu.cc`       | `127.0.0.1:43220` | server（lernu host） |
| `lang.lernu.cc`  | `127.0.0.1:43221` | server（lang host）  |
| `music.lernu.cc` | `127.0.0.1:43222` | server（music host） |

compose 里没有 cloudflared 容器；stack 只有 `server` 一个 service。

## 数据库

单 Postgres database `lernu`，三个 schema：

| schema            | 拥有者                         | 说明                                       |
| ----------------- | ------------------------------ | ------------------------------------------ |
| `auth`            | `apps/server/prisma/auth`      | better-auth 身份模型 + AuthEvent           |
| `learn-languages` | `apps/server/prisma/languages` | 业务表；只读镜像 auth identity 列          |
| `learn-ai`        | `apps/server/prisma/ai`        | AI 缓存 + 调用审计                         |
| `public`          | Prisma enum                    | `Visibility` / `CardType` / `LessonStatus` |

`bun run lint:auth-schema-drift` 在 push 前校验 auth 与 languages 镜像的 identity 列。
