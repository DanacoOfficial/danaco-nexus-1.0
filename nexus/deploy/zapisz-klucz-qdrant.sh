#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Zakłada klucz API Qdranta: losowy klucz w dwóch plikach katalogu sekretów etapu produkcji
# (/etc/danaco/secrets/danaco-nexus-1.0/nexus/production, nie w config/) —
# qdrant-api-key (czyta go aplikacja: NEXUS_QDRANT_API_KEY_FILE) i qdrant.env
# (QDRANT__SERVICE__API_KEY dla jednostki danaco-nexus-qdrant, EnvironmentFile=) — oraz ten sam
# klucz w katalogu sekretów przedsionka, który do czasu pełnego oddzielenia przedsionka korzysta z Qdranta
# produkcji. Kopia w katalogu przedsionka, a nie ścieżka do produkcji: konfiguracja przedsionka
# nie wskazuje plików produkcji. Plik środowiska każdego etapu (nexus.env) dostaje
# NEXUS_QDRANT_API_KEY_FILE z jego plikiem klucza — bez tej zmiennej aplikacja łączy się bez klucza
# i po restarcie Qdranta z kluczem dostaje 401. Zmienna jest wpisywana także przy istniejącym kluczu.
#
# Użycie:  sudo -u <konto usług> deploy/zapisz-klucz-qdrant.sh [--nowy]
#   bez parametru  zakłada klucz, gdy go nie ma; istniejący zostawia (kod 0, bez zmian),
#   --nowy         wymiana klucza (rotacja): nowy klucz we wszystkich plikach naraz.
# Po zapisie klucz obowiązuje dopiero po restarcie w jednym oknie (pod blokadą promocji):
#   danaco-nexus-qdrant, danaco-nexus-api, danaco-nexus-worker, danaco-nexus-staging,
#   danaco-nexus-worker-staging — restart samego Qdranta odcina aplikację (401).
# Wartość klucza nie jest nigdzie wypisywana. Pliki mają prawa 600 (właściciel: konto usług; zapis przez
# konto usług albo przez roota, gdy katalog sekretów należy do roota).
# Parametry (opcjonalne; domyślnie ns341156): NEXUS_USLUGA_UZYTKOWNIK, NEXUS_SEKRETY_PRODUKCJI —
# katalog sekretów produkcji, NEXUS_SEKRETY_PRZEDSIONKA — katalog sekretów przedsionka (pusty =
# bez przedsionka), NEXUS_SRODOWISKO_PLIK — nazwa pliku środowiska etapu (nexus.env). sudo czyści środowisko:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-klucz-qdrant.sh
set -euo pipefail
umask 077

# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
# Dawne nazwy parametrów (NEXUS_KONFIGURACJA, NEXUS_PRZEDSIONEK_KONFIGURACJA) działają jako zamienniki.
KONFIGURACJA="${NEXUS_SEKRETY_PRODUKCJI:-${NEXUS_KONFIGURACJA:-$(nexus_sekrety_etapu produkcja)}}"
PRZEDSIONEK="${NEXUS_SEKRETY_PRZEDSIONKA-${NEXUS_PRZEDSIONEK_KONFIGURACJA-$(nexus_sekrety_etapu przedsionek)}}"
SRODOWISKO="${NEXUS_SRODOWISKO_PLIK:-nexus.env}"
NOWY=0
case "${1:-}" in
  "") ;;
  --nowy) NOWY=1 ;;
  *) echo "Nieznany parametr: $1 (dozwolony: --nowy)" >&2; exit 2 ;;
esac

if ! nexus_konto_zapisu "$USLUGA_UZYTKOWNIK"; then
  echo "Uruchom jako $USLUGA_UZYTKOWNIK: sudo -u $USLUGA_UZYTKOWNIK $0 $*" >&2
  exit 1
fi
# Po oddzieleniu przedsionka ma on własny token JWT ograniczony do jego kolekcji, w katalogu
# swojego konta. Klucza administratora tam nie kopiujemy — token wystawia na nowo
# deploy/save-qdrant-token-staging.sh (podpisuje go kluczem produkcji).
TOKEN_PRZEDSIONKA=0
if [ -n "$PRZEDSIONEK" ] && { [ ! -w "$PRZEDSIONEK" ] \
    || grep -q -E '^eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' "$PRZEDSIONEK/qdrant-api-key" 2>/dev/null; }; then
  TOKEN_PRZEDSIONKA=1
  PRZEDSIONEK=""
fi
for katalog in "$KONFIGURACJA" ${PRZEDSIONEK:+"$PRZEDSIONEK"}; do
  if [ ! -d "$katalog" ] || { [ ! -w "$katalog" ] && [ "$(id -u)" -ne 0 ]; }; then
    echo "Brak katalogu sekretów albo prawa zapisu (konto usług albo root): $katalog" >&2
    exit 1
  fi
  # Plik środowiska sprawdzany przed zapisem klucza: brak wykryty później zostawiłby klucz bez zmiennej.
  if [ ! -f "$katalog/$SRODOWISKO" ]; then
    echo "Brak pliku środowiska etapu: $katalog/$SRODOWISKO" >&2
    exit 1
  fi
done

KLUCZ_PLIK="$KONFIGURACJA/qdrant-api-key"
ENV_PLIK="$KONFIGURACJA/qdrant.env"

# NEXUS_QDRANT_API_KEY_FILE=<plik klucza> w pliku środowiska etapu: wiersz podmieniany albo dopisywany,
# plik zapisywany przez tymczasowy w tym samym katalogu (umask 077 — prawa 600 konta usług).
wpisz_plik_klucza() {
  local srodowisko="$1" klucz="$2"
  if grep -qxF "NEXUS_QDRANT_API_KEY_FILE=$klucz" "$srodowisko"; then
    return 0
  fi
  { grep -v '^NEXUS_QDRANT_API_KEY_FILE=' "$srodowisko" || true; printf 'NEXUS_QDRANT_API_KEY_FILE=%s\n' "$klucz"; } \
    | nexus_zapisz_sekret "$srodowisko" "$USLUGA_UZYTKOWNIK"
  echo "Wpisano NEXUS_QDRANT_API_KEY_FILE=$klucz do $srodowisko."
}
wpisz_pliki_kluczy() {
  wpisz_plik_klucza "$KONFIGURACJA/$SRODOWISKO" "$KLUCZ_PLIK"
  if [ -n "$PRZEDSIONEK" ] && [ -s "$PRZEDSIONEK/qdrant-api-key" ]; then
    wpisz_plik_klucza "$PRZEDSIONEK/$SRODOWISKO" "$PRZEDSIONEK/qdrant-api-key"
  fi
}

if [ "$NOWY" -eq 0 ] && [ -s "$KLUCZ_PLIK" ] && [ -s "$ENV_PLIK" ]; then
  echo "Klucz już jest ($KLUCZ_PLIK, $ENV_PLIK) — bez zmian. Wymiana: $0 --nowy"
  wpisz_pliki_kluczy
  exit 0
fi

klucz="$(openssl rand -hex 32)"
[ "${#klucz}" -eq 64 ] || { echo "openssl nie wygenerował klucza" >&2; exit 1; }
# Zapis atomowy każdego pliku osobno (nexus_zapisz_sekret: plik tymczasowy + mv, prawa 600). Rozjazd po
# przerwaniu między plikami naprawia ponowne uruchomienie z --nowy.
printf '%s\n' "$klucz" | nexus_zapisz_sekret "$KLUCZ_PLIK" "$USLUGA_UZYTKOWNIK"
printf 'QDRANT__SERVICE__API_KEY=%s\n' "$klucz" | nexus_zapisz_sekret "$ENV_PLIK" "$USLUGA_UZYTKOWNIK"
[ -z "$PRZEDSIONEK" ] || printf '%s\n' "$klucz" | nexus_zapisz_sekret "$PRZEDSIONEK/qdrant-api-key" "$USLUGA_UZYTKOWNIK"
unset klucz
wpisz_pliki_kluczy

echo "Zapisano klucz API Qdranta: $KLUCZ_PLIK, $ENV_PLIK${PRZEDSIONEK:+, $PRZEDSIONEK/qdrant-api-key}."
echo "Obowiązuje po restarcie w jednym oknie: qdrant, api, worker, przedsionek, worker-przedsionek."
if [ "$TOKEN_PRZEDSIONKA" -eq 1 ]; then
  echo "Przedsionek ma własny token — wystaw go na nowo: sudo deploy/save-qdrant-token-staging.sh"
fi
