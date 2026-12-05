#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Module:           tools/nexus/nexus-cli.sh
# Responsibility:   Runs nexus.cli of the release with the stage configuration and the service account.
# Dependencies:     bash, sudo (only when the caller is not the service account)
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Polecenia administracyjne Danaco Nexus z uprawnieniami usługi i konfiguracją etapu. Wydanie nexus zawiera
# skrypt jako deploy/nexus-cli.sh, a polecenia uruchamia się z katalogu wydania, na przykład:
#   deploy/nexus-cli.sh doctor [--online]
#   deploy/nexus-cli.sh alerts
#   deploy/nexus-cli.sh --staging schemat --stan
#
# Kod i środowisko Pythona pochodzą z wydania, w którym leży skrypt (services/nexus-api/.venv), a nie z drzewa
# roboczego: `schemat --migruj` zmienia schemat bazy, więc kod spoza wydania mógłby go zmienić po swojemu.
# Bez opcji --staging polecenie dotyczy etapu production.
#
# Parametry (wartości z konfiguracji serwera; skrypt nie zawiera stałych hosta):
#   DANACO_NEXUS_1_SERVICE_USER   konto usługi etapu; gdy ustawione, a wywołujący jest kimś innym, skrypt przechodzi na to konto przez sudo
#   DANACO_NEXUS_1_CONFIG_FILES   pliki środowiska etapu po dwukropku (pierwszeństwo przed katalogiem sekretów)
#   DANACO_NEXUS_1_SECRETS_DIR    katalog sekretów; pliki <katalog>/nexus/<etap>/nexus.env i <katalog>/nexus/<etap>/<etap>.env
#   DANACO_NEXUS_1_DATA_DIR       katalog danych etapu (z plików środowiska); staje się HOME polecenia
# Gdy jednostka systemd wczytała pliki środowiska przez EnvironmentFile (DANACO_NEXUS_1_DATABASE_URL jest ustawione),
# skrypt nie czyta ich ponownie. Pliki są czytane jak EnvironmentFile (wiersze KLUCZ=wartość, cudzysłowy zdejmowane),
# bez wykonywania ich treści. Wartości nie są wypisywane.
set -euo pipefail

release_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
stage=production
if [ "${1:-}" = "--staging" ]; then
  stage=staging
  shift
fi

if [ -n "${DANACO_NEXUS_1_SERVICE_USER:-}" ] && [ "$(id -un)" != "$DANACO_NEXUS_1_SERVICE_USER" ]; then
  # sudo czyści środowisko, więc parametry przekazujemy wprost.
  forwarded=("DANACO_NEXUS_1_SERVICE_USER=$DANACO_NEXUS_1_SERVICE_USER")
  for name in DANACO_NEXUS_1_CONFIG_FILES DANACO_NEXUS_1_SECRETS_DIR; do
    if [ -n "${!name:-}" ]; then
      forwarded+=("$name=${!name}")
    fi
  done
  stage_args=()
  if [ "$stage" = "staging" ]; then
    stage_args=(--staging)
  fi
  exec sudo -u "$DANACO_NEXUS_1_SERVICE_USER" env "${forwarded[@]}" "${BASH_SOURCE[0]}" "${stage_args[@]}" "$@"
fi

load_environment() { # file: ładuje wiersze KLUCZ=wartość bez wykonywania treści pliku
  local file="$1" line key value
  [ -r "$file" ] || { echo "nexus-cli: brak dostępu do pliku środowiska ${file}" >&2; exit 1; }
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      [A-Za-z_]*=*)
        key="${line%%=*}"
        value="${line#*=}"
        value="${value#\"}"
        value="${value%\"}"
        export "$key=$value"
        ;;
    esac
  done < "$file"
}

if [ -z "${DANACO_NEXUS_1_DATABASE_URL:-}" ]; then
  if [ -n "${DANACO_NEXUS_1_CONFIG_FILES:-}" ]; then
    IFS=: read -ra config_files <<< "$DANACO_NEXUS_1_CONFIG_FILES"
  elif [ -n "${DANACO_NEXUS_1_SECRETS_DIR:-}" ]; then
    config_files=("${DANACO_NEXUS_1_SECRETS_DIR}/nexus/${stage}/nexus.env" "${DANACO_NEXUS_1_SECRETS_DIR}/nexus/${stage}/${stage}.env")
  else
    echo "nexus-cli: ustaw DANACO_NEXUS_1_CONFIG_FILES albo DANACO_NEXUS_1_SECRETS_DIR (konfiguracja etapu ${stage})" >&2
    exit 1
  fi
  for file in "${config_files[@]}"; do
    load_environment "$file"
  done
fi

api_dir="${release_dir}/services/nexus-api"
python="${api_dir}/.venv/bin/python"
if [ ! -x "$python" ]; then
  echo "nexus-cli: wydanie ${release_dir} nie ma środowiska Pythona (${python})" >&2
  exit 1
fi

# Po konfiguracji, żeby jej wpisy nie podmieniły katalogu domowego ani źródła kodu.
if [ -n "${DANACO_NEXUS_1_DATA_DIR:-}" ]; then
  export HOME="$DANACO_NEXUS_1_DATA_DIR" CLAUDE_CODE_TMPDIR="$DANACO_NEXUS_1_DATA_DIR/tmp"
fi
export PYTHONPATH="$api_dir" PYTHONDONTWRITEBYTECODE=1
# Ścieżki względne w argumentach liczą się od korzenia wydania; -P: bieżący katalog nie trafia na sys.path.
cd "$release_dir"
exec "$python" -P -m nexus.cli "$@"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
