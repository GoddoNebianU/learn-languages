# ============================================================
# 单一 Bun 镜像：Hono 后端 + 三个 Vite 前端产物，按 Host 分流。
# 构建全程在本地完成；VPS 只拉取镜像运行。
# ============================================================
FROM docker.1ms.run/oven/bun:1.4.5-slim AS base
ENV CI=1
WORKDIR /app
RUN sed -i 's|http://deb.debian.org|http://mirrors.aliyun.com|' /etc/apt/sources.list.d/debian.sources \
 && apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json bun.lock ./
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web-lernu/package.json ./apps/web-lernu/package.json
COPY apps/web-lang/package.json ./apps/web-lang/package.json
COPY apps/web-music/package.json ./apps/web-music/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/design-system/package.json ./packages/design-system/package.json
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM deps AS builder
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
COPY . .
RUN cd apps/server && bun run db:generate
RUN bun run --filter @lernu/web-lernu build \
 && bun run --filter @lernu/web-music build \
 && bun run --filter @lernu/web-lang build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 WEB_ROOT=/app/web
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/apps/server ./apps/server
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/web-lernu/dist ./web/lernu
COPY --from=builder /app/apps/web-lang/dist ./web/lang
COPY --from=builder /app/apps/web-music/dist ./web/music
USER bun
EXPOSE 3000
CMD ["bun", "apps/server/src/index.ts"]
