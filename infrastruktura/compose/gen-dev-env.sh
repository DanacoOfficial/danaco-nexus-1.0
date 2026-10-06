#!/usr/bin/env bash
# Generates development secrets for the local stack into .env (git-ignored) and a development
# CUP key for the update server. Never used for production (secrets come from the secret store).
set -euo pipefail
cd "$(dirname "$0")"
if [[ -f .env ]]; then
  echo ".env exists; remove it to regenerate" >&2
  exit 1
fi
rand() { openssl rand -base64 "$1" | tr -d '\n'; }
umask 077
cat > .env <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 24)
MINIO_PASSWORD=$(openssl rand -hex 24)
NEXUS_KEK=dev-1:$(rand 32)
CSRF_SECRET=$(rand 32)
EOF
keys=../update-server/dev-keys
mkdir -p "${keys}"
if [[ ! -f "${keys}/cup-1.pem" ]]; then
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "${keys}/cup-1.pem"
  openssl pkey -in "${keys}/cup-1.pem" -pubout -outform DER | base64 -w0 > "${keys}/cup-1.spki.b64"
  echo "New CUP key: set nexus_cup_public_key = \"$(cat "${keys}/cup-1.spki.b64")\" in args.gn" >&2
fi
[[ -f "${keys}/releases.json" ]] || echo '[]' > "${keys}/releases.json"
chmod a+r "${keys}"/*
echo "wrote .env"
