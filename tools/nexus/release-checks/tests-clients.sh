#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/release-checks/tests-clients.sh
# Responsibility:   Implements tests-clients.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Testy klientów aplikacji — pulpitu (desktop) i rozszerzenia (extension) — w kontroli wydań.
#
#   tools/nexus/release-checks/tests-clients.sh <katalog klienta>...
#
# W każdym katalogu: zależności z blokady, `npm run --if-present typecheck` (rozszerzenie:
# tsc --noEmit) i `npm test`. Pełne wyjście idzie na standardowe wyjście, a podsumowanie
# (przypadki, zaliczone, pominięte, niezaliczone) i ostrzeżenia na standardowe wyjście błędów:
# build.sh kieruje pierwsze do dziennika wydania, drugie do dziennika i na ekran. Kod ≠ 0,
# gdy zawiódł którykolwiek krok, testy nie wykonały ani jednego przypadku albo node_modules
# rozjechały się z package-lock.json.
#
# Zależności: katalog bez node_modules (kopia z build-copy.sh, świeże drzewo) dostaje
# `npm ci` — nikomu nic nie zabiera. Istniejących node_modules (drzewo wspólne) skrypt nie
# przeinstalowuje, bo `npm ci` usunąłby je komuś, kto akurat buduje rozszerzenie albo pulpit;
# sprawdza tylko dryf (narzedzia/check/drift-node-modules.mjs) i przy rozjeździe odmawia.
# Testy pulpitu to czysty Node (node --test) — binarki Electrona nie pobieramy.
set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DRYF="$KORZEN/narzedzia/check/drift-node-modules.mjs"

if [ $# -eq 0 ]; then
  echo "Podaj katalog klienta, np.: $0 desktop extension" >&2
  exit 2
fi

# Ile przypadków naprawdę się wykonało. node --test (reporter spec albo tap) kończy
# podsumowaniem „ℹ tests 115”, „ℹ pass 113”, „ℹ fail 0”, „ℹ skipped 2”; vitest wierszem
# „Tests  1 failed | 72 passed (73)”. Alternatywa (ℹ|#), nie klasa znaków: „ℹ” to trzy bajty,
# a w ustawieniach regionalnych C klasa [ℹ#] dopasowałaby jeden.
podsumuj() {
  local czysty linia
  czysty="$(sed -E 's/\x1b\[[0-9;]*m//g' "$1")"
  PRZYPADKI="$(sed -nE 's/^(ℹ|#) tests ([0-9]+)$/\2/p' <<<"$czysty" | tail -n 1)"
  if [ -n "$PRZYPADKI" ]; then
    ZALICZONE="$(sed -nE 's/^(ℹ|#) pass ([0-9]+)$/\2/p' <<<"$czysty" | tail -n 1)"
    POMINIETE="$(sed -nE 's/^(ℹ|#) skipped ([0-9]+)$/\2/p' <<<"$czysty" | tail -n 1)"
    NIEZALICZONE="$(sed -nE 's/^(ℹ|#) fail ([0-9]+)$/\2/p' <<<"$czysty" | tail -n 1)"
  else
    linia=" $(sed -nE '/^ *Tests +[0-9]/p' <<<"$czysty" | tail -n 1)"
    PRZYPADKI="$(sed -nE 's/.*\(([0-9]+)\) *$/\1/p' <<<"$linia")"
    ZALICZONE="$(sed -nE 's/.*[^0-9]([0-9]+) passed.*/\1/p' <<<"$linia")"
    POMINIETE="$(sed -nE 's/.*[^0-9]([0-9]+) skipped.*/\1/p' <<<"$linia")"
    NIEZALICZONE="$(sed -nE 's/.*[^0-9]([0-9]+) failed.*/\1/p' <<<"$linia")"
  fi
}

KOD_CALOSCI=0
for katalog in "$@"; do
  nazwa="$(basename "$katalog")"
  if [ ! -f "$katalog/package.json" ]; then
    echo "$nazwa: nie ma $katalog/package.json" >&2
    KOD_CALOSCI=1
    continue
  fi

  if [ -d "$katalog/node_modules" ]; then
    if ! node "$DRYF" "$katalog" >&2; then
      KOD_CALOSCI=1
      continue
    fi
  else
    echo "$nazwa: brak node_modules — npm ci z package-lock.json" >&2
    if ! ( cd "$katalog" && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci --prefer-offline --no-audit --no-fund ) 2>&1; then
      echo "$nazwa: npm ci nie powiodło się (wyjście w dzienniku)" >&2
      KOD_CALOSCI=1
      continue
    fi
  fi

  if ! ( cd "$katalog" && npm run --if-present typecheck ) 2>&1; then
    echo "$nazwa: kontrola typów nie przeszła (wyjście w dzienniku)" >&2
    KOD_CALOSCI=1
    continue
  fi

  WYNIK="$(mktemp)"
  kod=0
  ( cd "$katalog" && npm test ) >"$WYNIK" 2>&1 || kod=$?
  cat "$WYNIK"
  podsumuj "$WYNIK"
  rm -f "$WYNIK"
  printf '%s: przypadków %s, zaliczonych %s, pominiętych %s, niezaliczonych %s\n' "$nazwa" \
    "${PRZYPADKI:-?}" "${ZALICZONE:-0}" "${POMINIETE:-0}" "${NIEZALICZONE:-0}" >&2
  if [ "$kod" -ne 0 ]; then
    echo "$nazwa: testy nie przeszły (kod $kod, wyjście w dzienniku)" >&2
    KOD_CALOSCI=1
  elif [ -z "$PRZYPADKI" ]; then
    echo "$nazwa: UWAGA — nie odczytano liczby przypadków (inny format wyjścia?); wynik według kodu wyjścia" >&2
  elif [ "$PRZYPADKI" -eq 0 ]; then
    # node --test bez ani jednego pasującego pliku kończy się kodem 0 i „tests 0”.
    echo "$nazwa: testy nie wykonały ani jednego przypadku — zły wzorzec plików albo katalog" >&2
    KOD_CALOSCI=1
  fi
done
exit "$KOD_CALOSCI"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
