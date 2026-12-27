#!/usr/bin/env bash
set -euo pipefail
cd /opt/learn-languages
test -s /etc/learn-languages.env
test -s next/web/index.html
test -s next/web/revision.txt
chmod 755 next/learn-languages
if ! id -u learn >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /opt/learn-languages --shell /usr/sbin/nologin learn
fi
install -d /etc/caddy/conf.d
install -d -m 700 /root/.cache/learn-prisma
install -m 644 next/deploy/learn-languages.caddy /etc/caddy/conf.d/
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
(
  cd next
  prisma="prisma@$(cat prisma-version)"
  systemd-run --quiet --wait --pipe --collect --working-directory="$PWD" \
    --setenv=BUN_INSTALL_CACHE_DIR=/root/.cache/learn-prisma \
    --property=EnvironmentFile=/etc/learn-languages.env \
    /usr/local/bin/bun x --bun "$prisma" migrate deploy
)
install -m 644 next/deploy/learn-languages.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable learn-languages
systemctl reload caddy
revision=$(cat next/web/revision.txt)
asset=$(grep -oE '/assets/index-[^"]+\.js' next/web/index.html | head -1)
if [[ -d current ]]; then
  rm -rf previous
  mv current previous
fi
mv next current
origin=http://127.0.0.1:43221
if systemctl restart learn-languages; then
  for _ in {1..30}; do
    if curl -fsS --max-time 3 "$origin/readyz" | grep -Fq "\"revision\":\"$revision\"" &&
       curl -fsS --max-time 3 "$origin/" | grep -Fq "$asset" &&
       curl -fsS --max-time 3 "$origin$asset" -o /dev/null; then
      echo "Ready $revision"
      exit 0
    fi
    sleep 1
  done
fi
journalctl -u learn-languages -n 40 --no-pager >&2 || true
if [[ -d previous ]]; then
  mv current next
  mv previous current
  systemctl restart learn-languages
fi
exit 1
