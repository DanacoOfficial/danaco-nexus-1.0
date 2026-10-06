#!/usr/bin/env bash
# Sekret współdzielony Nexusa z serwerem Sync Nexus One: zakłada albo rotuje go poleceniem CLI
# (konto usługi danaco-nexus, plik <etap>/konfiguracja/nexus-one-sync-sekret) i zapisuje kopię dla
# jednostki Sync w /etc/danaco/nexus-one, bo konto usługi nie pisze w /etc.
#
#   deploy/nexus-one/sekret-sync.sh [--przedsionek] zaloz|rotuj|kopiuj
#   deploy/nexus-cli.sh [--przedsionek] sync-sekret zaloz|rotuj    (to samo, przez ten skrypt)
#
#   zaloz   CLI zakłada brakujący sekret (istniejącego nie zmienia), potem kopia
#   rotuj   CLI losuje nowy sekret, potem kopia; bez kopii kończy się błędem
#   kopiuj  tylko kopia obecnego sekretu (idempotentna; nic nie rotuje)
#
# Kopia: przedsionek /etc/danaco/nexus-one/sync-sekret-test, produkcja .../sync-sekret; root:nexus-one-sync, 0640.
# Zapis atomowy: plik tymczasowy w tym samym katalogu, prawa i właściciel, mv. Plik źródłowy czyta
# konto, do którego należy (sudo -u), nie root, więc podmiana pliku dowiązaniem nie wyniesie obcej
# treści do /etc. Sprawdzenia (katalog docelowy, grupa) idą przed rotacją: nieudana kopia po rotacji
# kończy się błędem z poleceniem naprawy (kopiuj). Wartość sekretu nie jest nigdzie wypisywana.
#
# Ścieżkę źródła podaje CLI (sync-sekret pokaz). Parametry dla testów (jak root nie nadpisuj ich bez potrzeby):
#   NEXUS_ONE_ETC          katalog docelowy [/etc/danaco/nexus-one]; ustawiony wyłącza podniesienie uprawnień
#   NEXUS_ONE_SYNC_GRUPA   grupa pliku kopii [nexus-one-sync]
#   NEXUS_CLI              polecenie CLI [<repozytorium>/deploy/nexus-cli.sh]
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077

SKRYPT="$(readlink -f -- "${BASH_SOURCE[0]}")"
PROJEKT="$(cd "$(dirname "$SKRYPT")/../.." && pwd)"
KATALOG="${NEXUS_ONE_ETC:-/etc/danaco/nexus-one}"
GRUPA="${NEXUS_ONE_SYNC_GRUPA:-nexus-one-sync}"
CLI="${NEXUS_CLI:-$PROJEKT/deploy/nexus-cli.sh}"

ETAP=()
NAZWA=sync-sekret
JEDNOSTKA_SYNC="${NEXUS_ONE_SYNC_JEDNOSTKA:-nexus-one2@produkcja.service}"
if [ "${1:-}" = "--przedsionek" ]; then
  ETAP=(--przedsionek)
  NAZWA=sync-sekret-test
  JEDNOSTKA_SYNC="${NEXUS_ONE_SYNC_JEDNOSTKA:-nexus-one2@przedsionek.service}"
  shift
fi
DZIALANIE="${1:-}"
if [ "$#" -ne 1 ] || ! [[ "$DZIALANIE" =~ ^(zaloz|rotuj|kopiuj)$ ]]; then
  echo "Użycie: $0 [--przedsionek] zaloz|rotuj|kopiuj" >&2
  exit 2
fi

if [ "$(id -u)" -ne 0 ] && [ -z "${NEXUS_ONE_ETC:-}" ]; then
  exec sudo -- "$SKRYPT" ${ETAP[@]+"${ETAP[@]}"} "$DZIALANIE"
fi

CEL="$KATALOG/$NAZWA"
TYMCZASOWY=""
ROTOWANO=0
zakoncz() {
  local kod=$?
  [ -z "$TYMCZASOWY" ] || rm -f -- "$TYMCZASOWY"
  if [ "$kod" -ne 0 ] && [ "$ROTOWANO" -eq 1 ]; then
    echo "UWAGA: sekret Nexusa został zrotowany, a kopia $CEL NIE została zapisana — serwer Sync ma stary sekret." >&2
    echo "Po usunięciu przyczyny uruchom: $SKRYPT ${ETAP[*]-} kopiuj" >&2
  fi
}
trap zakoncz EXIT

blad() {
  echo "$*" >&2
  exit 1
}

kontrola_celu() {
  if [ ! -d "$KATALOG" ] || [ -L "$KATALOG" ]; then blad "Brak katalogu kopii (albo to dowiązanie): $KATALOG"; fi
  if [ "$(id -u)" -eq 0 ]; then
    getent group "$GRUPA" >/dev/null || blad "Brak grupy $GRUPA — kopia nie może dostać właściwych praw."
    [ "$(stat -c %u -- "$KATALOG")" = 0 ] || blad "Katalog $KATALOG nie należy do roota."
    (((8#$(stat -c %a -- "$KATALOG") & 8#022) == 0)) || blad "Katalog $KATALOG jest zapisywalny dla grupy lub innych."
  fi
}

sciezka_zrodla() {
  local odpowiedz plik
  odpowiedz="$(NEXUS_SEKRET_SYNC_SKRYPT=1 "$CLI" ${ETAP[@]+"${ETAP[@]}"} sync-sekret pokaz)"
  [[ "$odpowiedz" == "Sekret jest ustawiony: /"*. ]] || blad "Sekret Nexusa dla Sync nie jest ustawiony (zaloz)."
  plik="${odpowiedz#Sekret jest ustawiony: }"
  printf '%s\n' "${plik%.}"
}

kopiuj_sekret() {
  local zrodlo wlasciciel
  zrodlo="$(sciezka_zrodla)"
  if [ ! -f "$zrodlo" ] || [ -L "$zrodlo" ]; then blad "Plik sekretu nie istnieje albo jest dowiązaniem: $zrodlo"; fi
  TYMCZASOWY="$(mktemp -p "$KATALOG" ".$NAZWA.XXXXXX")"
  if [ "$(id -u)" -eq 0 ]; then
    wlasciciel="$(stat -c %U -- "$zrodlo")"
    [ "$wlasciciel" != root ] || blad "Plik sekretu należy do roota; oczekiwano konta usługi: $zrodlo"
    # Przekierowanie świadomie robi root (plik tymczasowy w /etc); sudo dotyczy tylko odczytu źródła.
    # shellcheck disable=SC2024
    sudo -n -u "$wlasciciel" cat -- "$zrodlo" >"$TYMCZASOWY"
  else
    cat -- "$zrodlo" >"$TYMCZASOWY"
  fi
  if [ "$(wc -l <"$TYMCZASOWY")" -ne 1 ] || ! grep -qxE '[A-Za-z0-9_-]{32,}' "$TYMCZASOWY"; then
    blad "Plik sekretu ma nieoczekiwaną postać (jedna linia ze znaków URL-safe, min. 32): $zrodlo"
  fi
  chmod 0640 -- "$TYMCZASOWY"
  [ "$(id -u)" -ne 0 ] || chown "root:$GRUPA" -- "$TYMCZASOWY"
  if [ -f "$CEL" ] && [ ! -L "$CEL" ] && cmp -s -- "$TYMCZASOWY" "$CEL" \
    && [ "$(stat -c '%a' -- "$CEL")" = 640 ] \
    && { [ "$(id -u)" -ne 0 ] || [ "$(stat -c '%U:%G' -- "$CEL")" = "root:$GRUPA" ]; }; then
    echo "Kopia sekretu dla Sync jest aktualna: $CEL (bez zmian)."
    return
  fi
  sync -- "$TYMCZASOWY"
  mv -fT -- "$TYMCZASOWY" "$CEL"
  TYMCZASOWY=""
  echo "Zapisano kopię sekretu dla serwera Sync: $CEL (root:$GRUPA, 0640). Sync czyta ją przy starcie jednostki."
}

kontrola_celu
if [ "$DZIALANIE" != kopiuj ]; then
  START="$(date +%s)"
  NEXUS_SEKRET_SYNC_SKRYPT=1 "$CLI" ${ETAP[@]+"${ETAP[@]}"} sync-sekret "$DZIALANIE"
  if [ "$DZIALANIE" = rotuj ]; then
    ROTOWANO=1
    ZRODLO_PO="$(sciezka_zrodla)"
    [ "$(stat -c %Y -- "$ZRODLO_PO")" -ge "$START" ] || blad "CLI nie zapisało nowego sekretu w $ZRODLO_PO."
  fi
fi
kopiuj_sekret
ROTOWANO=0
# Serwer Sync czyta sekret przy starcie, więc po zmianie sekretu jednostka wstaje od nowa;
# try-restart nie uruchamia jednostki, która nie działa.
if [ "$DZIALANIE" != kopiuj ] && [ "$(id -u)" -eq 0 ] && command -v systemctl >/dev/null; then
  systemctl try-restart "$JEDNOSTKA_SYNC" && echo "Jednostka $JEDNOSTKA_SYNC uruchomiona ponownie (jeśli działała)."
fi
