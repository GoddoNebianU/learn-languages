#!/bin/bash
set -euo pipefail

# ============================================================
# deploy.sh — 一键编译、打包、上传、拉取、重新部署
#
# 用法:
#   ./deploy.sh                    # 全量 build + push + deploy
#   ./deploy.sh learn-languages    # 单 app：只 build/push/部署该 app（不影响其他项目）
#   ./deploy.sh --push-only        # 跳过 build,只 push 现有镜像 + deploy
#   ./deploy.sh --vps-only         # 跳过 build + push,只在 VPS 上 pull + restart
#
# 单 app 部署（<app>）约束:
#   - .env 直接覆盖写入目标 app，不清 VPS 目录、不动其他 app 的 .env
#   - docker-compose.yml 本地与 VPS 不一致时拒绝单 app 部署（先全量部署同步 compose）
#
# 共享 helper（颜色/上传/不变量/smoke test）见 scripts/lib/deploy-common.sh
# 单 app 部署 helper（compose 守卫/单镜像操作）见 scripts/lib/deploy-app.sh
# 改 runtime secret（非 NEXT_PUBLIC）用 ./scripts/update-env.sh 更快
# ============================================================

REGISTRY="registry.example.com"
NAMESPACE="lernu"
ADDITIONAL_CONTEXTS_DIR="/tmp/lernu.cc_additional_contexts"
APPS=(learn-everything learn-languages learn-music learn-sciences learn-together learn-ai cron)

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
# shellcheck source=lib/deploy-common.sh
source "$(dirname "$0")/lib/deploy-common.sh"
# shellcheck source=lib/deploy-app.sh
source "$(dirname "$0")/lib/deploy-app.sh"

MODE="${1:---full}"

# ─── 版本化镜像 tag（不用 :latest，回滚有据可依） ───
# 以 git commit 短 sha 为 tag：同一次提交的重复部署幂等；回滚 = checkout 旧 commit 重部署。
export IMAGE_TAG="$(git rev-parse --short HEAD 2>/dev/null || echo latest)"
info "镜像 tag: $IMAGE_TAG"

# ─── 提取 NEXT_PUBLIC_* 到 additional_contexts ───
# 为每个 service 在 $ADDITIONAL_CONTEXTS_DIR/<path>/.env 写入 NEXT_PUBLIC_* 行。
# 即使某 app 当前没有 NEXT_PUBLIC_* 也要创建空 .env，否则 docker compose build
# 因 additional_contexts 路径不存在而失败。
prepare-REDACTED() {
  # bash 动态作用域：循环变量必须 local，否则会覆盖调用方（如 deploy_one_app）的同名局部变量
  local app
  info "准备 additional_contexts（提取 NEXT_PUBLIC_*）..."
  rm -rf "$ADDITIONAL_CONTEXTS_DIR"
  mkdir -p "$ADDITIONAL_CONTEXTS_DIR"

  # 先为每个 service 建空 .env，确保 additional_contexts 路径恒存在
  for app in learn-everything learn-languages learn-music learn-sciences learn-together learn-ai; do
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
  # 旧版本化镜像堆积清理：保留 14 天内的（含回滚目标）
  ssh "$VPS" "docker image prune -af --filter until=336h 2>/dev/null | tail -1 || true"
  info "部署完成"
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
  --push-only|--vps-only|--full) ;;
  *)
    err "未知参数: $MODE"
    err "用法: ./scripts/deploy.sh [app]  |  --push-only  |  --vps-only"
    err "app 可选: ${APPS[*]}"
    exit 1
    ;;
esac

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
