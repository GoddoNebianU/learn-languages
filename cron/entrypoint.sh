#!/bin/sh
set -eu
. /app/.env.production
# Reject shell-special chars in CRON_SECRET (envsubst writes it literally into a
# single-quoted /bin/sh -c body inside double-quoted curl -H arg).
case "$CRON_SECRET" in
  *[!A-Za-z0-9]*) echo "CRON_SECRET must be alphanumeric (recommended: openssl rand -hex 32)" >&2; exit 1;;
esac
envsubst < /app/crontab > /tmp/crontab
crontab /tmp/crontab
exec crond -f -l 8
