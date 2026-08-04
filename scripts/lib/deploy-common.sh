#!/bin/bash
# ============================================================
# scripts/lib/deploy-common.sh
#
# Shared helpers for scripts/deploy.sh 和 scripts/update-env.sh。
# 被 source，不直接执行。Caller 必须先 cd 到 repo root。
#
# 提供的函数：
#   upload_env_files     — scp 所有 .env.production → VPS .env
#   delete_vps_envs      — 删除 VPS 上所有 .env* 文件
#   check_invariants     — VPS 侧 .env 跨 app 不变量校验
#   compose_up [force]   — VPS docker compose up（force = --force-recreate）
#   smoke_test           — 端口 + SSO + cron 错误扫描 + memory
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
# $1 == "force" 时加 --force-recreate；否则只在 config/env_file hash 变化时 recreate。
compose_up() {
  local flags="-d --remove-orphans"
  [[ "${1:-}" == "force" ]] && flags="$flags --force-recreate"
  info "VPS docker compose up ($flags)..."
  # grep 过滤掉无关输出，只留容器生命周期事件；|| true 防止 grep 无匹配时 exit 1
  ssh "$VPS" "cd $VPS_PATH && docker compose up $flags 2>&1 | grep -E 'Recreat|Started|Stop' || true"
}

# ─── smoke test（HTTP 端口 + SSO + cron 错误扫描 + memory） ───
# 整段在 VPS 上跑（heredoc 'REMOTE' 阻止本地变量展开）。
smoke_test() {
  ssh "$VPS" bash -s << 'REMOTE'
    set -euo pipefail
    cd /opt/lernu.cc

    echo "=== smoke test (HTTP) ==="
    for port in 43220 43221 43222 43223 43224; do
      app=$(echo "learn-everything learn-languages learn-music learn-sciences learn-together" | cut -d' ' -f$((port-43219)))
      printf "  %-18s :%d  HTTP " "$app" "$port"
      curl -so /dev/null -w "%{http_code}" "http://localhost:$port/" 2>/dev/null || echo "FAIL"
      echo ""
    done

    echo "=== SSO + cron ==="
    host=$(curl -so /dev/null -w "%{http_code}" "http://localhost:43220/api/auth/get-session" 2>/dev/null || echo "FAIL")
    printf "  %-18s :43220  /api/auth/get-session  %s\n" "learn-everything" "$host"
    for port in 43221 43224; do
      app=$(echo "learn-languages learn-together" | cut -d' ' -f$((port-43220)))
      status=$(curl -so /dev/null -o /dev/null -w "%{http_code}" -L --max-redirs 0 "http://localhost:$port/" 2>/dev/null || echo "???")
      printf "  %-18s :%d  / (auth-protected)     %s\n" "$app" "$port" "$status"
    done

    cron_errors=$(docker compose logs cron --tail 20 2>&1 | grep -cE " 401| 503" || true)
    if [ "$cron_errors" -gt 0 ]; then
      echo "  ⚠️  cron 401/503 errors: $cron_errors（CRON_SECRET 不匹配？）"
    else
      echo "  ✅ cron 无 401/503"
    fi

    echo "=== memory ==="
    free -h | head -2
REMOTE
}
