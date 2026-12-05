#!/bin/sh
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/scripts/dev-keys.sh
# Responsibility:   Implements dev-keys.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Local CA, mail server certificate and DKIM keys for a development or test installation
# (production uses a public certificate and keys from the operator). Existing files are kept.
# Usage: scripts/dev-keys.sh <mail-hostname> <domain>...
set -eu

host=${1:?mail hostname required}
shift
tls=compose/tls
mkdir -p "$tls"
if [ ! -f "$tls/mail.crt" ]; then
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 30 -subj '/CN=Nexus Mail dev CA' \
    -keyout "$tls/ca.key" -out "$tls/ca.crt" 2>/dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=$host" \
    -keyout "$tls/mail.key" -out "$tls/mail.csr" 2>/dev/null
  printf 'subjectAltName=DNS:%s,DNS:stalwart\n' "$host" >"$tls/mail.ext"
  openssl x509 -req -in "$tls/mail.csr" -CA "$tls/ca.crt" -CAkey "$tls/ca.key" -CAcreateserial -days 30 \
    -extfile "$tls/mail.ext" -out "$tls/mail.crt" 2>/dev/null
  rm -f "$tls/mail.csr" "$tls/mail.ext" "$tls/ca.srl" "$tls/ca.key"
fi

for domain in "$@"; do
  dir=compose/dkim/$domain
  mkdir -p "$dir"
  [ -f "$dir/rsa.key" ] || openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$dir/rsa.key" 2>/dev/null
  [ -f "$dir/ed25519.key" ] || openssl genpkey -algorithm ED25519 -out "$dir/ed25519.key" 2>/dev/null
done
# The containers run as unprivileged users that must read the keys.
chmod 644 "$tls"/*.crt "$tls/mail.key" compose/dkim/*/*.key
echo "dev keys: $tls, compose/dkim"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
