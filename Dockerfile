# ============================================================
# 单 Dockerfile 多 target：5 个 app 共享 base/deps/builder 层。
# docker-compose.yml 的每个 service 经 build.args.APP 选择目标 app。
# （cron 是独立轻量镜像，见 cron/Dockerfile。）
#
# 注意：Dockerfile 源路径中的 ${APP} 由 BuildKit 展开（已验证）。
#
# NODE_BASE_IMAGE / NPM_REGISTRY 可被 compose build args 覆盖（见 docker-compose.yml
# 的 ${NODE_BASE_IMAGE:-…} 默认值）：本机默认走 docker.1ms.run 国内镜像；
# GitHub-hosted CI（海外 runner）export NODE_BASE_IMAGE=node:22-slim 走 Docker Hub
# 官方镜像（Dockerfile 默认值保持与 compose 默认一致，standalone docker build 也能跑）。
# ============================================================
ARG APP=learn-everything
ARG NODE_BASE_IMAGE=docker.1ms.run/library/node:22-slim

FROM ${NODE_BASE_IMAGE} AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
# pnpm frozen-lockfile 需要所有 workspace 的 package.json（Oracle 关键修复）
ARG NPM_REGISTRY=https://mirrors.cloud.tencent.com/npm/
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/learn-everything/package.json ./apps/learn-everything/package.json
COPY apps/learn-languages/package.json ./apps/learn-languages/package.json
COPY apps/learn-music/package.json ./apps/learn-music/package.json
COPY apps/learn-sciences/package.json ./apps/learn-sciences/package.json
COPY apps/learn-together/package.json ./apps/learn-together/package.json
COPY apps/learn-ai/package.json ./apps/learn-ai/package.json
COPY packages/design-system/package.json ./packages/design-system/package.json
COPY packages/shared-business/package.json ./packages/shared-business/package.json
COPY packages/auth-tooling/package.json ./packages/auth-tooling/package.json
COPY packages/infra-tooling/package.json ./packages/infra-tooling/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --registry=${NPM_REGISTRY} --ignore-scripts

FROM deps AS builder
ARG APP
# NEXT_PUBLIC_* 经 docker-compose additional_contexts（env:）注入；其余 .env* 被
# .dockerignore 挡在镜像外。这里只把 NEXT_PUBLIC 暴露给 next build（必须烘焙进 JS bundle）。
COPY --from=env .env apps/${APP}/.env
COPY . .
RUN for d in apps/*/; do mkdir -p "${d}public"; done
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
# Prisma 7 在 prisma generate（postinstall）阶段也要 DATABASE_URL 才能加载 config，
# 不连接 DB，用占位 URL 即可。learn-music / learn-sciences 无 postinstall（无 prisma）。
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
RUN if grep -q '"postinstall"' "apps/${APP}/package.json"; then pnpm --filter "${APP}" run postinstall; fi
RUN pnpm --filter "${APP}" build
# Next.js standalone 把 builder 阶段的 .env 也 trace 进了输出（即使内容只是
# NEXT_PUBLIC_*，也已烘焙进 JS bundle）。runner 不需要这个文件——runtime env 由
# docker-compose env_file: 注入——所以 build 后立刻删，确保最终镜像零 .env 文件。
RUN rm -f "apps/${APP}/.next/standalone/apps/${APP}/.env" \
       "apps/${APP}/.next/standalone/apps/${APP}/.env.production"

FROM base AS runner
ARG APP
ENV APP_NAME=${APP} NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/${APP}/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/${APP}/.next/static ./apps/${APP}/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/${APP}/public ./apps/${APP}/public
# runner 不带 .env：运行时 secret 由 docker-compose env_file: 注入容器环境
USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "node apps/$APP_NAME/server.js"]
