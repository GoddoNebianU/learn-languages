FROM docker.1ms.run/library/node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
# pnpm frozen-lockfile 需要所有 workspace 的 package.json（Oracle 关键修复）
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/learn-everything/package.json ./apps/learn-everything/package.json
COPY apps/learn-languages/package.json ./apps/learn-languages/package.json
COPY apps/learn-music/package.json ./apps/learn-music/package.json
COPY apps/learn-sciences/package.json ./apps/learn-sciences/package.json
COPY apps/learn-together/package.json ./apps/learn-together/package.json
COPY packages/design-system/package.json ./packages/design-system/package.json
COPY packages/shared-business/package.json ./packages/shared-business/package.json
COPY packages/auth-tooling/package.json ./packages/auth-tooling/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --registry=https://mirrors.cloud.tencent.com/npm/ --ignore-scripts

FROM deps AS builder
COPY . .
# NEXT_PUBLIC_* 经 docker-compose additional_contexts（env:）注入；其余 .env* 被
# .dockerignore 挡在镜像外。这里只把 NEXT_PUBLIC 暴露给 next build（必须烘焙进 JS bundle）。
COPY --from=env .env apps/learn-everything/.env
RUN for d in apps/*/; do mkdir -p "${d}public"; done
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
# Prisma 7 在 prisma generate（postinstall）阶段也要 DATABASE_URL 才能加载 config，
# 不连接 DB，用占位 URL 即可。runner 不继承 builder 的 ENV，runtime 由 env_file 注入真值。
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
RUN pnpm --filter learn-everything run postinstall
RUN pnpm --filter learn-everything build
# Next.js standalone 把 builder 阶段的 .env 也 trace 进了输出（即使内容只是
# NEXT_PUBLIC_*，也已烘焙进 JS bundle）。runner 不需要这个文件——runtime env 由
# docker-compose env_file: 注入——所以 build 后立刻删，确保最终镜像零 .env 文件。
RUN rm -f apps/learn-everything/.next/standalone/apps/learn-everything/.env \
       apps/learn-everything/.next/standalone/apps/learn-everything/.env.production

FROM docker.1ms.run/library/node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/.next/static ./apps/learn-everything/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/public ./apps/learn-everything/public
# runner 不带 .env：运行时 secret 由 docker-compose env_file: 注入容器环境
USER nextjs
EXPOSE 3000
CMD ["node", "apps/learn-everything/server.js"]
