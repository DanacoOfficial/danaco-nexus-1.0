#!/usr/bin/env bash
# Validates nginx/nexus.conf with `nginx -t` in the nginx image: throwaway self-signed certificates
# for every host and static addresses for the upstream names.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT

hosts=(account sync cloud assistant update my)
for host in "${hosts[@]}"; do
  dir="${work}/tls/${host}.nexus-one.app"
  mkdir -p "${dir}"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 \
    -subj "/CN=${host}.nexus-one.app" -keyout "${dir}/privkey.pem" -out "${dir}/fullchain.pem" \
    2> /dev/null
done
chmod -R a+rX "${work}"

docker run --rm \
  --add-host account-api:127.0.0.1 --add-host sync-api:127.0.0.1 \
  --add-host cloud-api:127.0.0.1 --add-host assistant-api:127.0.0.1 \
  --add-host update-server:127.0.0.1 \
  -v "${root}/nginx/nexus.conf:/etc/nginx/conf.d/default.conf:ro" \
  -v "${root}/compose/portal-headers.conf:/etc/nginx/portal-headers.conf:ro" \
  -v "${work}/tls:/etc/nginx/tls:ro" \
  nginx:1.29-alpine nginx -t
