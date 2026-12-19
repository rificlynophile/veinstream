#!/bin/sh
set -eu
umask 077
mkdir -p backups
dest="backups/aniverse-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump -Fc --no-owner --file="$dest" "${DATABASE_URL:?}"
pg_restore --list "$dest" >/dev/null
