# ============================================================
# learn-ai — Hono AI 网关服务（独立 Dockerfile；context 为仓库根）
# 部署依赖 pnpm-workspace.yaml 的 injectWorkspacePackages: true
# （pnpm deploy 官方要求；见 https://pnpm.io/cli/deploy）。
# ============================================================
FROM docker.1ms.run/library/node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS builder
# pnpm frozen-lockfile 需要所有 workspace 的 package.json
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
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --registry=https://mirrors.cloud.tencent.com/npm/ --ignore-scripts
COPY . .
# 同根 Dockerfile：install 触发全 workspace postinstall（三个 Prisma app 的
# prisma generate 硬失败），占位 DATABASE_URL 必须在 install 之前。
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter learn-ai exec prisma generate
RUN pnpm --filter learn-ai typecheck
# 非 legacy deploy：生成隔离 node_modules（workspace 依赖注入复制，可独立运行）
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter learn-ai --prod deploy /out

FROM base AS runner
ENV NODE_ENV=production PORT=3000
COPY --from=builder /out /out
WORKDIR /out
EXPOSE 3000
CMD ["sh", "-c", "./node_modules/.bin/tsx src/index.ts"]
