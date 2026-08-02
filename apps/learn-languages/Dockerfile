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
# Build-time ENV placeholders — real values injected at runtime via docker-compose
# env_file. These exist solely so t3-env createEnv() parse doesn't crash during
# `next build`. NEXT_PUBLIC_* are ARG-overridable (baked into the client bundle
# at build time); server values are dev-defaults overwritten at runtime.
ARG NEXT_PUBLIC_BASE_URL="http://lang.dev.lernu.cc:43221"
ARG NEXT_PUBLIC_LERNU_ORIGIN="http://dev.lernu.cc:43220"
ARG NEXT_PUBLIC_POSTHOG_KEY=""
ARG NEXT_PUBLIC_POSTHOG_HOST="https://app.posthog.com"
ENV DATABASE_URL="postgres://postgres@localhost:5432/learn_languages_dev" \
    BETTER_AUTH_SECRET=REDACTED
    BETTER_AUTH_URL="http://lang.dev.lernu.cc:43221" \
    NODE_ENV="development" \
    ENABLE_SIGNUP="true" \
    ENABLE_USER_PROFILE="true" \
    ENABLE_SOCIAL="true" \
    ENABLE_EMAIL="true" \
    LLM_API_KEY=REDACTED
    LLM_API_URL="https://api.deepseek.com" \
    LLM_MODEL_NAME="deepseek-chat" \
    TTS_API_KEY=REDACTED
    RATE_LIMIT_DAILY_LIMIT="3000" \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_LERNU_ORIGIN=$NEXT_PUBLIC_LERNU_ORIGIN \
    NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST
RUN for d in apps/*/; do mkdir -p "${d}public"; done
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --offline
RUN pnpm -r run postinstall
RUN pnpm --filter learn-languages build

FROM docker.1ms.run/library/node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/.next/static ./apps/learn-languages/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/learn-languages/public ./apps/learn-languages/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/learn-languages/server.js"]
