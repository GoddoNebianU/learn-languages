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
# 共享 helper（颜色/上传/不变量/smoke test）见 scripts/lib/deploy-common.sh
# 改 runtime secret（非 NEXT_PUBLIC）用 ./scripts/update-env.sh 更快
# ============================================================

REGISTRY="registry.example.com"
NAMESPACE="lernu"
ADDITIONAL_CONTEXTS_DIR="/tmp/lernu.cc_additional_contexts"
APPS=(learn-everything learn-languages learn-music learn-sciences learn-together cron)

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
# shellcheck source=lib/deploy-common.sh
source "$(dirname "$0")/lib/deploy-common.sh"

MODE="${1:---full}"

# ─── 提取 NEXT_PUBLIC_* 到 additional_contexts ───
# 为每个 service 在 $ADDITIONAL_CONTEXTS_DIR/<path>/.env 写入 NEXT_PUBLIC_* 行。
# 即使某 app 当前没有 NEXT_PUBLIC_* 也要创建空 .env，否则 docker compose build
# 因 additional_contexts 路径不存在而失败。
prepare-REDACTED() {
  info "准备 additional_contexts（提取 NEXT_PUBLIC_*）..."
  rm -rf "$ADDITIONAL_CONTEXTS_DIR"
  mkdir -p "$ADDITIONAL_CONTEXTS_DIR"

  # 先为每个 service 建空 .env，确保 additional_contexts 路径恒存在
  for app in learn-everything learn-languages learn-music learn-sciences learn-together; do
    mkdir -p "$ADDITIONAL_CONTEXTS_DIR/apps/$app"
    : > "$ADDITIONAL_CONTEXTS_DIR/apps/$app/.env"
  done
  mkdir -p "$ADDITIONAL_CONTEXTS_DIR/cron"
  : > "$ADDITIONAL_CONTEXTS_DIR/cron/.env"

  # 遍历每个 .env.production，抽取 NEXT_PUBLIC_* 覆盖写入
  while IFS= read -r envfile; do
    local reldir; reldir="$(dirname "$envfile")"
    local out="$ADDITIONAL_CONTEXTS_DIR/$reldir/.env"
    grep -E '^[[:space:]]*NEXT_PUBLIC_[A-Z0-9_]+[[:space:]]*=' "$ROOT/$envfile" > "$out" || true
    local count; count=$(wc -l < "$out" | tr -d ' ')
    info "  $envfile → $out ($count NEXT_PUBLIC vars)"
  done < <(find apps cron -name '.env.production' -type f ! -path '*/.next/*' | sort)

  info "additional_contexts 准备完成"
}

# ─── 本地 build ───
build_images() {
  info "本地 build 所有镜像..."
  # 全输出落到日志，docker 退出码直接判断成败。
  # 之前用 `... | grep ... || true` 把退出码吞了，导致 build 失败也被旧缓存镜像冒充成功。
  if ! DOCKER_BUILDKIT=1 docker compose build --progress=plain > /tmp/lernu-build.log 2>&1; then
    err "docker compose build 失败 — 最后 100 行构建日志:"
    tail -100 /tmp/lernu-build.log >&2
    exit 1
  fi
  grep -E 'naming to' /tmp/lernu-build.log || true

  # 二次保险：检查所有镜像都已 tag（防止 compose 配置漏 service）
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

# ─── 同步 VPS 状态：清空 + 上传 compose + 上传 .env ───
sync_vps_state() {
  info "清空 VPS $VPS_PATH（保留 docker-compose.yml）..."
  # 只删第一层子项（含点文件），不动 docker-compose.yml 本身，不越界
  ssh "$VPS" "mkdir -p $VPS_PATH && find $VPS_PATH -mindepth 1 -maxdepth 1 ! -name 'docker-compose.yml' -exec rm -rf {} +"
  info "VPS 已清空"

  info "上传 docker-compose.yml..."
  scp "$ROOT/docker-compose.yml" "$VPS:$VPS_PATH/docker-compose.yml"

  upload_env_files
}

# ─── VPS 拉取镜像 + restart + smoke test ───
deploy_vps() {
  info "VPS 拉取镜像..."
  ssh "$VPS" bash -s << 'REMOTE'
    set -euo pipefail
    cd /opt/lernu.cc

    # TCR login（首次或 token 过期）
    if ! docker pull registry.example.com/lernu/cron:latest >/dev/null 2>&1; then
      echo "REDACTED_TCR_PASSWORD" | docker login registry.example.com -u REDACTED_TCR_USER --password-stdin 2>/dev/null
    fi

    # 逐个拉取（避免 OOM）
    for app in learn-everything learn-languages learn-music learn-sciences learn-together cron; do
      echo -n "  pull $app: "
      docker pull "registry.example.com/lernu/$app:latest" 2>&1 | tail -1
    done
REMOTE

  compose_up
  sleep 3
  smoke_test
  info "部署完成"
}

# ─── 主流程 ───
echo "=========================================="
echo " lernu.cc 一键部署"
echo " 模式: $MODE"
echo "=========================================="

case "$MODE" in
  --push-only)
    sync_vps_state
    check_invariants
    push_images
    deploy_vps
    ;;
  --vps-only)
    sync_vps_state
    check_invariants
    deploy_vps
    ;;
  *)
    prepare-REDACTED
    build_images
    push_images
    sync_vps_state
    check_invariants
    deploy_vps
    ;;
esac

echo ""
info "✅ 全部完成"
