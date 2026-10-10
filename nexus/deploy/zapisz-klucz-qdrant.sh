#!/usr/bin/env bash
# Zakłada klucz API Qdranta (Z05): losowy klucz w dwóch plikach konfiguracji produkcji —
# qdrant-api-key (czyta go aplikacja: NEXUS_QDRANT_API_KEY_FILE, kopia zapasowa) i qdrant.env
# (QDRANT__SERVICE__API_KEY dla jednostki danaco-nexus-qdrant, EnvironmentFile=) — oraz ten sam
# klucz w konfiguracji przedsionka, który do czasu pełnego oddzielenia (Z30) korzysta z Qdranta
# produkcji. Kopia w katalogu przedsionka, a nie ścieżka do produkcji: konfiguracja przedsionka
# nie wskazuje plików produkcji (Z13). Plik środowiska każdego etapu (nexus.env) dostaje
# NEXUS_QDRANT_API_KEY_FILE z jego plikiem klucza — bez tej zmiennej aplikacja łączy się bez klucza
# i po restarcie Qdranta z kluczem dostaje 401. Zmienna jest wpisywana także przy istniejącym kluczu.
#
# Użycie:  sudo -u <konto usług> deploy/zapisz-klucz-qdrant.sh [--nowy]
#   bez parametru  zakłada klucz, gdy go nie ma; istniejący zostawia (kod 0, bez zmian),
#   --nowy         wymiana klucza (rotacja): nowy klucz we wszystkich plikach naraz.
# Po zapisie klucz obowiązuje dopiero po restarcie w jednym oknie (pod blokadą promocji):
#   danaco-nexus-qdrant, danaco-nexus-api, danaco-nexus-worker, danaco-nexus-przedsionek,
#   danaco-nexus-worker-przedsionek — restart samego Qdranta odcina aplikację (401).
# Wartość klucza nie jest nigdzie wypisywana. Pliki mają prawa 600 (tylko konto usług).
# Parametry (opcjonalne; domyślnie ns341156): NEXUS_USLUGA_UZYTKOWNIK, NEXUS_KONFIGURACJA —
# konfiguracja produkcji, NEXUS_PRZEDSIONEK_KONFIGURACJA — konfiguracja przedsionka (pusty =
# bez przedsionka), NEXUS_SRODOWISKO_PLIK — nazwa pliku środowiska etapu (nexus.env). sudo czyści środowisko:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-klucz-qdrant.sh
set -euo pipefail
umask 077

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
KONFIGURACJA="${NEXUS_KONFIGURACJA:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config}"
PRZEDSIONEK="${NEXUS_PRZEDSIONEK_KONFIGURACJA-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/config}"
SRODOWISKO="${NEXUS_SRODOWISKO_PLIK:-nexus.env}"
NOWY=0
case "${1:-}" in
  "") ;;
  --nowy) NOWY=1 ;;
  *) echo "Nieznany parametr: $1 (dozwolony: --nowy)" >&2; exit 2 ;;
esac

if [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
  echo "Uruchom jako $USLUGA_UZYTKOWNIK: sudo -u $USLUGA_UZYTKOWNIK $0 $*" >&2
  exit 1
fi
# Po oddzieleniu przedsionka (Z30) ma on własny token JWT ograniczony do jego kolekcji, w katalogu
# swojego konta. Klucza administratora tam nie kopiujemy — token wystawia na nowo
# deploy/zapisz-token-qdrant-przedsionka.sh (podpisuje go kluczem produkcji).
TOKEN_PRZEDSIONKA=0
if [ -n "$PRZEDSIONEK" ] && { [ ! -w "$PRZEDSIONEK" ] \
    || grep -q -E '^eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' "$PRZEDSIONEK/qdrant-api-key" 2>/dev/null; }; then
  TOKEN_PRZEDSIONKA=1
  PRZEDSIONEK=""
fi
for katalog in "$KONFIGURACJA" ${PRZEDSIONEK:+"$PRZEDSIONEK"}; do
  if [ ! -d "$katalog" ] || [ ! -w "$katalog" ]; then
    echo "Brak katalogu albo prawa zapisu: $katalog" >&2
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
    >"$srodowisko.nowy"
  mv -f "$srodowisko.nowy" "$srodowisko"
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
# Najpierw wszystkie pliki tymczasowe, potem przemianowania — przerwany zapis nie zostawia
# klucza w jednym pliku, a starego w drugim.
printf '%s\n' "$klucz" >"$KLUCZ_PLIK.nowy"
printf 'QDRANT__SERVICE__API_KEY=%s\n' "$klucz" >"$ENV_PLIK.nowy"
[ -z "$PRZEDSIONEK" ] || printf '%s\n' "$klucz" >"$PRZEDSIONEK/qdrant-api-key.nowy"
mv -f "$KLUCZ_PLIK.nowy" "$KLUCZ_PLIK"
mv -f "$ENV_PLIK.nowy" "$ENV_PLIK"
[ -z "$PRZEDSIONEK" ] || mv -f "$PRZEDSIONEK/qdrant-api-key.nowy" "$PRZEDSIONEK/qdrant-api-key"
unset klucz
wpisz_pliki_kluczy

echo "Zapisano klucz API Qdranta: $KLUCZ_PLIK, $ENV_PLIK${PRZEDSIONEK:+, $PRZEDSIONEK/qdrant-api-key}."
echo "Obowiązuje po restarcie w jednym oknie: qdrant, api, worker, przedsionek, worker-przedsionek."
if [ "$TOKEN_PRZEDSIONKA" -eq 1 ]; then
  echo "Przedsionek ma własny token — wystaw go na nowo: sudo deploy/zapisz-token-qdrant-przedsionka.sh"
fi
