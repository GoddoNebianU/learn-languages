# lernu.cc · 学一切

Monorepo for the **lernu.cc** family of learning apps (brand「学一切」/「Learn Everything」). One git repo, one `docker compose up`, one Cloudflare Tunnel — 5 Next.js apps + 3 shared packages.

```
lernu.cc/
├── apps/
│   ├── learn-everything/   # lernu.cc        — portal + central auth host
│   ├── learn-languages/    # lang.lernu.cc   — AI translation / dictionary / TTS / courses
│   ├── learn-music/        # music.lernu.cc  — ear training + pitch detection
│   ├── learn-sciences/     # sci.lernu.cc    — exam syllabus + formulas (PWA)
│   └── learn-together/     # room.lernu.cc — collaborative study rooms
└── packages/
    ├── design-system/      # @goddonebianu/design-system — pure UI primitives
    ├── shared-business/    # @lernu/shared-business — i18n/auth-aware shared components
    └── auth-tooling/       # @lernu/auth-tooling — SSO factory + drift guard
```

## What is this

Five independent learning products sharing one account system (cross-subdomain SSO), one design language, and one deployment topology. learn-everything is the root portal + the only auth-schema owner; the other four are auth consumers (or have no auth at all). The full architecture, contracts, and per-project rules live in [`AGENTS.md`](./AGENTS.md) — that is the constitution; this README is just the quickstart.

## Requirements

- **Node.js 22** (LTS)
- **pnpm 11** — auto-pinned via corepack (see `package.json#packageManager`)
- **Docker** + the **docker compose** plugin (for deployment only; not needed for local dev)

## Install

```bash
corepack enable
pnpm install
```

This is a pnpm workspace (`pnpm-workspace.yaml`); one install wires up all apps + all 3 packages. Workspace packages (`@goddonebianu/design-system`, `@lernu/shared-business`, `@lernu/auth-tooling`) resolve via symlinks — no registry auth, no git URL.

## Develop

Each app runs its own Next.js dev server on a dedicated port (43220–43224). From the repo root:

```bash
pnpm dev:learn-everything   # lernu.cc portal + auth host
pnpm dev:learn-languages    # lang.lernu.cc
pnpm dev:learn-music        # music.lernu.cc
pnpm dev:learn-sciences     # sci.lernu.cc
pnpm dev:learn-together     # room.lernu.cc
```

Auth consumers (learn-languages, learn-together) redirect login to the learn-everything host — for local cross-app SSO, run `pnpm dev:learn-everything` alongside the consumer and point `NEXT_PUBLIC_LERNU_ORIGIN` at it. See each app's `AGENTS.md` for app-specific dev setup.

## Build all

```bash
pnpm build          # pnpm -r --filter='./apps/*' build
```

Build a single app: `pnpm --filter <app> build`.

## Lint / typecheck

```bash
pnpm lint           # all apps
pnpm typecheck      # all apps
pnpm lint:auth-schema-drift   # auth mirror drift guard (host + 2 consumers)
```

Per-app chains (with their own `lint:auth`, `lint:i18n`, `lint:max-lines`, etc.) are documented in each app's `AGENTS.md`.

## Deploy

Deployment is **Docker compose + Cloudflare Tunnel** — see [`AGENTS.md`](./AGENTS.md) for the full runbook (one-time tunnel setup, secrets, external Postgres, smoke test, update, rollback).

```bash
docker compose build && docker compose up -d
```

The compose stack runs 6 services on a shared `edge` bridge network (5 apps + cron sidecar). Each app publishes `127.0.0.1:4322N:3000` to the VPS loopback; the public entry is a **systemd `cloudflared`** running on the VPS (remotely-managed via `--token`, ingress configured in the Cloudflare Dashboard) that routes the public hostnames to those loopback ports. There is **no** cloudflared container in the compose file.

## Learn more

- [`AGENTS.md`](./AGENTS.md) — monorepo constitution + deployment runbook (topology, cross-project contracts, SSO, CF Tunnel, update/rollback).
- [`apps/<app>/AGENTS.md`](./apps/) — per-project rules (business logic, schema, i18n, anti-patterns).
