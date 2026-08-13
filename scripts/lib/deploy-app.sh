#!/bin/bash
# ============================================================
# scripts/lib/deploy-app.sh
#
# 单 app 单独部署专用 helper（被 scripts/deploy.sh source，不直接执行）。
# Caller 必须先 cd 到 repo root 并 source lib/deploy-common.sh。
#
# 提供的函数：
#   ensure_compose_synced — docker-compose.yml 本地 vs VPS 一致才放行（否则禁止单 app 部署）
#   build_one <app>       — docker compose build 单个 service
#   push_one <app>        — docker push 单个镜像
#   vps_ensure_login      — TCR login 探测（pull cron 失败即 login）
#   vps_pull <app>        — VPS 拉取单个镜像
#   deploy_one_app <app>  — 单 app 全流程编排
#
# 隔离规则（单 app 部署绝不碰其他项目）：
#   - 不清 VPS 目录、不重传其他 app 的 .env（只覆盖写入目标 app 的 .env）
#   - docker compose up -d --no-deps <svc>（cron depends_on learn-together，必须 --no-deps）
#   - smoke test 只测目标 app
#   - docker-compose.yml 与生产不一致时直接拒绝（compose 变了必须走全量部署）
# ============================================================

# ─── 守卫：docker-compose.yml 本地 vs VPS 必须一致 ───
# 单 app 部署只操作一个 service，若 VPS 上是旧 compose，up 会按旧配置拉起其他容器，
# 且 compose 变动本应全量部署——不一致直接拒绝。
ensure_compose_synced() {
  local tmp; tmp=$(mktemp)
  if ! ssh "$VPS" "cat $VPS_PATH/docker-compose.yml" > "$tmp" 2>/dev/null; then
    rm -f "$tmp"
    err "无法读取 VPS docker-compose.yml"
    return 1
  fi
  if ! diff -q "$tmp" "$ROOT/docker-compose.yml" >/dev/null 2>&1; then
    rm -f "$tmp"
    err "docker-compose.yml 本地与 VPS 不一致——禁止单 app 部署。"
    err "先跑 ./scripts/deploy.sh 全量部署同步 compose，再单独部署。"
    return 1
  fi
  rm -f "$tmp"
  info "docker-compose.yml 与生产一致 ✓"
}

# ─── build 单个 service ───
build_one() {
  local app=$1
  info "build $app..."
  # 全输出落日志，docker 退出码直接判断成败（同 build_images 教训：别用 grep 吞退出码）
  if ! DOCKER_BUILDKIT=1 docker compose build --progress=plain "$app" > "/tmp/lernu-build-$app.log" 2>&1; then
    err "$app build 失败 — 最后 50 行构建日志:"
    tail -50 "/tmp/lernu-build-$app.log" >&2
    return 1
  fi
  grep -E 'naming to' "/tmp/lernu-build-$app.log" || true
  # 二次保险：确认镜像已 tag（防止 compose 配置漏 service）
  if ! docker images --format '{{.Repository}}:{{.Tag}}' | grep -q "$REGISTRY/$NAMESPACE/$app:$IMAGE_TAG"; then
    err "镜像缺失: $app (tag $IMAGE_TAG)"
    return 1
  fi
  info "$app build 成功"
}

# ─── push 单个镜像 ───
push_one() {
  local app=$1
  echo -n "  push $app: "
  docker push "$REGISTRY/$NAMESPACE/$app:$IMAGE_TAG" 2>&1 | tail -1
}

# ─── TCR login 探测（首次或 token 过期时 pull 会失败，失败即 login） ───
vps_ensure_login() {
  ssh "$VPS" "cd $VPS_PATH && if ! docker pull $REGISTRY/$NAMESPACE/cron:$IMAGE_TAG >/dev/null 2>&1; then echo 'REDACTED_TCR_PASSWORD' | docker login $REGISTRY -u REDACTED_TCR_USER --password-stdin 2>/dev/null; fi"
}

# ─── VPS 拉取单个镜像（set -o pipefail：pull 失败必须暴露，不能靠 tail 吞掉） ───
vps_pull() {
  local app=$1
  echo -n "  pull $app: "
  ssh "$VPS" "set -o pipefail; cd $VPS_PATH && docker pull $REGISTRY/$NAMESPACE/$app:$IMAGE_TAG 2>&1 | tail -1"
}

# ─── 单 app 部署全流程 ───
deploy_one_app() {
  local app=$1
  echo "=========================================="
  echo " 单 app 部署: $app"
  echo "=========================================="
  ensure_compose_synced || exit 1
  prepare-REDACTED
  build_one "$app" || exit 1
  push_one "$app"
  upload_env_file "$app" || exit 1
  check_invariants || exit 1
  vps_ensure_login
  vps_pull "$app"
  compose_up "" "$app"
  sleep 3
  smoke_test "$app"
  info "✅ $app 部署完成"
}
