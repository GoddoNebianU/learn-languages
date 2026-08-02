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
# learn-together env.ts zod requirements — placeholders so parse() succeeds during next build.
# These ENV vars exist ONLY in this builder stage; the runner stage below starts from a fresh
# image and does NOT inherit them. Server-side secrets (DATABASE_URL, BETTER_AUTH_SECRET,
# CRON_SECRET) MUST be injected via env_file at runtime (docker-compose `env_file:`).
# If env_file omits CRON_SECRET in production, t3-env's createFinalSchema fails boot loudly
# (rather than silently running with a wrong secret that 401s every cron sweep).
# SMTP_* / ADMIN_* are intentionally absent — learn-together's env.ts does not validate them
# (they were copied from learn-everything's pattern but are unused here).
ARG DATABASE_URL="postgres://postgres@localhost:5432/learn_languages_dev"
ARG NEXT_PUBLIC_BASE_URL="https://room.lernu.cc"
ARG NEXT_PUBLIC_LERNU_ORIGIN="https://lernu.cc"
ENV DATABASE_URL=$DATABASE_URL \
    BETTER_AUTH_SECRET=REDACTED
    BETTER_AUTH_URL="https://room.lernu.cc" \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_LERNU_ORIGIN=$NEXT_PUBLIC_LERNU_ORIGIN \
    CRON_SECRET=REDACTED
    NEXT_PUBLIC_POSTHOG_KEY="phc_placeholder" \
    NEXT_PUBLIC_POSTHOG_HOST="https://placeholder.posthog.com"
RUN for d in apps/*/; do mkdir -p "${d}public"; done
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --offline
RUN pnpm -r run postinstall
RUN pnpm --filter learn-together build

FROM docker.1ms.run/library/node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-together/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-together/.next/static ./apps/learn-together/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-together/public ./apps/learn-together/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/learn-together/server.js"]
