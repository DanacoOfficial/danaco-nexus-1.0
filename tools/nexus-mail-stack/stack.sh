#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-mail-stack/stack.sh
# Responsibility:   Runs the Nexus Mail stack of a stage from the release this file belongs to.
# Dependencies:     docker, docker compose
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Uruchamia stos Nexus Mail etapu z wydania, do którego należy ten plik (jednostka danaco-nexus-mail@<etap>).
#
#   stack.sh staging|production up|stop|down|ps|config
#
# W wydaniu plik leży w deploy/ obok compose/, images.env i images.id (budowa: deploy/steps/build-mail). Projekt Compose to nexus-mail-<etap>:
# compose.yaml z compose.host.yaml i nakładką etapu (production: compose.host-mail.yaml, serwer poczty hosta; staging: compose.host-staging.yaml,
# własny serwer poczty etapu).
# Jawne ustawienia etapu: <DANACO_NEXUS_1_STACK_SETTINGS_DIR>/<etap>.env (z konfiguracji serwera; w nich SECRETS_DIR i DATA_DIR etapu).
# Obrazy wydania wskazuje images.env, a images.id zawiera identyfikatory obrazów z chwili budowy: obraz przestawiony później na inną zawartość
# zatrzymuje uruchomienie. Katalog roboczy bez images.env nie uruchomi stosu.
# PLATFORM_OWNERS (sub kont Nexus Home) pochodzi z SECRETS_DIR/platform-owners.env.
# `up` jako root uruchamia najpierw secrets-permissions.sh (właściciel, prawa i ACL plików sekretów i katalogu poświadczeń serwera poczty).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
compose_dir="$here/compose"
usage() { echo "usage: $0 staging|production up|stop|down|ps|config" >&2; }

stage="${1:-}"
case "$stage" in
  production) overlay=compose.host-mail.yaml ;;
  staging) overlay=compose.host-staging.yaml ;;
  *)
    usage
    exit 2
    ;;
esac
action="${2:-}"
settings_dir="${DANACO_NEXUS_1_STACK_SETTINGS_DIR:?ustaw DANACO_NEXUS_1_STACK_SETTINGS_DIR}"
stage_env="$settings_dir/$stage.env"
for file in "$stage_env" "$here/images.env" "$here/images.id" "$compose_dir/compose.yaml"; do
  if [ ! -f "$file" ]; then
    echo "stack.sh: brak pliku $file (stos działa tylko z wydania zbudowanego przez deploy/steps/build-mail)" >&2
    exit 1
  fi
done
secrets_dir="$(sed -n 's/^SECRETS_DIR=//p' "$stage_env")"
owners="$secrets_dir/platform-owners.env"
env_files=(--env-file "$stage_env")
if [ -f "$owners" ]; then env_files+=(--env-file "$owners"); fi
# Obrazy idą ostatnie, więc zbłąkany wiersz w innych plikach nie wskaże innych obrazów.
env_files+=(--env-file "$here/images.env")
project="nexus-mail-$stage"
compose=(docker compose -p "$project" -f "$compose_dir/compose.yaml" -f "$compose_dir/compose.host.yaml"
  -f "$compose_dir/$overlay")
# Części opcjonalne, włączane, gdy etap ma to, czego wymagają: konta u innych dostawców (klucz pieczętujący w sekretach etapu) i asystent
# (DANACO_NEXUS_1_API_URL w ustawieniach etapu; obraz z images.env).
if [ -s "$secrets_dir/connector_kek" ]; then compose+=(-f "$compose_dir/compose.external-accounts.yaml"); fi
# Powiadomienia push (ADR-0074) wymagają obu plików sekretów, każdy może być pusty (platforma wyłączona).
if [ -f "$secrets_dir/fcm_service_account" ] && [ -f "$secrets_dir/apns_key" ]; then
  compose+=(-f "$compose_dir/compose.push.yaml")
fi
if grep -q '^DANACO_NEXUS_1_API_URL=.' "$stage_env"; then
  compose+=(-f "$compose_dir/compose.host-assistant.yaml")
  # Production: poczta internetowa działa w sieci hosta, więc asystent dołącza do niej (compose.host-mail-assistant.yaml).
  if [ "$stage" = production ]; then compose+=(-f "$compose_dir/compose.host-mail-assistant.yaml"); fi
fi
compose+=("${env_files[@]}")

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

case "$action" in
  up)
    check_images
    # Pliki sekretów są 0640 root:root z ACL dla użytkowników kontenerów, które je czytają, a katalog poświadczeń serwera poczty istnieje
    # z właścicielem, zanim Docker założyłby go jako root.
    if [ "$(id -u)" -eq 0 ]; then
      bash "$here/secrets-permissions.sh" "$stage"
    else
      echo "warning: nie root, prawa sekretów niesprawdzone (secrets-permissions.sh $stage)" >&2
    fi
    exec "${compose[@]}" up -d --wait --remove-orphans
    ;;
  stop) exec "${compose[@]}" stop ;;
  # Usuwa kontenery i sieć; dane leżą w katalogu etapu.
  down) exec "${compose[@]}" down ;;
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
