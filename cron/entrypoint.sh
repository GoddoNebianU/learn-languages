#!/bin/sh
# CRON_SECRET 由 docker-compose env_file: cron/.env 注入容器环境变量；
# 镜像内不带任何 .env 文件（.dockerignore 挡 .env*）。
set -eu
case "${CRON_SECRET:-}" in
  "")
    echo "CRON_SECRET not set (must come from docker-compose env_file: cron/.env)" >&2
    exit 1
    ;;
  *[!A-Za-z0-9]*)
    # 拒绝 shell 特殊字符：envsubst 会将其原样写入双引号包裹的 curl -H 参数内、
    # 单引号包裹的 /bin/sh -c 主体中。
    echo "CRON_SECRET must be alphanumeric (recommended: openssl rand -hex 32)" >&2
    exit 1
    ;;
esac
envsubst < /app/crontab > /tmp/crontab
crontab /tmp/crontab
exec crond -f -l 8
