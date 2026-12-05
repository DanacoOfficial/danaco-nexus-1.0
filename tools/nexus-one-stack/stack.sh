#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-one-stack/stack.sh
# Responsibility:   Runs the Nexus One stack of a stage from the release this file belongs to.
# Dependencies:     docker, docker compose
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Uruchamia stos Nexus One etapu z wydania, do którego należy ten plik (jednostki danaco-nexus-one@<etap>, danaco-nexus-one-threats@<etap>).
#
#   stack.sh staging|production up|stop|down|threats|ps|config
#
# W wydaniu plik leży w deploy/ obok compose.yaml, images.env i images.id (budowa: deploy/steps/build-one). Projekt Compose to
# nexus-one-<etap>. Zmienne z jednostki (wartości z konfiguracji serwera, repozytorium nie zna ścieżek hosta):
#   DANACO_NEXUS_1_PROJECT_DIR         katalog projektu; dane etapu: <katalog>/data/<etap>/one (DATA_DIR stosu)
#   DANACO_NEXUS_1_SECRETS_DIR         korzeń sekretów; sekrety etapu: <korzeń>/nexus-one/<etap>.env, klucz CUP: <korzeń>/nexus-one/cup-2.pem
#   DANACO_NEXUS_1_STACK_SETTINGS_DIR  katalog jawnych ustawień etapów: <katalog>/<etap>.env (adresy, porty, pliki sekretów synchronizacji)
# Obrazy wydania wskazuje images.env, a images.id zawiera identyfikatory obrazów z chwili budowy: obraz przestawiony później na inną
# zawartość zatrzymuje uruchomienie. Katalog roboczy bez images.env nie uruchomi stosu.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
usage() { echo "usage: $0 staging|production up|stop|down|threats|ps|config" >&2; }

stage="${1:-}"
case "$stage" in
  staging | production) ;;
  *)
    usage
    exit 2
    ;;
esac
action="${2:-}"

project_dir="${DANACO_NEXUS_1_PROJECT_DIR:?ustaw DANACO_NEXUS_1_PROJECT_DIR}"
secrets_dir="${DANACO_NEXUS_1_SECRETS_DIR:?ustaw DANACO_NEXUS_1_SECRETS_DIR}"
settings_dir="${DANACO_NEXUS_1_STACK_SETTINGS_DIR:?ustaw DANACO_NEXUS_1_STACK_SETTINGS_DIR}"
settings="$settings_dir/$stage.env"
secrets="$secrets_dir/nexus-one/$stage.env"
for file in "$settings" "$secrets" "$here/images.env" "$here/images.id" "$here/compose.yaml"; do
  if [ ! -f "$file" ]; then
    echo "stack.sh: brak pliku $file (stos działa tylko z wydania zbudowanego przez deploy/steps/build-one)" >&2
    exit 1
  fi
done
export DANACO_NEXUS_1_PROJECT_DIR DANACO_NEXUS_1_SECRETS_DIR DATA_DIR="$project_dir/data/$stage/one"

# Obrazy tagu wydania muszą być tymi, z którymi zbudowano wydanie.
check_images() {
  local image expected current
  while read -r image expected; do
    current="$(docker image inspect --format '{{.Id}}' "$image" 2>/dev/null || true)"
    if [ "$current" != "$expected" ]; then
      echo "stack.sh: obraz $image to ${current:-brak obrazu}, a przy budowie był $expected: zbuduj wydanie ponownie" >&2
      exit 1
    fi
  done < "$here/images.id"
}

# Obrazy idą ostatnie, więc zbłąkany wiersz w innych plikach nie wskaże innych obrazów.
project="nexus-one-$stage"
compose=(docker compose -p "$project" -f "$here/compose.yaml" --env-file "$settings" --env-file "$secrets" --env-file "$here/images.env")

case "$action" in
  up)
    check_images
    exec "${compose[@]}" up -d --wait --remove-orphans
    ;;
  stop) exec "${compose[@]}" stop ;;
  # Usuwa kontenery i sieć; dane leżą w katalogu etapu.
  down) exec "${compose[@]}" down ;;
  threats) exec "${compose[@]}" exec -T update-server node dist/update-threats.js ;;
  ps) exec "${compose[@]}" ps ;;
  config) exec "${compose[@]}" config --quiet ;;
  *)
    usage
    exit 2
    ;;
esac

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
