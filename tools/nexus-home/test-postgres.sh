#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-home/test-postgres.sh
# Responsibility:   Implements test-postgres.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Stały klaster PostgreSQL testów Nexus Home (decyzja D22): kontener Docker na 127.0.0.1:15433,
# z którego korzystają testy (NEXUS_HOME_TEST_POSTGRES_URL) i kontrola wydań (tools/nexus/release-checks/aplikacja.sh).
# Testy zakładają i usuwają własne bazy, więc rola testów ma CREATEDB, a nie jest superużytkownikiem.
# Klaster nie przechowuje danych etapów; fsync jest wyłączony (dane testów są jednorazowe).
#
#   deploy/test-postgres.sh zaloz   — tworzy kontener, rolę i regułę dostępu (bez zmian, gdy kontener jest)
#   deploy/test-postgres.sh stan    — kod 0, gdy klaster przyjmuje połączenia roli testów
#   deploy/test-postgres.sh adres   — wypisuje NEXUS_HOME_TEST_POSTGRES_URL
set -euo pipefail

KONTENER="${NEXUS_HOME_TEST_POSTGRES_KONTENER:-nexus-home-test-postgres}"
PORT="${NEXUS_HOME_TEST_POSTGRES_PORT:-15433}"
OBRAZ="${NEXUS_HOME_TEST_POSTGRES_OBRAZ:-postgres:18-alpine}"
ROLA=nexus_home_test
ADRES="postgresql+asyncpg://$ROLA@127.0.0.1:$PORT/postgres"

uzycie() {
  echo "Użycie: $0 zaloz|stan|adres" >&2
  exit 2
}

stan() {
  docker exec "$KONTENER" psql -qAt -h 127.0.0.1 -U "$ROLA" -d postgres -c 'SELECT 1' >/dev/null
}

zaloz() {
  if docker container inspect "$KONTENER" >/dev/null 2>&1; then
    echo "Kontener $KONTENER już istnieje — bez zmian."
    return 0
  fi
  # Hasło superużytkownika jest losowe i nigdzie niezapisane: dostęp administracyjny tylko przez
  # gniazdo w kontenerze (docker exec), przez TCP łączy się wyłącznie rola testów.
  docker run -d --name "$KONTENER" --restart unless-stopped \
    --memory 1g --cpus 2 --shm-size 256m \
    -p "127.0.0.1:$PORT:5432" \
    -v "$KONTENER:/var/lib/postgresql" \
    -e POSTGRES_PASSWORD="$(head -c 32 /dev/urandom | base64 | tr -d '/+=')" \
    "$OBRAZ" -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c max_connections=120 >/dev/null
  local proba
  for proba in $(seq 1 60); do
    if docker exec "$KONTENER" pg_isready -q -U postgres 2>/dev/null &&
      docker exec "$KONTENER" psql -qAt -U postgres -c 'SELECT 1' >/dev/null 2>&1; then
      break
    fi
    if [ "$proba" -eq 60 ]; then
      echo "Klaster $KONTENER nie wstał w 60 s." >&2
      exit 1
    fi
    sleep 1
  done
  docker exec "$KONTENER" psql -q -v ON_ERROR_STOP=1 -U postgres \
    -c "CREATE ROLE $ROLA LOGIN CREATEDB CONNECTION LIMIT 100"
  docker exec -u postgres "$KONTENER" sh -c \
    "sed -i '1i host all $ROLA all trust' \"\$PGDATA/pg_hba.conf\""
  docker exec "$KONTENER" psql -qAt -U postgres -c 'SELECT pg_reload_conf()' >/dev/null
  stan
  echo "Klaster testów: $ADRES"
}

case "${1:-}" in
  zaloz) zaloz ;;
  stan) stan ;;
  adres) echo "$ADRES" ;;
  *) uzycie ;;
esac

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
