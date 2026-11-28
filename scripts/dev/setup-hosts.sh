#!/bin/sh
# 本地 dev 跨子域 SSO 的一次性设置。
# 将 dev.lernu.cc 伪子域名加入 /etc/hosts。
# 这些是真实 lernu.cc 的子域名 → cookie domain "lernu.cc" 对 SSO 生效。
#
# 用法: sudo sh scripts/dev/setup-hosts.sh
#
# 运行后，通过以下地址访问 dev 服务器：
#   Server / API: http://dev.lernu.cc:43220
#   Portal:       http://dev.lernu.cc:43230
#   Languages:    http://lang.dev.lernu.cc:43231
#   Music:        http://music.dev.lernu.cc:43232
#
# SSO 流程: 在 http://dev.lernu.cc:43230 登录 → 导航到 lang.dev.lernu.cc:43231 → 已是登录状态。
# Cookie domain "lernu.cc" 是所有 *.dev.lernu.cc 子域名的父域。

set -eu

ENTRY="127.0.0.1 dev.lernu.cc lang.dev.lernu.cc music.dev.lernu.cc"

if grep -q "dev.lernu.cc" /etc/hosts 2>/dev/null; then
  echo "dev.lernu.cc 条目已存在于 /etc/hosts。如需更新请先手动删除。"
  exit 0
fi

echo "$ENTRY" >> /etc/hosts
echo "已将 dev.lernu.cc 子域名写入 /etc/hosts。"
echo ""
echo "Dev URL："
echo "  Server / API: http://dev.lernu.cc:43220"
echo "  Portal:       http://dev.lernu.cc:43230"
echo "  Languages:    http://lang.dev.lernu.cc:43231"
echo "  Music:        http://music.dev.lernu.cc:43232"
