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

# Labelled as Compose would create it, so the next `up` adopts the volume without a warning.
docker volume create --label "com.docker.compose.project=$project" --label com.docker.compose.volume=stalwart \
  "${project}_stalwart" >/dev/null
docker run --rm -v "${project}_stalwart:/data" -v "$(cd "$source" && pwd):/backup:ro" \
  debian:bookworm-slim sh -c 'find /data -mindepth 1 -delete && tar -C /data -xzf /backup/stalwart.tar.gz'

# A fresh volume gets empty databases from init.sql; each dump replaces its database's contents.
$compose up -d --wait postgres
for dump in "$source"/*.dump; do
  db=$(basename "$dump" .dump)
  $compose exec -T postgres pg_restore -U nexus -d "$db" --clean --if-exists --no-owner --exit-on-error <"$dump"
done
$compose up -d --wait
echo "restore: $source"
