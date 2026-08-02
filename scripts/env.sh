#!/bin/bash
set -euo pipefail

# env.sh — manage .env files across local dev and VPS prod
#
# Usage:
#   ./scripts/env.sh pull        # VPS → secrets/prod-envs/（备份生产 .env）
#   ./scripts/env.sh push        # secrets/prod-envs/ → VPS（更新生产 .env）
#   ./scripts/env.sh diff        # 比较本地副本与 VPS 当前值
#   ./scripts/env.sh check       # 校验跨 app 不变量（BETTER_AUTH_SECRET / CRON_SECRET）
#   ./scripts/env.sh restart <app>  # 更新后 force-recreate 指定 app（或 all）

VPS="root@vps.example.com"
VPS_PATH="/opt/lernu.cc"
LOCAL_ENVS="secrets/prod-envs"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

APPS=(learn-everything learn-languages learn-together learn-music learn-sciences)

info()  { echo -e "\033[0;32m▶\033[0m $1"; }
warn()  { echo -e "\033[1;33m⚠\033[0m $1"; }
err()   { echo -e "\033[0;31m✗\033[0m $1"; }

case "${1:-}" in

pull)
  info "从 VPS 拉取生产 .env 到 $LOCAL_ENVS/"
  mkdir -p "$ROOT/$LOCAL_ENVS"
  for app in "${APPS[@]}" cron; do
    ssh "$VPS" "cat $VPS_PATH/apps/$app/.env 2>/dev/null || cat $VPS_PATH/$app/.env 2>/dev/null || true" > "$ROOT/$LOCAL_ENVS/$app.env"
    lines=$(grep -c . "$ROOT/$LOCAL_ENVS/$app.env" 2>/dev/null || echo 0)
    echo "  ✅ $app.env ($lines vars)"
  done
  info "完成。文件在 $LOCAL_ENVS/（gitignored）"
  ;;

push)
  info "推送 $LOCAL_ENVS/ → VPS"
  if [ ! -d "$ROOT/$LOCAL_ENVS" ]; then
    err "$LOCAL_ENVS/ 不存在。先运行 ./scripts/env.sh pull"
    exit 1
  fi
  for app in "${APPS[@]}" cron; do
    src="$ROOT/$LOCAL_ENVS/$app.env"
    if [ ! -f "$src" ]; then
      warn "$app.env 不存在，跳过"
      continue
    fi
    if [ "$app" = "cron" ]; then
      dest="$VPS_PATH/cron/.env"
    else
      dest="$VPS_PATH/apps/$app/.env"
    fi
    scp -q "$src" "$VPS:$dest"
    echo "  ✅ $app → $dest"
  done
  warn "已推送。记得在 VPS 上 docker compose up -d --force-recreate 重载"
  ;;

diff)
  info "比较本地副本 vs VPS 当前值"
  for app in "${APPS[@]}" cron; do
    local_file="$ROOT/$LOCAL_ENVS/$app.env"
    [ ! -f "$local_file" ] && continue
    if [ "$app" = "cron" ]; then
      remote=$(ssh "$VPS" "cat $VPS_PATH/cron/.env 2>/dev/null || echo ''" 2>/dev/null)
    else
      remote=$(ssh "$VPS" "cat $VPS_PATH/apps/$app/.env 2>/dev/null || echo ''" 2>/dev/null)
    fi
    diff_out=$(diff <(sort "$local_file") <(echo "$remote" | sort) 2>/dev/null || true)
    if [ -z "$diff_out" ]; then
      echo "  ✅ $app: 一致"
    else
      echo "  ⚠️  $app: 有差异"
      echo "$diff_out" | head -10
    fi
  done
  ;;

check)
  info "校验跨 app 不变量"
  cd "$ROOT"
  secrets=$(grep -h "^BETTER_AUTH_SECRET=REDACTED
  count=$(echo "$secrets" | grep -c . || echo 0)
  if [ "$count" -eq 1 ]; then
    echo "  ✅ BETTER_AUTH_SECRET: 三端一致"
  else
    err "BETTER_AUTH_SECRET: $count 个不同值"
    grep -l "BETTER_AUTH_SECRET=REDACTED
      echo "    $(basename $f): $(grep BETTER_AUTH_SECRET $f | cut -c1-30)..."
    done
  fi
  cron_secret=$(grep "^CRON_SECRET=REDACTED
  together_secret=$(grep "^CRON_SECRET=REDACTED
  if [ "$cron_secret" = "$together_secret" ] && [ -n "$cron_secret" ]; then
    echo "  ✅ CRON_SECRET: cron + together 一致"
  else
    err "CRON_SECRET: cron($cron_secret) ≠ together($together_secret)"
  fi
  ;;

restart)
  app="${2:-}"
  if [ -z "$app" ]; then
    err "用法: ./scripts/env.sh restart <app|all>"
    exit 1
  fi
  info "VPS force-recreate: $app"
  if [ "$app" = "all" ]; then
    ssh "$VPS" "cd $VPS_PATH && docker compose up -d --force-recreate 2>&1" | grep -E "Recreat|Started"
  else
    ssh "$VPS" "cd $VPS_PATH && docker compose up -d --force-recreate $app 2>&1" | grep -E "Recreat|Started"
  fi
  sleep 2
  info "smoke test"
  case "$app" in
    learn-everything) port=43220 ;;
    learn-languages)  port=43221 ;;
    learn-music)      port=43222 ;;
    learn-sciences)   port=43223 ;;
    learn-together)   port=43224 ;;
    all)              port=43220 ;;
  esac
  if [ -n "$port" ]; then
    code=$(ssh "$VPS" "curl -so /dev/null -w '%{http_code}' http://localhost:$port/" 2>/dev/null)
    echo "  $app :$port → HTTP $code"
  fi
  ;;

*)
  echo "用法: ./scripts/env.sh <command>"
  echo ""
  echo "命令:"
  echo "  pull              从 VPS 拉取生产 .env 到 secrets/prod-envs/"
  echo "  push              推送 secrets/prod-envs/ 到 VPS"
  echo "  diff              比较本地副本与 VPS 当前值"
  echo "  check             校验跨 app 不变量（BETTER_AUTH_SECRET / CRON_SECRET）"
  echo "  restart <app|all> force-recreate 指定 app（更新 .env 后必须用这个不是 restart）"
  echo ""
  echo "典型流程（更新生产 .env）:"
  echo "  1. ./scripts/env.sh pull          # 拉最新到本地"
  echo "  2. 编辑 secrets/prod-envs/*.env   # 修改值"
  echo "  3. ./scripts/env.sh check         # 校验不变量"
  echo "  4. ./scripts/env.sh push          # 推到 VPS"
  echo "  5. ./scripts/env.sh restart all   # force-recreate 全部容器"
  ;;
esac
