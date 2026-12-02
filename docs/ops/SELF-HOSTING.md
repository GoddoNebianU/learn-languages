# Self-hosting Learn Languages

生命周期: 长期

本文件描述通用自托管流程。具体 VPS、域名、镜像仓库、Tunnel 凭据属于部署环境，不能写进仓库。

## 组件

- `apps/server`：Bun + Hono，认证 / 语言 API / AI / SPA 静态文件
- `apps/web-lang`：Vite 构建的 SPA，产物由 server 通过 `WEB_ROOT` 提供
- PostgreSQL：`auth`、`languages`、`ai` 三个 schema

## Docker Compose

```bash
cp apps/server/.env.example apps/server/.env
# 填写 DATABASE_URL、BETTER_AUTH_URL、BETTER_AUTH_SECRET、SMTP_*、LLM_API_KEY、TTS_API_KEY
docker compose up -d --build
```

`docker-compose.yml` 默认把容器 `3000` 映射到宿主 `${PORT:-43220}`。把反向代理（Nginx / Caddy / Cloudflare Tunnel 等）指向该端口，并把 `BETTER_AUTH_URL` 设为用户实际访问的公开 origin。

## 数据库

```bash
cd apps/server
bun run db:generate
bun run db:push-safe
```

生产库只需在第 4 步通过环境变量提供 `DATABASE_URL`；不要提交任何 `.env`。

## 构建期变量

`VITE_*` 在构建时写入前端 bundle。大多数部署保持默认（同源）；若 API 在不同 origin，设置 `VITE_BETTER_AUTH_URL` 后重新构建。

## 反向代理要点

- 把 `X-Forwarded-Proto` 透传给 server；生产环境会据此把 HTTP 308 到 HTTPS。
- 所有路径（包括 `/api/*`）都转到同一个容器端口。
- session cookie 是 host-only：公开 origin 必须是唯一入口，不要在同站点的多个域名间混用登录。
