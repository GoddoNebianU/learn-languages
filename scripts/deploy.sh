#!/bin/bash
set -euo pipefail

# ============================================================
# deploy.sh — 一键编译、打包、上传、拉取、重新部署
#
# 用法:
#   ./deploy.sh              # 全量 build + push + deploy
#   ./deploy.sh --push-only  # 跳过 build,只 push 现有镜像 + deploy
#   ./deploy.sh --vps-only   # 跳过 build + push,只在 VPS 上 pull + restart
#
# 前提:
#   - 本地有 Docker + BuildKit
#   - 本地已 docker login registry.example.com
#   - VPS SSH 可达: root@vps.example.com
#   - VPS 上 /opt/lernu.cc 有 docker-compose.yml + .env
# ============================================================

REGISTRY="registry.example.com"
NAMESPACE="lernu"
VPS="root@vps.example.com"
VPS_PATH="/opt/lernu.cc"
APPS=(learn-everything learn-languages learn-music learn-sciences learn-together cron)

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

MODE="${1:---full}"

# ─── 颜色 ───
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()  { echo -e "${GREEN}▶${NC} $1"; }
warn()  { echo -e "${YELLOW}⚠${NC} $1"; }
err()   { echo -e "${RED}✗${NC} $1"; }

# ─── 同步 compose + Dockerfile 到 VPS ───
sync_configs() {
  info "同步配置到 VPS..."
  ssh "$VPS" "mkdir -p $VPS_PATH"
  tar -czf - \
    -C "$ROOT" \
    docker-compose.yml \
    apps/*/Dockerfile \
    cron/Dockerfile \
    cron/crontab \
    cron/entrypoint.sh \
    cloudflared/config.yml \
    .dockerignore \
    2>/dev/null | ssh "$VPS" "cd $VPS_PATH && tar -xzf -"
  info "配置同步完成"
}

# ─── 跨 app 不变量校验（VPS 侧 .env 真值） ───
# SCP 上传脚本 → SSH 在 VPS 上 --strict 执行（要求真实 .env 存在）。
# 操作机本地 .env 与 VPS .env 可能漂移（DEPLOY.md §7：直接在 VPS 改），
# 因此必须以 VPS 上的真值为校验基准，而不是本地。
check_invariants() {
  info "校验跨 app 不变量（VPS 侧 .env）..."
  scp "$ROOT/scripts/check-cross-app-invariants.ts" "$VPS:$VPS_PATH/scripts/" >/dev/null
  if ! ssh "$VPS" "cd $VPS_PATH && npx --yes tsx scripts/check-cross-app-invariants.ts --strict"; then
    err "Invariant check FAILED — deploy aborted"
    exit 1
  fi
  info "不变量校验通过"
}

# ─── 本地 build ───
build_images() {
  info "本地 build 所有镜像..."
  DOCKER_BUILDKIT=1 docker compose build --progress=plain 2>&1 | grep -E 'naming to|ERROR|Built' || true

  # 检查是否全部成功
  local missing=0
  for app in "${APPS[@]}"; do
    if ! docker images --format '{{.Repository}}:{{.Tag}}' | grep -q "$REGISTRY/$NAMESPACE/$app:latest"; then
      err "镜像缺失: $app"
      missing=1
    fi
  done
  [ $missing -eq 0 ] || { err "build 失败"; exit 1; }
  info "全部 build 成功"
}

# ─── push 到 TCR ───
push_images() {
  info "push 镜像到 TCR..."
  for app in "${APPS[@]}"; do
    echo -n "  $app: "
    docker push "$REGISTRY/$NAMESPACE/$app:latest" 2>&1 | tail -1
  done
  info "全部 push 完成"
}

# ─── VPS 拉取 + 重启 ───
deploy_vps() {
  info "VPS 拉取镜像 + 重新部署..."

  ssh "$VPS" bash -s << 'REMOTE'
    set -euo pipefail
    cd /opt/lernu.cc

    # 确保已登录 TCR
    if ! docker pull registry.example.com/lernu/cron:latest >/dev/null 2>&1; then
      echo "REDACTED_TCR_PASSWORD" | docker login registry.example.com -u REDACTED_TCR_USER --password-stdin 2>/dev/null
    fi

    # 逐个拉取（避免 OOM）
    for app in learn-everything learn-languages learn-music learn-sciences learn-together cron; do
      echo -n "  pull $app: "
      docker pull "registry.example.com/lernu/$app:latest" 2>&1 | tail -1
    done

    # 重启服务
    docker compose up -d --remove-orphans 2>&1 | grep -E 'Recreat|Started|Stop'

    # 等待启动
    sleep 3

    # 冒烟测试
    echo "=== smoke test (HTTP 200) ==="
    for port in 43220 43221 43222 43223 43224; do
      app=$(echo "learn-everything learn-languages learn-music learn-sciences learn-together" | cut -d' ' -f$((port-43219)))
      printf "  %-18s :%d  HTTP " "$app" "$port"
      curl -so /dev/null -w "%{http_code}" "http://localhost:$port/" 2>/dev/null || echo "FAIL"
      echo ""
    done

    # SSO endpoint checks — verify better-auth is alive + consumers redirect to host login
    echo "=== SSO endpoint checks ==="
    host_session=$(curl -so /dev/null -w "%{http_code}" "http://localhost:43220/api/auth/get-session" 2>/dev/null || echo "FAIL")
    printf "  %-18s :%d  /api/auth/get-session  %s\n" "learn-everything" 43220 "$host_session"
    for port in 43221 43224; do
      app=$(echo "learn-languages learn-together" | cut -d' ' -f$((port-43220)))
      consumer_status=$(curl -so /dev/null -o /dev/null -w "%{http_code}" -L --max-redirs 0 "http://localhost:$port/" 2>/dev/null || echo "???")
      printf "  %-18s :%d  / (auth-protected)     %s\n" "$app" "$port" "$consumer_status"
    done

    # Cron log verification — grep for HTTP errors (401=secret mismatch, 503=secret unset)
    echo "=== cron (last 5 lines + error scan) ==="
    docker compose logs cron --tail 5 2>&1 | tail -5
    cron_errors=$(docker compose logs cron --tail 20 2>&1 | grep -cE " 401| 503" || true)
    if [ "$cron_errors" -gt 0 ]; then
      echo "  ⚠️  Found $cron_errors cron error responses (401/503) in last 20 lines"
      echo "     → CRON_SECRET mismatch between cron/.env and apps/learn-together/.env"
    else
      echo "  ✅ No 401/503 errors in recent cron logs"
    fi

    echo "=== memory ==="
    free -h | head -2
REMOTE

  info "部署完成"
}

# ─── 主流程 ───
echo "=========================================="
echo " lernu.cc 一键部署"
echo " 模式: $MODE"
echo "=========================================="

case "$MODE" in
  --push-only)
    sync_configs
    check_invariants
    push_images
    deploy_vps
    ;;
  --vps-only)
    sync_configs
    check_invariants
    deploy_vps
    ;;
  *)
    sync_configs
    check_invariants
    build_images
    push_images
    deploy_vps
    ;;
esac

echo ""
info "✅ 全部完成"
