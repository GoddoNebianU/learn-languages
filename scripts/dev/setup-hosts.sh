#!/bin/sh
# One-time setup for local dev with cross-subdomain SSO.
# Adds dev.lernu.cc pseudo-subdomains to /etc/hosts.
# These are subdomains of the real lernu.cc → cookie domain "lernu.cc" works for SSO.
#
# Usage: sudo sh scripts/dev/setup-hosts.sh
#
# After running, access dev servers at:
#   Portal:      http://dev.lernu.cc:43220
#   Languages:   http://lang.dev.lernu.cc:43221
#   Music:       http://music.dev.lernu.cc:43222
#   Sciences:    http://sci.dev.lernu.cc:43223
#   Together:    http://room.dev.lernu.cc:43224
#
# SSO flow: log in at dev.lernu.cc:43220 → navigate to lang.dev.lernu.cc:43221 → already logged in.
# Cookie domain "lernu.cc" is the parent of all *.dev.lernu.cc subdomains.

set -eu

ENTRY="127.0.0.1 dev.lernu.cc lang.dev.lernu.cc music.dev.lernu.cc sci.dev.lernu.cc room.dev.lernu.cc"

if grep -q "dev.lernu.cc" /etc/hosts 2>/dev/null; then
  echo "dev.lernu.cc entries already exist in /etc/hosts. Remove them first if you need to update."
  exit 0
fi

echo "$ENTRY" >> /etc/hosts
echo "Added dev.lernu.cc subdomains to /etc/hosts."
echo ""
echo "Dev URLs:"
echo "  Portal:      http://dev.lernu.cc:43220"
echo "  Languages:   http://lang.dev.lernu.cc:43221"
echo "  Music:       http://music.dev.lernu.cc:43222"
echo "  Sciences:    http://sci.dev.lernu.cc:43223"
echo "  Together:    http://room.dev.lernu.cc:43224"
