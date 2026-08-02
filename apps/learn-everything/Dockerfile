FROM docker.1ms.run/library/node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="$PNPM_HOME/bin:$PATH" CI=1 DOCKER_BUILDKIT=1
RUN corepack enable
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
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
COPY packages/auth-tooling/package.json ./packages/auth-tooling/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --registry=https://mirrors.cloud.tencent.com/npm/ --ignore-scripts

FROM deps AS builder
COPY . .
# learn-everything env.ts zod requirements — placeholders so parse() succeeds during next build; real values injected via env_file at runtime
ARG DATABASE_URL="postgres://postgres@localhost:5432/learn_languages_dev"
ENV DATABASE_URL=$DATABASE_URL \
    BETTER_AUTH_SECRET=REDACTED
    BETTER_AUTH_URL="https://lernu.cc" \
    NEXT_PUBLIC_BASE_URL="https://lernu.cc" \
    NEXT_PUBLIC_LERNU_ORIGIN="https://lernu.cc" \
    SMTP_HOST="localhost" SMTP_PORT="465" SMTP_SECURE="true" \
    SMTP_USER=REDACTED
    CRON_SECRET=REDACTED
    ADMIN_PASSWORD="build-placeholder" \
    ADMIN_JWT_SECRET="build-placeholder-jwt-secret" \
    NEXT_PUBLIC_POSTHOG_KEY="phc_placeholder" \
    NEXT_PUBLIC_POSTHOG_HOST="https://placeholder.posthog.com"
RUN for d in apps/*/; do mkdir -p "${d}public"; done
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --offline
RUN pnpm -r run postinstall
RUN pnpm --filter learn-everything build

FROM docker.1ms.run/library/node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/.next/static ./apps/learn-everything/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-everything/public ./apps/learn-everything/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/learn-everything/server.js"]
