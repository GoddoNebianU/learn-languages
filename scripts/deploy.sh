#!/bin/bash
set -euo pipefail

# ============================================================
# deploy.sh — 一键编译、打包、上传、拉取、重新部署
#
# 用法:
#   ./deploy.sh              # 全量 build + push + deploy
#   ./deploy.sh --push-only  # 跳过 build,只 push 现有镜像 + deploy
#   ./deploy.sh --vps-only   # 跳过 build + push,只在 VPS 上拉取 + restart
#
# 部署架构（详见根 AGENTS.md「部署铁律」）:
#   - 镜像内不带任何 .env 文件（.dockerignore 挡 .env*）。
#   - build 时只暴露 NEXT_PUBLIC_*（必须烘焙进 JS bundle），由 deploy.sh
#     从 .env.production 抽取到 /tmp/lernu.cc_additional_contexts/<path>/.env，
#     docker-compose.yml 的 additional_contexts: env: 喂给 build。
#   - 运行时 secret 由 docker-compose env_file: 注入容器（VPS 上
#     /opt/lernu.cc/<path>/.env，由本机 .env.production 重命名上传）。
#
# 前提:
#   - 本机有 Docker + BuildKit
#   - 本机已 docker login registry.example.com
#   - VPS SSH 可达: root@vps.example.com
# ============================================================

REGISTRY="registry.example.com"
NAMESPACE="lernu"
VPS="root@vps.example.com"
VPS_PATH="/opt/lernu.cc"
ADDITIONAL_CONTEXTS_DIR="/tmp/lernu.cc_additional_contexts"
APPS=(learn-everything learn-languages learn-music learn-sciences learn-together cron)

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

MODE="${1:---full}"

# ─── 颜色 ───
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()  { echo -e "${GREEN}▶${NC} $1"; }
warn()  { echo -e "${YELLOW}⚠${NC} $1"; }
err()   { echo -e "${RED}✗${NC} $1"; }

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
    # envfile 形如 apps/learn-everything/.env.production 或 cron/.env.production
    reldir="$(dirname "$envfile")"
    out="$ADDITIONAL_CONTEXTS_DIR/$reldir/.env"
    # 只取真正的 NEXT_PUBLIC_* 赋值行（不含注释、不含空行）
    grep -E '^[[:space:]]*NEXT_PUBLIC_[A-Z0-9_]+[[:space:]]*=' "$ROOT/$envfile" > "$out" || true
    count=$(wc -l < "$out" | tr -d ' ')
    info "  $envfile → $out ($count NEXT_PUBLIC vars)"
  done < <(find apps cron -name '.env.production' -type f | sort)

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

  # 显示关键里程碑（naming = 该镜像 build 完成）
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

# ─── 同步 VPS 状态 + 不变量校验 ───
# 顺序: 清空 VPS（保留 docker-compose.yml）→ 上传 docker-compose.yml
#     → 上传所有 .env.production 重命名为 .env → 不变量校验（基于 VPS .env）
sync_vps_state() {
  info "清空 VPS $VPS_PATH（保留 docker-compose.yml）..."
  # 只删第一层子项（含点文件），不动 docker-compose.yml 本身，不越界
  ssh "$VPS" "mkdir -p $VPS_PATH && find $VPS_PATH -mindepth 1 -maxdepth 1 ! -name 'docker-compose.yml' -exec rm -rf {} +"
  info "VPS 已清空"

  info "上传 docker-compose.yml..."
  ssh "$VPS" "mkdir -p $VPS_PATH"
  scp "$ROOT/docker-compose.yml" "$VPS:$VPS_PATH/docker-compose.yml"

  info "上传 .env.production → VPS .env（保持目录结构）..."
  while IFS= read -r envfile; do
    reldir="$(dirname "$envfile")"
    ssh "$VPS" "mkdir -p $VPS_PATH/$reldir"
    scp "$ROOT/$envfile" "$VPS:$VPS_PATH/$reldir/.env"
    info "  $envfile → $VPS_PATH/$reldir/.env"
  done < <(find apps cron -name '.env.production' -type f | sort)
  info "所有 .env 上传完成"
}

# ─── 跨 app 不变量校验（VPS 侧 .env 真值） ───
# SCP 上传脚本 → SSH 在 VPS 上 --strict 执行（要求真实 .env 存在）。
# 必须在 sync_vps_state 之后、docker compose up 之前跑。
check_invariants() {
  info "校验跨 app 不变量（VPS 侧 .env）..."
  ssh "$VPS" "mkdir -p $VPS_PATH/scripts"
  scp "$ROOT/scripts/check-cross-app-invariants.ts" "$VPS:$VPS_PATH/scripts/" >/dev/null
  if ! ssh "$VPS" "cd $VPS_PATH && npx --yes tsx scripts/check-cross-app-invariants.ts --strict"; then
    err "Invariant check FAILED — deploy aborted"
    exit 1
  fi
  info "不变量校验通过"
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

    # SSO endpoint 检查 — 验证 better-auth 存活 + 消费者重定向到宿主登录
    echo "=== SSO endpoint checks ==="
    host_session=$(curl -so /dev/null -w "%{http_code}" "http://localhost:43220/api/auth/get-session" 2>/dev/null || echo "FAIL")
    printf "  %-18s :%d  /api/auth/get-session  %s\n" "learn-everything" 43220 "$host_session"
    for port in 43221 43224; do
      app=$(echo "learn-languages learn-together" | cut -d' ' -f$((port-43220)))
      consumer_status=$(curl -so /dev/null -o /dev/null -w "%{http_code}" -L --max-redirs 0 "http://localhost:$port/" 2>/dev/null || echo "???")
      printf "  %-18s :%d  / (auth-protected)     %s\n" "$app" "$port" "$consumer_status"
    done

    # Cron 日志验证 — grep HTTP 错误（401=secret 不匹配，503=secret 未设置）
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
