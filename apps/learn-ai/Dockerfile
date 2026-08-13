# ============================================================
# learn-ai — Hono AI 网关服务（独立 Dockerfile；context 为仓库根）
# 与根 Dockerfile 共享 deps 模式，但 runner 是 node + tsx（非 Next standalone）。
# ============================================================
FROM docker.1ms.run/library/node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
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

FROM deps AS builder
COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
RUN pnpm --filter learn-ai run postinstall
RUN pnpm --filter learn-ai typecheck

FROM base AS runner
ENV NODE_ENV=production PORT=3000
# pnpm deploy：产物 = learn-ai 应用目录 + prod 依赖（含 workspace 包与 tsx 运行时）
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter learn-ai deploy --prod /out
WORKDIR /out
# 源码（deploy 默认含 src/prisma/generated，此处显式兜底）
COPY --from=builder /app/apps/learn-ai/src ./src
COPY --from=builder /app/apps/learn-ai/prisma ./prisma
COPY --from=builder /app/apps/learn-ai/prisma.config.ts ./
EXPOSE 3000
CMD ["sh", "-c", "./node_modules/.bin/tsx src/index.ts"]
