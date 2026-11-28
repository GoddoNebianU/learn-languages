#!/bin/bash
set -euo pipefail

# ============================================================
# deploy.sh — 一键编译、打包、上传、拉取、重新部署
#
# 用法:
#   ./deploy.sh                 # build + push + deploy
#   ./deploy.sh --push-only     # 跳过 build，只 push 现有镜像 + deploy
#   ./deploy.sh --vps-only      # 跳过 build + push，只在 VPS 上 pull + restart
#   ./deploy.sh --env-only      # 仅同步 .env + force recreate（改 runtime secret 用）
#
# 共享 helper（颜色/上传/不变量/smoke test）见 scripts/lib/deploy-common.sh
# ============================================================

REGISTRY="registry.example.com"
NAMESPACE="lernu"
APPS=(server)

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
# shellcheck source=lib/deploy-common.sh
source "$(dirname "$0")/lib/deploy-common.sh"
# shellcheck source=lib/deploy-app.sh
source "$(dirname "$0")/lib/deploy-app.sh"

MODE="${1:---full}"

# ─── 版本化镜像 tag（不用 :latest，回滚有据可依） ───
# 以 git commit 短 sha 为 tag：同一次提交的重复部署幂等；回滚 = checkout 旧 commit 重部署。
# --env-only 不 build：不导出本地 tag，由 compose_up 取 VPS 当前运行的 tag。
if [ "$MODE" != "--env-only" ]; then
  export IMAGE_TAG="$(git rev-parse --short HEAD 2>/dev/null || echo latest)"
  info "镜像 tag: $IMAGE_TAG"
fi

# ─── 本地 build ───
build_images() {
  info "本地 build 所有镜像..."
  # 全输出落到日志；docker 退出码直接判断成败，不用管道吞退出码。
  if ! DOCKER_BUILDKIT=1 docker compose build --progress=plain > /tmp/lernu-build.log 2>&1; then
    err "docker compose build 失败 — 最后 100 行构建日志:"
    tail -100 /tmp/lernu-build.log >&2
    exit 1
  fi
  grep -E 'naming to' /tmp/lernu-build.log || true

  # 二次保险：检查所有镜像都已 tag（防止 compose 配置漏 service）
  local missing=0
  for app in "${APPS[@]}"; do
    if ! docker images --format '{{.Repository}}:{{.Tag}}' | grep -q "$REGISTRY/$NAMESPACE/$app:$IMAGE_TAG"; then
      err "镜像缺失: $app (tag $IMAGE_TAG)"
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
    docker push "$REGISTRY/$NAMESPACE/$app:$IMAGE_TAG" 2>&1 | tail -1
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

# ─── VPS 拉取镜像 + restart + smoke test（全量） ───
deploy_vps() {
  info "VPS 拉取镜像..."
  vps_ensure_login
  # 逐个拉取（避免 OOM）
  for app in "${APPS[@]}"; do
    vps_pull "$app"
  done

  compose_up
  sleep 3
  smoke_test
  # 过期镜像清理：保留 14 天内的（含回滚目标）
  ssh "$VPS" "docker image prune -af --filter until=336h 2>/dev/null | tail -1 || true"
  info "部署完成"
}

# ─── 仅同步 .env + force recreate（不 build / push / 清 VPS 目录） ───
deploy_env_only() {
  delete_vps_envs
  upload_env_files
  check_invariants
  compose_up force
  sleep 3
  smoke_test
  info "env 更新完成"
}

# ─── 主流程 ───
# 单 app 部署：第一个参数是合法 app 名时走单 app 流程
if [[ " ${APPS[*]} " == *" $MODE "* ]]; then
  deploy_one_app "$MODE"
  echo ""
  info "✅ 完成"
  exit 0
fi

case "$MODE" in
  --push-only|--vps-only|--env-only|--full) ;;
  *)
    err "未知参数: $MODE"
    err "用法: ./scripts/deploy.sh [app]  |  --push-only  |  --vps-only  |  --env-only"
    err "app 可选: ${APPS[*]}"
    exit 1
    ;;
esac

echo "=========================================="
echo " lernu.cc 一键部署"
echo " 模式: $MODE"
echo "=========================================="

case "$MODE" in
  --env-only)
    deploy_env_only
    ;;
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
    build_images
    push_images
    sync_vps_state
    check_invariants
    deploy_vps
    ;;
esac

echo ""
info "✅ 全部完成"
