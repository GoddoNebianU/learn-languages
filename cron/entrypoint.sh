#!/bin/sh
set -eu
. /app/.env.production
# 拒绝 CRON_SECRET 中的 shell 特殊字符（envsubst 会将其原样写入
# 双引号包裹的 curl -H 参数内、单引号包裹的 /bin/sh -c 主体中）。
case "$CRON_SECRET" in
  *[!A-Za-z0-9]*) echo "CRON_SECRET must be alphanumeric (recommended: openssl rand -hex 32)" >&2; exit 1;;
esac
envsubst < /app/crontab > /tmp/crontab
crontab /tmp/crontab
exec crond -f -l 8
