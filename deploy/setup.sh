#!/usr/bin/env bash
# Prepares a new Ubuntu 24.04 server for Pawprint. Run it once, as described in
# docs/deployment.md. Running it again is safe: it keeps the settings and data.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this with sudo" >&2
  exit 1
fi
cd /opt/pawprint

echo "== Overflow memory, so updates don't run out of it"
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi
swapon -a

echo "== Node.js (runs Pawprint) and Caddy (the web server in front of it)"
nodesource_key=/usr/share/keyrings/nodesource.gpg
caddy_key=/usr/share/keyrings/caddy-stable-archive-keyring.gpg
apt-get update
apt-get install -y ca-certificates curl gnupg jq
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o "$nodesource_key"
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o "$caddy_key"
chmod 644 "$nodesource_key" "$caddy_key"
echo "deb [signed-by=$nodesource_key] https://deb.nodesource.com/node_24.x nodistro main" \
  > /etc/apt/sources.list.d/nodesource.list
echo "deb [signed-by=$caddy_key] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" \
  > /etc/apt/sources.list.d/caddy-stable.list
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs caddy unattended-upgrades

echo "== Automatic updates, with a restart at 03:30 UTC when one is needed"
cat > /etc/apt/apt.conf.d/52pawprint << 'END'
Unattended-Upgrade::Origins-Pattern {
  "site=deb.nodesource.com";
  "site=dl.cloudsmith.io";
};
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "03:30";
END

echo "== A user that can only run Pawprint"
if ! id pawprint > /dev/null 2>&1; then
  useradd --system --home-dir /var/lib/pawprint --shell /usr/sbin/nologin pawprint
fi

if [ ! -f /etc/pawprint.env ]; then
  echo "== The settings file, with a fresh secret"
  install -m 600 /dev/null /etc/pawprint.env
  cat > /etc/pawprint.env << END
# Pawprint's settings; .env.example explains them. Never copy this file anywhere.
# After changing it: sudo systemctl restart pawprint
APP_URL=
ALLOWED_EMAILS=
EMAIL_FROM=
AWS_REGION=eu-north-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AUTH_SECRET=$(openssl rand -base64 32)
END
fi

echo
echo "The server is ready. Next: fill in /etc/pawprint.env, then run deploy/update.sh"
