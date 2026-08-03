#!/bin/bash
set -euo pipefail

# ============================================================
# update-env.sh — 仅更新 VPS 上的 .env + recreate 容器
#
# 用法:
#   ./scripts/update-env.sh
#
# 适用场景: 改了 .env.production 的运行时 secret（非 NEXT_PUBLIC_*）
# → 跑此脚本即可生效，无需 rebuild / push 镜像。
#
# 改 NEXT_PUBLIC_* 必须用 ./scripts/deploy.sh（值烘焙进 JS bundle，需 rebuild）
# 改 docker-compose.yml 也必须用 ./scripts/deploy.sh（compose 配置变更需重传）
#
# 共享 helper（颜色/上传/不变量/smoke test）见 scripts/lib/deploy-common.sh
# ============================================================

cd "$(dirname "$0")/.."
# shellcheck source=lib/deploy-common.sh
source "$(dirname "$0")/lib/deploy-common.sh"

# 1. 删除 VPS 所有 .env* 文件
delete_vps_envs

# 2. 上传本地 .env.production → VPS .env（保持目录结构）
upload_env_files

# 3. 跨 app 不变量校验（VPS 侧真值，防 CRON_SECRET / BETTER_AUTH_SECRET 漏改一边）
check_invariants

# 4. force recreate 容器加载新 env
# force 确保 env_file hash 即使未变也 recreate（如本地 .env.production 改了但
# 内容 hash 巧合相同——罕见但 force 兜底）
compose_up force
sleep 3

# 5. smoke test
smoke_test

echo ""
info "✅ env 更新完成"
