#!/bin/sh
# Consistent backup of a Compose installation into one directory:
#   postgres.sql.gz  — pg_dumpall of all Nexus databases (roles included),
#   stalwart.tar.gz  — the Stalwart data volume (RocksDB) taken with the server paused,
#   secrets.tar.gz   — ./compose/secrets, TLS and DKIM keys,
#   SHA256SUMS       — checksums verified by restore.sh.
# Usage: backup/backup.sh <target-directory>   (run from the repository root; COMPOSE overrides the command)
set -eu

target=${1:?target directory required}
compose=${COMPOSE:-docker compose -f compose/compose.yaml}
project=$($compose config --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).name))')
mkdir -p "$target"
chmod 700 "$target"

$compose exec -T postgres pg_dumpall -U nexus --clean --if-exists | gzip -9 >"$target/postgres.sql.gz"

# RocksDB is copied while Stalwart is paused, so the files form one consistent state.
$compose pause stalwart
trap '$compose unpause stalwart' EXIT
docker run --rm -v "${project}_stalwart:/data:ro" -v "$(cd "$target" && pwd):/backup" \
  debian:bookworm-slim tar -C /data -czf /backup/stalwart.tar.gz .
$compose unpause stalwart
trap - EXIT

tar -C compose -czf "$target/secrets.tar.gz" secrets tls dkim
(cd "$target" && sha256sum postgres.sql.gz stalwart.tar.gz secrets.tar.gz >SHA256SUMS)
chmod 600 "$target"/*
echo "backup: $target"
