#!/usr/bin/env bash
# Replaces Pawprint's database with a backup. The current one is kept next to it.
#   sudo /opt/pawprint/deploy/restore.sh /var/lib/pawprint/backups/pawprint-....db
set -euo pipefail

database=/var/lib/pawprint/pawprint.db

if [ "$(id -u)" -ne 0 ] || [ ! -f "${1:-}" ]; then
  echo "Usage: sudo $0 <backup file>" >&2
  exit 1
fi

systemctl stop pawprint
if [ -f "$database" ]; then mv "$database" "$database.before-restore"; fi
# SQLite's leftovers belong to the old database and would damage the restored one.
rm -f "$database-journal" "$database-wal" "$database-shm"
install -o pawprint -g pawprint -m 600 "$1" "$database"
systemctl start pawprint
echo "Restored $1. The database from before is $database.before-restore"
