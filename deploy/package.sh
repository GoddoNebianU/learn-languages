#!/usr/bin/env bash
set -euo pipefail
revision=${GITHUB_SHA:-$(git rev-parse HEAD)}
mkdir -p out
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
release="$tmp/release"
mkdir -p "$release"
cp apps/server/dist/learn-languages "$release/"
cp -R apps/web-lang/dist "$release/web"
cp -R courses deploy apps/server/prisma apps/server/prisma.config.ts "$release/"
printf '%s\n' "$revision" > "$release/web/revision.txt"
printf '%s\n' "$(bun -p 'require("./apps/server/package.json").devDependencies.prisma')" > "$release/prisma-version"
cat >"$release/runtime.env" <<ENV
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
WEB_ROOT=/opt/learn-languages/current/web
COURSES_DIR=/opt/learn-languages/current/courses
REVISION=$revision
ENV
tar -czf out/release.tar.gz -C "$tmp" release
