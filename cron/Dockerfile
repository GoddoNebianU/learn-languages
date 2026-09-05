# BASE_IMAGE 可被 compose build args 覆盖（同根 Dockerfile）：本机默认
# docker.1ms.run，GitHub-hosted CI export CRON_BASE_IMAGE=alpine:3.20。
ARG BASE_IMAGE=docker.1ms.run/library/alpine:3.20
FROM ${BASE_IMAGE}
RUN apk add --no-cache curl busybox-suid bash gettext
WORKDIR /app
COPY crontab entrypoint.sh /app/
RUN chmod +x entrypoint.sh
ENTRYPOINT ["/app/entrypoint.sh"]
