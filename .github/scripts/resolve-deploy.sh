#!/usr/bin/env bash
# ============================================================
# resolve-deploy.sh — 计算一次 push / workflow_dispatch 该执行哪种部署。
# 被 .github/workflows/deploy.yml 的 resolve job 调用，只负责决策，不执行部署。
#
# 输出（写入 $GITHUB_OUTPUT）:
#   run   = true | false      是否需要部署
#   mode  = deploy | env-only deploy = 重建镜像；env-only = update-env.sh（只刷 .env）
#   scope = full | <app>      全量 / 单 app（learn-* | cron）
#
# 决策规则（push 事件）:
#   - 共享包 / Dockerfile* / docker-compose / pnpm-lock / scripts 变更 → 全量 deploy
#   - 恰好一个 app 的部署相关文件变更 → 单 app deploy；多 app / cron+app 同变 → 全量
#   - 只改 .env.production：
#       diff 含 NEXT_PUBLIC_* 行（增或删）→ 该 scope deploy（值烘焙进 bundle，必须 rebuild）
#       否则 → env-only（update-env.sh 全量刷 env + recreate，行为同现有工具）
#   - 只改 apps/*/.env（dev env，非部署产物）→ run=false
#   - 分支首推（无 diff 基准）→ 全量兜底
# ============================================================
set -euo pipefail

EVENT="${GITHUB_EVENT_NAME:-}"
INPUT_APP="${INPUT_APP:-}"
INPUT_MODE="${INPUT_MODE:-}"
BEFORE="${GITHUB_BEFORE:-}"

emit() { # key=value → $GITHUB_OUTPUT
  for kv in "$@"; do echo "$kv" >> "$GITHUB_OUTPUT"; done
}

# env 文件 diff 中是否有 NEXT_PUBLIC_* 行（增或删；'--- a/…' / '+++ b/…' 头不会误中）
has_next_public() {
  git diff -U0 "${BEFORE}...HEAD" -- "$1" | grep -Eq '^[+-]NEXT_PUBLIC_'
}

# ─── dispatch：人工显式选择，直接采用 ───
if [ "$EVENT" = "workflow_dispatch" ]; then
  [ "$INPUT_MODE" = "env-only" ] && MODE="env-only" || MODE="deploy"
  case "$INPUT_APP" in
    ""|all) SCOPE="full" ;;
    *)      SCOPE="$INPUT_APP" ;;
  esac
  emit "run=true" "mode=$MODE" "scope=$SCOPE"
  exit 0
fi

[ "$EVENT" = "push" ] || { emit "run=false"; exit 0; }

# 分支首推：before 为全 0 → 无 diff 基准，全量保险
if [ -z "$BEFORE" ] || [ "$BEFORE" = "0000000000000000000000000000000000000000" ]; then
  emit "run=true" "mode=deploy" "scope=full"
  exit 0
fi

mapfile -t CHANGED < <(git diff --name-only "${BEFORE}...HEAD")
[ ${#CHANGED[@]} -gt 0 ] || { emit "run=false"; exit 0; }

APPS=(learn-everything learn-languages learn-music learn-sciences learn-together learn-ai)
declare -A APP_FILES   # app → 该 app 下「会触发重建」的文件列表（\n 分隔）
INFRA=0                # 共享/基础设施变更 → 全量
CRON_ANY=0             # cron 有部署相关变更（含 .env.production）
CRON_NONENV=0          # cron 有非 .env.production 变更

# 部署相关文件 = src / .env.production / prisma / Dockerfile / 配置文件等；
# apps/*/.env（dev env）与 docs/.github 不是部署产物，忽略。
for f in "${CHANGED[@]}"; do
  case "$f" in
    packages/*|Dockerfile|docker-compose.yml|package.json|pnpm-lock.yaml|pnpm-workspace.yaml|scripts/*)
      INFRA=1 ;;
    cron/.env.production)
      CRON_ANY=1 ;;
    cron/*)
      CRON_ANY=1; CRON_NONENV=1 ;;
    apps/*/.env)
      : ;;
    *i18n-unused-baseline.json)
      : ;; # i18n 工具基线（本地 lint 维护文件），非运行时产物
    apps/*)
      HIT=0
      for a in "${APPS[@]}"; do
        if [[ "$f" == "apps/$a/"* ]]; then
          APP_FILES["$a"]="${APP_FILES["$a"]:-}$f"$'\n'
          HIT=1
          break
        fi
      done
      # apps/ 下的未知路径（新 app 等）→ 全量兜底
      [ "$HIT" = "1" ] || INFRA=1 ;;
  esac
done

TOUCHED=("${!APP_FILES[@]}")

# 只有 cron 有变更
if [ "$INFRA" = "0" ] && [ "${#TOUCHED[@]}" = "0" ] && [ "$CRON_ANY" = "1" ]; then
  if [ "$CRON_NONENV" = "1" ] || has_next_public "cron/.env.production"; then
    emit "run=true" "mode=deploy" "scope=cron"
  else
    emit "run=true" "mode=env-only" "scope=full"
  fi
  exit 0
fi

# 共享/基础设施变更、多 app、或 app+cron 同变 → 全量
if [ "$INFRA" = "1" ] || [ "${#TOUCHED[@]}" -gt 1 ] || { [ "${#TOUCHED[@]}" = "1" ] && [ "$CRON_ANY" = "1" ]; }; then
  emit "run=true" "mode=deploy" "scope=full"
  exit 0
fi

# 恰好一个 app
if [ "${#TOUCHED[@]}" = "1" ]; then
  APP="${TOUCHED[0]}"
  ONLY_ENV=1
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    [ "$f" = "apps/$APP/.env.production" ] || ONLY_ENV=0
  done < <(printf '%s' "${APP_FILES["$APP"]}")
  if [ "$ONLY_ENV" = "1" ] && has_next_public "apps/$APP/.env.production"; then
    emit "run=true" "mode=deploy" "scope=$APP"
  elif [ "$ONLY_ENV" = "1" ]; then
    emit "run=true" "mode=env-only" "scope=full"
  else
    emit "run=true" "mode=deploy" "scope=$APP"
  fi
  exit 0
fi

# 其余情况：无有效部署触发（如只改 dev .env）
emit "run=false"
