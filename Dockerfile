# ============================================================
# Single Bun image: Hono backend + web-lang Vite build.
# Build locally, run the resulting image anywhere.
# ============================================================
FROM oven/bun:1.4.5-slim AS base
ENV CI=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json bun.lock ./
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web-lang/package.json ./apps/web-lang/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/design-system/package.json ./packages/design-system/package.json
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM deps AS builder
# Placeholder only: `prisma generate` does not connect to a database.
ENV DATABASE_URL=postgresql://prisma-generate:prisma-generate@localhost:5432/prisma-generate
COPY . .
RUN cd apps/server && bun run db:generate
RUN bun run --filter @lernu/web-lang build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 WEB_ROOT=/app/web
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/apps/server ./apps/server
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/web-lang/dist ./web
USER bun
EXPOSE 3000
CMD ["bun", "apps/server/src/index.ts"]
