#!/bin/sh
# Restores a backup made by backup.sh into a stopped (or fresh) Compose installation:
# verifies checksums, restores secrets and keys, the Stalwart volume and the databases, then starts all.
# Usage: backup/restore.sh <backup-directory>   (run from the repository root)
set -eu

source=${1:?backup directory required}
compose=${COMPOSE:-docker compose -f compose/compose.yaml}
(cd "$source" && sha256sum -c --quiet SHA256SUMS)
project=$($compose config --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).name))')

$compose down
tar -C compose -xzf "$source/secrets.tar.gz"

docker volume create "${project}_stalwart" >/dev/null
docker run --rm -v "${project}_stalwart:/data" -v "$(cd "$source" && pwd):/backup:ro" \
  debian:bookworm-slim sh -c 'find /data -mindepth 1 -delete && tar -C /data -xzf /backup/stalwart.tar.gz'

$compose up -d --wait postgres
gunzip -c "$source/postgres.sql.gz" | $compose exec -T postgres psql -q -U nexus -d postgres -v ON_ERROR_STOP=1 >/dev/null
$compose up -d --wait
echo "restore: $source"
