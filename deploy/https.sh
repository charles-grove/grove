#!/usr/bin/env bash
# Waits until grovely.xyz is public, gets its certificate and turns on HTTPS. Only touches grovely.xyz.
# Usage: bash deploy/https.sh root@SERVER [minutes to wait]
T="$1"; END=$(( $(date +%s) + ${2:-1} * 60 ))
until ssh -o BatchMode=yes -o ConnectTimeout=15 "$T" 'for d in grovely.xyz www.grovely.xyz; do for z in x.nic.xyz y.nic.xyz z.nic.xyz; do dig +norec NS grovely.xyz @$z | grep -q "status: NOERROR" || exit 1; done; for r in 1.1.1.1 8.8.8.8; do [ -n "$(dig +short $d @$r)" ] || exit 1; done; done' 2>/dev/null; do
  [ "$(date +%s)" -ge "$END" ] && { echo "domain not public yet"; exit 1; }; sleep 60
done
echo "domain is public"
ssh -o BatchMode=yes "$T" '
set -e
A=$(sed -n "s/^account = //p" /etc/letsencrypt/renewal/morvo.trade.conf)
certbot certonly --webroot -w /var/www/grove-acme -d grovely.xyz -d www.grovely.xyz --cert-name grovely.xyz --account "$A" --non-interactive --keep-until-expiring 2>&1 | tail -5
[ -f /etc/letsencrypt/live/grovely.xyz/fullchain.pem ]
C=/etc/nginx/conf.d/grovely.xyz.conf; cp $C /root/.grove-nginx.bak
cat /opt/grove/deploy/grovely.http.conf /opt/grove/deploy/grovely.https.conf > $C
if nginx -t 2>/dev/null; then systemctl reload nginx; echo "https on"; else nginx -t; cp /root/.grove-nginx.bak $C; echo "config rejected, put back"; exit 1; fi' 2>&1 | grep -v "^\*\*"
