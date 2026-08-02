FROM docker.1ms.run/library/alpine:3.20
RUN apk add --no-cache curl busybox-suid bash gettext
WORKDIR /app
COPY crontab entrypoint.sh .env.production /app/
RUN chmod +x entrypoint.sh
ENTRYPOINT ["/app/entrypoint.sh"]
