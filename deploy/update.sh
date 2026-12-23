#!/usr/bin/env bash
# Puts a version of Pawprint online: the newest one on main, or the one you name.
#   sudo /opt/pawprint/deploy/update.sh
#   sudo /opt/pawprint/deploy/update.sh 32240a5
# If the new version doesn't start, the previous one and its data come back.
set -euo pipefail

database=/var/lib/pawprint/pawprint.db
backups=/var/lib/pawprint/backups

# Stops with a message if a setting is missing, before touching anything.
check_settings() {
  # Without an https address Pawprint would think it runs on someone's own
  # computer, and use a secret that everyone can read on GitHub.
  if ! grep -q '^APP_URL=https://.' /etc/pawprint.env; then
    echo "APP_URL in /etc/pawprint.env must start with https://" >&2
    exit 1
  fi
}

# Installs what the current version needs, and its service files. The steps are
# joined with && because bash ignores "set -e" in a function used in an "if".
install_version() {
  npm ci --omit=dev --ignore-scripts --no-audit --no-fund &&
    cp deploy/pawprint.service deploy/pawprint-backup.service deploy/pawprint-backup.timer \
      /etc/systemd/system/ &&
    systemctl daemon-reload &&
    systemctl enable pawprint &&
    systemctl enable --now pawprint-backup.timer
}

# Caddy only answers Amazon's distribution, so it needs Amazon's list of addresses.
update_web_server() {
  local ranges
  ranges=$(curl -fsS https://ip-ranges.amazonaws.com/ip-ranges.json |
    jq -r '[(.prefixes[], .ipv6_prefixes[])
      | select(.service == "CLOUDFRONT_ORIGIN_FACING")
      | .ip_prefix // .ipv6_prefix] | join(" ")')
  if [ -z "$ranges" ]; then
    echo "Amazon's list of addresses is empty" >&2
    return 1
  fi
  sed "s|AMAZON_ADDRESSES|$ranges|g" deploy/Caddyfile > /etc/caddy/Caddyfile.new
  caddy validate --config /etc/caddy/Caddyfile.new --adapter caddyfile
  mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile
  systemctl reload-or-restart caddy
}

# Starts Pawprint and waits up to 30 seconds for its sign-in page.
start_and_check() {
  systemctl restart pawprint || return 1
  for _ in $(seq 30); do
    sleep 1
    if curl -fs -o /dev/null http://127.0.0.1:3000/sign-in; then return 0; fi
  done
  journalctl -u pawprint -n 20 --no-pager >&2
  return 1
}

# Everything is inside a function so that bash has read the whole file before
# git replaces it with the new version's.
main() {
  if [ "$(id -u)" -ne 0 ]; then
    echo "Run this with sudo" >&2
    exit 1
  fi
  cd /opt/pawprint
  check_settings

  local previous wanted backup=""
  git fetch --quiet origin
  previous=$(git rev-parse HEAD)
  wanted=$(git rev-parse --verify "${1:-origin/main}^{commit}")

  systemctl stop pawprint 2> /dev/null || true
  if [ -f "$database" ]; then
    if ! systemctl start pawprint-backup; then
      echo "The backup failed, so nothing was updated" >&2
      systemctl start pawprint
      exit 1
    fi
    backup=$(find "$backups" -name 'pawprint-*.db' | sort | tail -n 1)
  fi

  git checkout --quiet --detach "$wanted"
  if install_version && start_and_check; then
    update_web_server
    echo "Pawprint $(git log -1 --format='%h %s') is running"
    return
  fi

  echo "The new version doesn't work" >&2
  if [ -z "$backup" ]; then exit 1; fi
  echo "Going back to $previous" >&2
  git checkout --quiet --detach "$previous"
  install_version
  deploy/restore.sh "$backup"
  exit 1
}

main "$@"
