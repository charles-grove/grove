#!/usr/bin/env bash
# Sends Grove to the server and restarts only Grove. Never sends data/, .env or ref/.
# Usage: bash deploy/deploy.sh root@SERVER
set -euo pipefail
cd "$(dirname "$0")/.."; T="$1"
npx vite build >/dev/null
tar czf - dist server shared deploy package.json package-lock.json | ssh -o BatchMode=yes "$T" '
set -e
id grove >/dev/null 2>&1 || useradd --system --home-dir /opt/grove --no-create-home --shell /sbin/nologin grove
rm -rf /opt/grove/next; mkdir -p /opt/grove/next /opt/grove/data; tar xzf - -C /opt/grove/next --no-same-owner
cd /opt/grove
if ! cmp -s next/package-lock.json package-lock.json || [ ! -d node_modules ]; then
  (cd next && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error); rm -rf node_modules; mv next/node_modules .
fi
rm -rf dist server shared deploy; mv next/* .; rm -rf next
chown -R root:grove /opt/grove; chmod -R u=rwX,g=rX,o= /opt/grove; chown -R grove:grove data; chmod 700 data
cp deploy/grove.service /etc/systemd/system/grove.service; systemctl daemon-reload; systemctl enable grove >/dev/null 2>&1; systemctl restart grove
for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs -o /dev/null http://127.0.0.1:5992/ && break; sleep 1; done
systemctl is-active grove; curl -s -o /dev/null -w "app %{http_code}\n" http://127.0.0.1:5992/app.html'
