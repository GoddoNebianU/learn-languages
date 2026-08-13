#!/bin/bash
# ============================================================
# scripts/lib/deploy-common.sh
#
# Shared helpers for scripts/deploy.sh 和 scripts/update-env.sh。
# 被 source，不直接执行。Caller 必须先 cd 到 repo root。
#
# 提供的函数：
#   upload_env_files     — scp 所有 .env.production → VPS .env
#   upload_env_file      — scp 单个 app 的 .env.production → VPS .env（覆盖写入，单 app 部署用）
#   delete_vps_envs      — 删除 VPS 上所有 .env* 文件
#   check_invariants     — VPS 侧 .env 跨 app 不变量校验
#   compose_up [force] [svc] — VPS docker compose up（force = --force-recreate；svc = 只操作该 service）
#   smoke_test [app]     — 端口 + SSO + cron 错误扫描 + memory（app = 只测该 app）
#
# 提供/可被 caller 覆盖的常量：
#   VPS、VPS_PATH
# ============================================================

# ─── VPS 常量（${VAR:-default} 允许 caller 在 source 前覆盖） ───
: "${VPS:=root@vps.example.com}"
: "${VPS_PATH:=/opt/lernu.cc}"
export VPS VPS_PATH

# ─── 颜色 + 日志（caller 可直接用 info/warn/err） ───
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()  { echo -e "${GREEN}▶${NC} $1"; }
warn()  { echo -e "${YELLOW}⚠${NC} $1"; }
err()   { echo -e "${RED}✗${NC} $1"; }

# ─── scp 所有本地 .env.production → VPS .env（保持目录结构） ───
# Caller 必须在 repo root（find apps cron 是相对路径）。
upload_env_files() {
  info "上传 .env.production → VPS .env（保持目录结构）..."
  while IFS= read -r envfile; do
    local reldir; reldir="$(dirname "$envfile")"
    # -n: 防 loop body 的 ssh 吞掉 process-substitution stdin（否则只传 2/6 个 .env）
    ssh -n "$VPS" "mkdir -p $VPS_PATH/$reldir"
    scp "$envfile" "$VPS:$VPS_PATH/$reldir/.env"
    info "  $envfile → $VPS_PATH/$reldir/.env"
  done < <(find apps cron -name '.env.production' -type f ! -path '*/.next/*' | sort)
  info "所有 .env 上传完成"
}

# ─── 上传单个 app 的 .env.production → VPS .env（直接覆盖写入） ───
# 单 app 部署专用：只覆盖目标 app，不清 VPS 目录、不动其他 app 的 .env。
upload_env_file() {
  local app=$1
  local reldir="apps/$app"; [ "$app" = "cron" ] && reldir="cron"
  local src="$reldir/.env.production"
  if [ ! -f "$src" ]; then
    err "缺少 $src — 无法上传 .env"
    return 1
  fi
  ssh -n "$VPS" "mkdir -p $VPS_PATH/$reldir"
  scp "$src" "$VPS:$VPS_PATH/$reldir/.env"
  info "  $app: $src → $VPS_PATH/$reldir/.env（覆盖写入）"
}

# ─── 删除 VPS 上所有 .env* 文件 ───
delete_vps_envs() {
  info "删除 VPS 上所有 .env* 文件..."
  # -type f 只删文件；-name '.env*' 覆盖 .env/.env.local/.env.production 等变体
  ssh "$VPS" "find $VPS_PATH -type f -name '.env*' -print -delete"
  info "VPS .env 已清空"
}

# ─── 跨 app 不变量校验（VPS 侧 .env 真值） ───
# 防 CRON_SECRET（cron ↔ learn-together）/ BETTER_AUTH_SECRET（host ↔ 2 consumer）漏改一边。
# Caller 必须在 repo root（scripts/check-cross-app-invariants.ts 相对路径）。
check_invariants() {
  info "校验跨 app 不变量（VPS 侧 .env）..."
  ssh "$VPS" "mkdir -p $VPS_PATH/scripts"
  scp "scripts/check-cross-app-invariants.ts" "$VPS:$VPS_PATH/scripts/" >/dev/null
  if ! ssh "$VPS" "cd $VPS_PATH && npx --yes tsx scripts/check-cross-app-invariants.ts --strict"; then
    err "Invariant check FAILED"
    return 1
  fi
  info "不变量校验通过"
}

# ─── VPS docker compose up ───
# $1 == "force" 时加 --force-recreate（仅全量模式）；$2 为 service 名时只操作该 service：
# --no-deps 防 cron 的 depends_on 连带拉起 learn-together；单 service 不加 --remove-orphans（绝不碰其他容器）。
# update-env.sh 调 compose_up force → 全量 force-recreate，行为不变。
compose_up() {
  local svc="${2:-}"
  local flags="-d"
  local tag="${IMAGE_TAG:-}"
  if [ -z "$tag" ]; then
    # update-env.sh 等无 build 流程：取 VPS 当前在跑的镜像 tag（版本化部署后无 :latest）
    tag=$(ssh "$VPS" "docker ps --format '{{.Image}}' | grep -m1 'lernu/' | sed 's|.*:||'" 2>/dev/null || true)
    [ -n "$tag" ] || tag=latest
  fi
  if [ -n "$svc" ]; then
    flags="$flags --no-deps $svc"
  else
    flags="$flags --remove-orphans"
    [[ "${1:-}" == "force" ]] && flags="$flags --force-recreate"
  fi
  info "VPS docker compose up ($flags, IMAGE_TAG=$tag)..."
  # grep 过滤掉无关输出，只留容器生命周期事件；|| true 防止 grep 无匹配时 exit 1
  ssh "$VPS" "cd $VPS_PATH && IMAGE_TAG=$tag docker compose up $flags 2>&1 | grep -E 'Recreat|Started|Stop' || true"
}

# ─── smoke test（HTTP 端口 + SSO + cron 错误扫描 + memory） ───
# $1 为 app 名时只测该 app（单 app 部署）；缺省测全部（全量/update-env.sh 行为不变）。
# TARGET_APP 经 ssh 命令前缀注入远端（heredoc 引号内变量在远端展开）。
smoke_test() {
  ssh "$VPS" "TARGET_APP=${1:-all} bash -s" << 'REMOTE'
    set -euo pipefail
    cd /opt/lernu.cc

    should_test() { [ "$TARGET_APP" = "all" ] || [ "$1" = "$TARGET_APP" ]; }

    echo "=== smoke test (HTTP) ==="
    for port in 43220 43221 43222 43223 43224; do
      app=$(echo "learn-everything learn-languages learn-music learn-sciences learn-together" | cut -d' ' -f$((port-43219)))
      should_test "$app" || continue
      printf "  %-18s :%d  HTTP " "$app" "$port"
      curl -so /dev/null -w "%{http_code}" "http://localhost:$port/" 2>/dev/null || echo "FAIL"
      echo ""
    done

    echo "=== learn-ai ==="
    if should_test learn-ai; then
      ai=$(curl -so /dev/null -w "%{http_code}" "http://localhost:43225/health" 2>/dev/null || echo "FAIL")
      printf "  %-18s :43225  /health           %s\n" "learn-ai" "$ai"
    fi

    echo "=== SSO + cron ==="
    if should_test learn-everything; then
      host=$(curl -so /dev/null -w "%{http_code}" "http://localhost:43220/api/auth/get-session" 2>/dev/null || echo "FAIL")
      printf "  %-18s :43220  /api/auth/get-session  %s\n" "learn-everything" "$host"
    fi
    for port in 43221 43224; do
      app=$(case $port in 43221) echo learn-languages;; 43224) echo learn-together;; esac)
      should_test "$app" || continue
      # -L --max-redirs 0：auth 保护的 consumer 返回 307 且 curl 拒绝跟随（exit 47），
      # 这正是预期行为——保留 stdout 的 307，仅完全无输出（连接失败）才标 FAIL
      status=$(curl -so /dev/null -o /dev/null -w "%{http_code}" -L --max-redirs 0 "http://localhost:$port/" 2>/dev/null || true)
      [ -n "$status" ] || status="FAIL"
      printf "  %-18s :%d  / (auth-protected)     %s\n" "$app" "$port" "$status"
    done

    if should_test cron; then
      cron_errors=$(docker compose logs cron --tail 20 2>&1 | grep -cE " 401| 503" || true)
      if [ "$cron_errors" -gt 0 ]; then
        echo "  ⚠️  cron 401/503 errors: $cron_errors（CRON_SECRET 不匹配？）"
      else
        echo "  ✅ cron 无 401/503"
      fi
    fi

    echo "=== memory ==="
    free -h | head -2
REMOTE
}
