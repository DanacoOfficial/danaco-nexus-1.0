#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/nexus-home/run.sh
# Responsibility:   Implements run.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Testy przeglądarkowe Nexus Home: tymczasowa baza SQLite i katalogi w $TMPDIR, serwery zatrzymywane po testach.
# Użycie: tests/e2e/nexus-home/run.sh [argumenty playwright test]; wymaga środowiska services/nexus-home/.venv.
set -euo pipefail
KAT="$(cd "$(dirname "$0")" && pwd)"
cd "$KAT"
if [ ! -x node_modules/.bin/playwright ]; then
  npm install --no-audit --no-fund --loglevel=error
fi
E2E_DANE="$(mktemp -d "${TMPDIR:-/tmp}/nexus-home-e2e.XXXXXX")"
export E2E_DANE
trap 'rm -rf "$E2E_DANE"' EXIT
# Poczta systemowa idzie do Mailpita przez STARTTLS z logowaniem, jak do serwera poczty produkcji:
# certyfikat na 127.0.0.1 tylko na czas testów, zaufany przez zaplecze (SSL_CERT_FILE).
export E2E_PORT_SMTP="${E2E_PORT_SMTP:-19103}" E2E_PORT_POCZTY="${E2E_PORT_POCZTY:-19104}"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 -subj "/CN=127.0.0.1" \
  -addext "subjectAltName=IP:127.0.0.1" -keyout "$E2E_DANE/smtp.key" -out "$E2E_DANE/smtp.pem" 2>/dev/null
(
  umask 077
  printf 'noreply@danaco-nexus.pl:haslo-e2e-poczty\n' >"$E2E_DANE/smtp-passwords"
  printf '{"login": "noreply@danaco-nexus.pl", "password": "haslo-e2e-poczty", "smtp_host": "127.0.0.1", "smtp_port": %s, "smtp_security": "starttls"}\n' \
    "$E2E_PORT_SMTP" >"$E2E_DANE/poczta-systemowa.json"
)
# Klucz szyfrujący sekrety aplikacji uwierzytelniających (drugi składnik logowania), tylko na czas testów.
DANACO_NEXUS_1_HOME_MFA_KEY_FILE="$E2E_DANE/mfa-key" ../../../services/nexus-home/.venv/bin/nexus-home-cli mfa-klucz utworz >/dev/null
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-${DANACO_NEXUS_1_PROGRAMS_DIR:?ustaw DANACO_NEXUS_1_PROGRAMS_DIR albo PLAYWRIGHT_BROWSERS_PATH}/web/playwright}"
node_modules/.bin/playwright test "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
