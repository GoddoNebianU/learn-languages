#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../apps/server"
tmp=$(mktemp -d)
trap 'pg_ctl -D "$tmp/db" -m fast stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
port=$(bun -e 'const s=Bun.listen({hostname:"127.0.0.1",port:0,socket:{data(){}}});console.log(s.port);s.stop()')
password=$(openssl rand -hex 24)
echo "$password" > "$tmp/password"
initdb -D "$tmp/db" -U runner --pwfile="$tmp/password" -A scram-sha-256 --locale=C -E UTF8 >/dev/null
pg_ctl -D "$tmp/db" -o "-p $port -h 127.0.0.1 -k $tmp" -l "$tmp/log" start
export DATABASE_URL="postgresql://runner:$password@127.0.0.1:$port/postgres"
bun run db:deploy
bun run db:diff
E2E_DATABASE_URL="$DATABASE_URL" bun e2e.ts
