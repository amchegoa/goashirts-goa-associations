#!/bin/bash
# Nightly game database backup: dump -> check -> compress -> encrypt -> upload -> prune. Runs as root from goa-backup.timer.
# Settings: /etc/goashirts/backup.env (AGE_RECIPIENT, REMOTE). The server cannot decrypt its own backups.
set -euo pipefail
umask 077
. /etc/goashirts/backup.env
: "${AGE_RECIPIENT:?}" "${REMOTE:?}"
DIR=/var/backups/goashirts; TMP=""
trap 'echo "BACKUP FAILED (line $LINENO)"; rm -f "$TMP"; exit 1' ERR
mkdir -p "$DIR"; chmod 700 "$DIR"
OUT="$DIR/goashirts-$(TZ=Asia/Kolkata date +%Y-%m-%d-%H%M).sql.gz.age"
TMP=$(mktemp "$DIR/.dump.XXXXXX")
docker exec goa-postgres pg_dump -U postgres --no-owner --no-acl goashirts > "$TMP"
tail -n 8 "$TMP" | grep -- '-- PostgreSQL database dump complete' >/dev/null
TABLES=$(grep -c '^CREATE TABLE' "$TMP"); [ "$TABLES" -ge 7 ]
echo "dump ok: $(stat -c %s "$TMP") bytes, $TABLES tables"
gzip -9 -c "$TMP" | age -r "$AGE_RECIPIENT" > "$OUT.part"; mv "$OUT.part" "$OUT"; rm -f "$TMP"
rclone copy "$OUT" "$REMOTE/daily/" --retries 5
rclone check "$DIR" "$REMOTE/daily/" --one-way --include "$(basename "$OUT")" 2>/dev/null
rclone delete "$REMOTE/daily/" --min-age 30d
find "$DIR" -maxdepth 1 -name 'goashirts-*.sql.gz.age' -mtime +7 -delete
echo "BACKUP OK $(basename "$OUT")"
