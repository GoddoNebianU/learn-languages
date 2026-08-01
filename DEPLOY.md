# DEPLOY.md — lernu.cc deployment runbook

Operator-facing runbook for deploying the lernu.cc monorepo (5 Next.js apps + cloudflared + cron sidecar) on a single Docker host fronted by a Cloudflare Tunnel. The architecture and topology live in [`AGENTS.md`](./AGENTS.md) (「部署拓扑」); this file is the step-by-step.

> **Canonical subdomains** (do not improvise): `lernu.cc` · `lang.lernu.cc` · `music.lernu.cc` · `sci.lernu.cc` · `room.lernu.cc`. The study-room app's subdomain is `room.lernu.cc` (an older name is deprecated).

---

## 0. Prerequisites

On the Docker host:

- **Docker Engine** with the **docker compose plugin** (`docker compose version` prints v2+).
- A **Cloudflare account** with the **`lernu.cc` zone active** (zone already added to CF, nameservers delegated, DNS resolves).
- **External PostgreSQL** (dev + prod can be the same instance). The compose stack ships **no** database service — every app points at this Postgres via its own `DATABASE_URL`.
- Outbound HTTPS to `registry-1.docker.io` (image pulls), `cloudflare.com` (tunnel), and your Postgres host.

On the operator workstation (only for the one-time tunnel setup in §1):

- `docker` (we run `cloudflared` via its official container so no host install is needed).

---

## 1. One-time Cloudflare Tunnel setup (MANUAL — requires browser login)

This is the **only manual step**. It needs interactive Cloudflare account auth, so it cannot be scripted into `docker compose up`. Do it once per environment.

All commands mount the repo's `cloudflared/` dir as the connector's config home, so credentials land directly where the compose stack expects them (and stay gitignored).

```bash
cd /path/to/lernu.cc

# (a) Authenticate cloudflared to your CF account. Opens a browser; on success
#     writes cloudflared/cert.pem (origin cert — gitignored).
docker run --rm -it -v "$(pwd)/cloudflared:/root/.cloudflared" cloudflare/cloudflared:latest tunnel login

# (b) Create the tunnel named "lernu.cc". Writes cloudflared/<TUNNEL-UUID>.json
#     (credentials file — gitignored). Note the UUID it prints.
docker run --rm -v "$(pwd)/cloudflared:/root/.cloudflared" cloudflare/cloudflared:latest tunnel create lernu.cc

# (c) Route DNS for each of the 5 hostnames. Creates a CNAME
#     <hostname> -> <TUNNEL-UUID>.cfargotunnel.com. Run once per hostname.
for host in lernu.cc lang.lernu.cc music.lernu.cc sci.lernu.cc room.lernu.cc; do
  docker run --rm -v "$(pwd)/cloudflared:/root/.cloudflared" cloudflare/cloudflared:latest \
    tunnel route dns lernu.cc "$host"
done

# (d) Edit cloudflared/config.yml and replace BOTH occurrences of <TUNNEL-UUID>
#     with the UUID printed in step (b):
#       tunnel: <TUNNEL-UUID>
#       credentials-file: /etc/cloudflared/<TUNNEL-UUID>.json
$EDITOR cloudflared/config.yml
```

Verify:

```bash
# Credentials + config present, secrets gitignored
ls cloudflared/<TUNNEL-UUID>.json cloudflared/cert.pem cloudflared/config.yml
git check-ignore cloudflared/<TUNNEL-UUID>.json   # -> path printed (ignored)

# Tunnel listed and active
docker run --rm -v "$(pwd)/cloudflared:/root/.cloudflared" cloudflare/cloudflared:latest tunnel list

# DNS propagated (CNAME -> <UUID>.cfargotunnel.com)
dig lernu.cc +short
```

Common failures:

- `An A, AAAA, or CNAME record with that host already exists` → add `--overwrite-dns` to `tunnel route dns`.
- Tunnel name `lernu.cc` already taken → pick a unique name, update `config.yml`'s `tunnel:` line.
- Rollback / teardown: `cloudflared tunnel delete lernu.cc` (cleans the tunnel; the DNS CNAMEs remain until deleted manually in the CF dashboard).

---

## 2. Secrets — per-app `.env` files

Each compose service reads its own `env_file` (see `docker-compose.yml`). Provision them from the examples. **Never commit real secrets** — all `.env` (without `.example`) are gitignored.

```bash
cd /path/to/lernu.cc

cp apps/learn-everything/.env.example  apps/learn-everything/.env
cp apps/learn-languages/.env.example   apps/learn-languages/.env
cp apps/learn-music/.env.example       apps/learn-music/.env        # if absent, create with NEXT_PUBLIC_BASE_URL
cp apps/learn-sciences/.env.example    apps/learn-sciences/.env     # if absent, create with NEXT_PUBLIC_BASE_URL
cp apps/learn-together/.env.example    apps/learn-together/.env
cp cron/.env.example                   cron/.env
```

Then edit each file and fill in real values. Generate secrets with:

```bash
openssl rand -hex 32
```

The root [`.env.example`](./.env.example) is an index: it lists which env file each app reads and flags the cross-app invariants. The actual keys (unprefixed: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `SMTP_HOST`, ...) live in each `apps/<app>/.env.example`. Copy those files verbatim, then fill in real values.

### CRITICAL cross-app invariants (silent breakage if violated)

1. **`BETTER_AUTH_SECRET` MUST be IDENTICAL** across `apps/learn-everything/.env`, `apps/learn-languages/.env`, and `apps/learn-together/.env`. Better-auth signs session tokens with this HMAC key; if any one differs, tokens issued by the SSO host fail to parse on the consumers → users appear logged-out on subdomains with no error message. Generate **one** value and paste it into all three files.

2. **`CRON_SECRET` MUST match** between `cron/.env` and `apps/learn-together/.env`. The cron sidecar sends `Authorization: Bearer <CRON_SECRET>`; the `/api/cron/sweep` route in learn-together refuses to run unless the header matches. Mismatch → the auto-0 fallback + empty-room dissolution silently stops running. Generate **one** value and paste it into both files. The cron container's entrypoint also enforces that the value is **alphanumeric only** (`[A-Za-z0-9]`) — `openssl rand -hex 32` satisfies this; do not include symbols.

---

## 3. External Postgres (3 schemas)

The three apps that need persistence share **one** Postgres instance, holding three schemas:

| Schema            | Owner (DDL pusher)      | Contents                                                             |
| ----------------- | ----------------------- | -------------------------------------------------------------------- |
| `auth`            | learn-everything (host) | better-auth identity (User/Session/Account/Verification) + AuthEvent |
| `learn-languages` | learn-languages         | learn-languages business tables + `user_profile`                     |
| `learn-together`  | learn-together          | rooms / room_memberships / chat_messages / checkins                  |

Set `DATABASE_URL` in `apps/learn-everything/.env`, `apps/learn-languages/.env`, `apps/learn-together/.env` to point at the same Postgres (the same connection string is fine — Prisma scopes by `schemas = [...]` per app).

Push schemas from the repo root (per environment — repeat for dev + prod DBs):

```bash
pnpm --filter learn-everything db:push-safe    # pushes auth schema (host)
pnpm --filter learn-languages  db:push-safe    # pushes learn-languages schema (consumer; auth mirror is read-only)
pnpm --filter learn-together   db:push-safe    # pushes learn-together schema (consumer; auth mirror is read-only)
```

`db:push-safe` = `lint:auth-schema-drift && prisma db push` on the two consumers — the drift guard runs first and refuses to push if the local auth mirror diverges from the DB (prevents the "AuthEvent silently dropped" class of incident). learn-music and learn-sciences have no database.

---

## 4. Build + run

```bash
cd /path/to/lernu.cc
docker compose build         # builds 6 images: 5 apps + cron sidecar (cloudflared is a pulled image)
docker compose up -d         # start all 7 services on the shared edge bridge network
docker compose ps            # all 7 should be Up
```

First build is slow (pnpm install per app + `next build`). Subsequent builds reuse BuildKit layer cache (`--mount=type=cache,id=pnpm,...`). learn-languages is the heaviest (AI deps + Prisma client).

If `docker compose up` fails immediately on `cron` with `env file ... not found`, you skipped §2 — every `env_file` entry must exist as a real file.

### `NEXT_PUBLIC_*` build-args (baked at build time)

Next.js bakes `NEXT_PUBLIC_*` variables into the client bundle at **build** time. Runtime `env_file` values cannot override them later. Each auth app's `Dockerfile` declares `ARG NEXT_PUBLIC_*` (with dev defaults so `next build` does not crash on missing vars), and `docker-compose.yml`'s `build.args` maps operator-shell vars onto them.

For **learn-languages**, `docker-compose.yml` reads these from the operator's shell:

| compose build-arg          | operator shell var                         | default if unset          |
| -------------------------- | ------------------------------------------ | ------------------------- |
| `NEXT_PUBLIC_BASE_URL`     | `LEARN_LANGUAGES_NEXT_PUBLIC_BASE_URL`     | `https://lang.lernu.cc`   |
| `NEXT_PUBLIC_LERNU_ORIGIN` | `LEARN_LANGUAGES_NEXT_PUBLIC_LERNU_ORIGIN` | `https://lernu.cc`        |
| `NEXT_PUBLIC_POSTHOG_KEY`  | `LEARN_LANGUAGES_NEXT_PUBLIC_POSTHOG_KEY`  | (empty, analytics off)    |
| `NEXT_PUBLIC_POSTHOG_HOST` | `LEARN_LANGUAGES_NEXT_PUBLIC_POSTHOG_HOST` | `https://app.posthog.com` |

**Production builds need no action.** If the operator shell does not export these vars, compose falls back to the production defaults above. For a non-default build (staging, custom domain), export before `docker compose build`:

```bash
export LEARN_LANGUAGES_NEXT_PUBLIC_BASE_URL=https://lang-staging.lernu.cc
docker compose build learn-languages
```

Server-side env (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `LLM_API_KEY`, ...) is **not** baked. It is injected at runtime via `env_file: [apps/<app>/.env]` (see §2). Changing a server-side value only needs an `.env` edit plus `docker compose up -d <service>`; changing a `NEXT_PUBLIC_*` value requires a rebuild.

---

## 5. Local dev cookie note (clear stale cookies once)

`useSecureCookies` is pinned to `NODE_ENV === "production"` on **all three auth apps** (host learn-everything + consumers learn-languages / learn-together). Effect:

- **In production** (`NODE_ENV=production` in the container): the session cookie carries the `__Secure-` prefix and the `Secure` attribute, set on the `.lernu.cc` parent domain → works across all subdomains.
- **In dev** (`NODE_ENV` is anything else): the cookie **omits** `__Secure-` and is set without `Secure`, so it survives plain-HTTP localhost. The three apps stay symmetric — the cookie name is identical across host + consumers within one environment.

If a developer has stale cookies from the pre-pin era (when the host derived the prefix from `BETTER_AUTH_URL`'s protocol), clear them once per browser: DevTools → Application → Cookies → `lernu.cc` and subdomains → delete all `__Secure-` / non-prefixed session cookies. After that, log in once at `lernu.cc/login` and the fresh symmetric cookie propagates.

---

## 6. Smoke test

Apps expose **no host ports** — the tunnel is the only external entry. So smoke tests run either in-network (via `docker compose exec`) or through the tunnel.

In-network (no DNS / TLS dependence — proves the containers serve):

```bash
for app in learn-everything learn-languages learn-music learn-sciences learn-together; do
  echo "=== $app ==="
  docker compose exec "$app" wget -qO- http://localhost:3000/ | head -1
done
```

Each line should print the start of an HTML document (not a connection error).

Through the tunnel (proves DNS + ingress + TLS end-to-end):

```bash
for host in lernu.cc lang.lernu.cc music.lernu.cc sci.lernu.cc room.lernu.cc; do
  echo "=== https://$host ==="
  curl -sk -o /dev/null -w "%{http_code}\n" "https://$host"
done
# expect: 200 for each
```

SSO roundtrip (proves the cross-subdomain cookie):

1. Visit `https://lernu.cc/login?redirect=https://room.lernu.cc/`.
2. Log in (or sign up).
3. You should land on `https://room.lernu.cc/` **already authenticated** — no second login prompt. The `.lernu.cc` cookie set by the host is readable by the consumer.

Cron (proves the sidecar is firing + `CRON_SECRET` matches):

```bash
docker compose logs cron --tail 50
# expect: a line per minute, each an HTTP hit to /api/cron/sweep.
# Success looks like curl writing the JSON response; the sweep route returns
# {ok:true, stats:{...}} on 200.
```

If the cron log shows HTTP 401 / 503: the `CRON_SECRET` in `cron/.env` does not match `apps/learn-together/.env` (or is unset on learn-together) — fix per §2 and `docker compose up -d cron learn-together`.

---

## 7. Updating

```bash
cd /path/to/lernu.cc
git pull
docker compose build         # only changed layers rebuild
docker compose up -d         # recreates changed containers
```

Schema changes: after pulling, run the affected app's `pnpm --filter <app> db:push-safe` against the target DB (dev/prod), then rebuild.

Secret changes (e.g. rotating `BETTER_AUTH_SECRET`): edit the `.env` file(s), then `docker compose up -d <services>` so they pick up the new env. Remember the §2 invariants — rotate the value in **all three** auth apps together.

---

## 8. Rollback

Code: `git reset --hard <good-sha> && docker compose build && docker compose up -d`.

A pre-migration full backup was taken at `~/Code/lernu.cc.bak.tar.zst`. To restore the old standalone-repos layout to a fresh directory:

```bash
mkdir -p ~/Code/lernu.cc.restore && tar -xf ~/Code/lernu.cc.bak.tar.zst -C ~/Code/lernu.cc.restore
```

Tunnel teardown (only if decommissioning the stack): `cloudflared tunnel delete lernu.cc`. DNS CNAMEs remain in the Cloudflare dashboard until removed manually.

---

## Reference

- **Architecture & topology**: [`AGENTS.md`](./AGENTS.md) (「部署拓扑」) — service graph, subdomain table, SSO contract.
- **Env keys**: [`.env.example`](./.env.example) (root) + each app's `apps/<app>/.env.example`.
- **Compose file**: [`docker-compose.yml`](./docker-compose.yml).
- **Tunnel config**: [`cloudflared/config.yml`](./cloudflared/config.yml).
- **Cron sidecar**: [`cron/`](./cron/) (`Dockerfile`, `crontab`, `entrypoint.sh`).
- **Migration history**: `.omo/plans/monorepo-docker-migration.md`.
