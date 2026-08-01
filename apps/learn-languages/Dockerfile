# syntax=docker/dockerfile:1.7
FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
# ALL workspace package.jsons required for pnpm frozen-lockfile (Oracle critical fix)
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/learn-everything/package.json ./apps/learn-everything/package.json
COPY apps/learn-languages/package.json ./apps/learn-languages/package.json
COPY apps/learn-music/package.json ./apps/learn-music/package.json
COPY apps/learn-sciences/package.json ./apps/learn-sciences/package.json
COPY apps/learn-together/package.json ./apps/learn-together/package.json
COPY packages/design-system/package.json ./packages/design-system/package.json
COPY packages/shared-business/package.json ./packages/shared-business/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS builder
COPY . .
# Build-time env (Oracle round-2): zod validation + NEXT_PUBLIC inlining
ENV DATABASE_URL="postgresql://build-placeholder" \
    BETTER_AUTH_SECRET=REDACTED
    BETTER_AUTH_URL="https://lang.lernu.cc" \
    NEXT_PUBLIC_BASE_URL="https://lang.lernu.cc" \
    NEXT_PUBLIC_LERNU_ORIGIN="https://lernu.cc"
RUN pnpm --filter learn-languages build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/.next/static ./apps/learn-languages/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/public ./apps/learn-languages/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/learn-languages/server.js"]
