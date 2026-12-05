#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Stawia przedsionek na zasobach osobnych od produkcji: baza PostgreSQL, katalog danych,
# kolekcja Qdrant, baza Valkey i profil Claude. Chmurę testową (osobny Nextcloud) zakłada
# deploy/chmura/staging.sh; ten skrypt tylko sprawdza, że przedsionek nie wskazuje chmury produkcji.
#
#   deploy/wydania/staging-setup.sh --sprawdz   — co trzeba zrobić (kod 1); nic nie zmienia
#   deploy/wydania/staging-setup.sh             — zakłada brakujące, dopisuje brakujące zmienne
#   deploy/wydania/staging-setup.sh --help      — opcje; domyślne wartości to układ ns341156
#
# Do konfiguracji przedsionka trafiają wyłącznie brakujące zmienne, istniejących skrypt nie
# zmienia, więc drugi bieg niczego nie zmienia. Każdą wartość, zastaną i dopisywaną, porównuje
# z konfiguracją produkcji: zasób wspólny z produkcją kończy bieg błędem, zanim cokolwiek
# się zmieni. Profil Claude przełącza dopiero z tokenem, bo bez niego przedsionek straciłby agenta.

set -euo pipefail

SPRAWDZ=0
# Układ katalogów etapów (environments/<production|staging>/nexus, pliki *.env w katalogu sekretów etapu)
# z deploy/uklad.sh — ten sam, którego używa reszta skryptów deploy/.
# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/../uklad.sh"
KONTO=danaco-nexus
KONFIGURACJA="$(nexus_env_etapu przedsionek)"
PRODUKCJA=("$(nexus_sekrety_etapu produkcja)/nexus.env" "$(nexus_env_etapu produkcja)")
DANE="$(nexus_dane_etapu przedsionek)"
DANE_APLIKACJI=""
PROFIL=""
BAZA=nexus_przedsionek
PG_GNIAZDO="$(nexus_dane_etapu produkcja)/run"
PG_PORT=5433
# PostgreSQL i Valkey usług samego Nexusa z /danaco-nexus/danaco-services, jak w deploy/chmura/konfiguracja.sh.
PG_BIN=/danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin
PG_LIB=/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu
KOLEKCJA=nexus_przedsionek
VALKEY_GNIAZDO="$PG_GNIAZDO/valkey.sock"
# Baza 0 to produkcja, 1 — pamięć podręczna i blokady Nextcloud (deploy/chmura/konfiguracja.sh),
# a deploy/valkey/valkey.conf.szablon ma `databases 4`.
VALKEY_BAZA=2
VALKEY_BAZA_CHMURY=1
VALKEY_CLI=/danaco-nexus/danaco-services/valkey/bin/valkey-cli

pomoc() {
  cat <<POMOC
Użycie: deploy/wydania/staging-setup.sh [--sprawdz] [opcje]

  --sprawdz                  pokazuje, co trzeba zrobić (kod 1), i niczego nie zmienia
  --konto NAZWA              konto usług przedsionka          [$KONTO]
  --konfiguracja PLIK        zmienne przedsionka (tu dopiski)  [$KONFIGURACJA]
  --produkcja PLIK           zmienne produkcji; podane kilka razy — w kolejności wczytywania
                             (późniejszy wygrywa)              [${PRODUKCJA[*]}]
  --dane KATALOG             dane przedsionka (HOME usług)     [$DANE]
  --dane-aplikacji KATALOG   NEXUS_DATA_DIR                    [<dane>]
  --profil KATALOG           profil Claude przedsionka         [<dane>/claude-profil]
  --baza NAZWA               baza PostgreSQL przedsionka       [$BAZA]
  --pg-gniazdo KATALOG       gniazdo klastra PostgreSQL        [$PG_GNIAZDO]
  --pg-port PORT                                               [$PG_PORT]
  --pg-bin KATALOG           programy PostgreSQL               [$PG_BIN]
  --pg-lib KATALOG           biblioteki PostgreSQL             [$PG_LIB]
  --kolekcja NAZWA           kolekcja Qdrant przedsionka       [$KOLEKCJA]
  --valkey-gniazdo PLIK      gniazdo Valkey                    [$VALKEY_GNIAZDO]
  --valkey-baza N            baza Valkey przedsionka           [$VALKEY_BAZA]
  --valkey-baza-chmury N     baza Valkey Nextcloud             [$VALKEY_BAZA_CHMURY]
  --valkey-cli PLIK                                            [$VALKEY_CLI]
POMOC
}

zle() { echo "$1" >&2; exit 2; }

PRODUCTION_Z_OPCJI=0
while [ $# -gt 0 ]; do
  opcja="$1"
  shift
  case "$opcja" in
    --sprawdz) SPRAWDZ=1; continue ;;
    -h|--help) pomoc; exit 0 ;;
    --konto|--konfiguracja|--produkcja|--dane|--dane-aplikacji|--profil|--baza|--pg-gniazdo|--pg-port|\
    --pg-bin|--pg-lib|--kolekcja|--valkey-gniazdo|--valkey-baza|--valkey-baza-chmury|--valkey-cli)
      [ $# -gt 0 ] || zle "Opcja $opcja wymaga wartości."
      wartosc_opcji="$1"
      shift ;;
    *) zle "Nieznana opcja: $opcja (--help)." ;;
  esac
  case "$opcja" in
    --konto) KONTO="$wartosc_opcji" ;;
    --konfiguracja) KONFIGURACJA="$wartosc_opcji" ;;
    --produkcja)
      [ "$PRODUCTION_Z_OPCJI" = 1 ] || PRODUKCJA=()
      PRODUCTION_Z_OPCJI=1
      PRODUKCJA+=("$wartosc_opcji") ;;
    --dane) DANE="$wartosc_opcji" ;;
    --dane-aplikacji) DANE_APLIKACJI="$wartosc_opcji" ;;
    --profil) PROFIL="$wartosc_opcji" ;;
    --baza) BAZA="$wartosc_opcji" ;;
    --pg-gniazdo) PG_GNIAZDO="$wartosc_opcji" ;;
    --pg-port) PG_PORT="$wartosc_opcji" ;;
    --pg-bin) PG_BIN="$wartosc_opcji" ;;
    --pg-lib) PG_LIB="$wartosc_opcji" ;;
    --kolekcja) KOLEKCJA="$wartosc_opcji" ;;
    --valkey-gniazdo) VALKEY_GNIAZDO="$wartosc_opcji" ;;
    --valkey-baza) VALKEY_BAZA="$wartosc_opcji" ;;
    --valkey-baza-chmury) VALKEY_BAZA_CHMURY="$wartosc_opcji" ;;
    --valkey-cli) VALKEY_CLI="$wartosc_opcji" ;;
  esac
done
DANE_APLIKACJI="${DANE_APLIKACJI:-$DANE}"
PROFIL="${PROFIL:-$DANE/claude-profil}"

if ! [[ "$KONTO" =~ ^[a-z_][a-z0-9_-]*$ ]] || ! id -u "$KONTO" >/dev/null 2>&1; then
  zle "Nie ma konta $KONTO."
fi
[[ "$BAZA" =~ ^[a-z_][a-z0-9_]*$ ]] || zle "Nieprawidłowa nazwa bazy: $BAZA"
[[ "$KOLEKCJA" =~ ^[A-Za-z0-9_-]+$ ]] || zle "Nieprawidłowa nazwa kolekcji: $KOLEKCJA"
for liczba in "$PG_PORT" "$VALKEY_BAZA" "$VALKEY_BAZA_CHMURY"; do
  [[ "$liczba" =~ ^[0-9]+$ ]] || zle "Oczekiwano liczby: $liczba"
done
for sciezka in "$KONFIGURACJA" "$DANE" "$DANE_APLIKACJI" "$PROFIL" "$PG_GNIAZDO" "$VALKEY_GNIAZDO"; do
  case "$sciezka" in /*) ;; *) zle "Ścieżka musi być bezwzględna: $sciezka" ;; esac
done

JA="$(id -un)"
jako() {  # jako <konto> <polecenie…> — przez sudo tylko wtedy, gdy to inne konto
  local kto="$1"
  shift
  if [ "$JA" = "$kto" ]; then "$@"; else sudo -u "$kto" -- "$@"; fi
}
# Katalog sekretów etapu (pliki *.env) czyta konto usług — gdy to inne konto niż bieżące, przez sudo.
istnieje() { [ -e "$1" ] || jako "$KONTO" test -e "$1" 2>/dev/null; }
czytaj() { if [ -r "$1" ]; then cat -- "$1"; else jako "$KONTO" cat -- "$1"; fi; }
norm() { [ -z "$1" ] || realpath -m -- "$1"; }

for plik in "${PRODUKCJA[@]}"; do
  [ "$(norm "$plik")" != "$(norm "$KONFIGURACJA")" ] || zle "Konfiguracja przedsionka to plik produkcji: $plik"
done
istnieje "$(dirname -- "$KONFIGURACJA")" || zle "Nie ma katalogu konfiguracji: $(dirname -- "$KONFIGURACJA")"

TRESC_PRZEDSIONKA=""
if istnieje "$KONFIGURACJA"; then
  TRESC_PRZEDSIONKA="$(czytaj "$KONFIGURACJA")" || { echo "Nie mogę odczytać $KONFIGURACJA." >&2; exit 1; }
fi
TRESC_PRODUKCJI=""
ZNALEZIONE=()
for plik in "${PRODUKCJA[@]}"; do
  istnieje "$plik" || continue
  tresc="$(czytaj "$plik")" || { echo "Nie mogę odczytać $plik." >&2; exit 1; }
  TRESC_PRODUKCJI+="$tresc"$'\n'
  ZNALEZIONE+=("$plik")
done
[ ${#ZNALEZIONE[@]} -gt 0 ] \
  || { echo "Nie ma konfiguracji produkcji (${PRODUKCJA[*]}), więc nie widać, co wspólne (--produkcja)." >&2; exit 1; }

# Ostatnie przypisanie zmiennej w treści pliku zmiennych, bez odstępów na brzegach i bez
# cudzysłowów — tak czyta go systemd (EnvironmentFile); kod 1, gdy zmiennej nie ma.
wartosc() {
  local wiersz
  wiersz="$(printf '%s\n' "$1" | grep -E "^[[:space:]]*$2=" | tail -n 1)" || return 1
  wiersz="${wiersz#*=}"
  wiersz="${wiersz#"${wiersz%%[![:space:]]*}"}"
  wiersz="${wiersz%"${wiersz##*[![:space:]]}"}"
  case "$wiersz" in
    \"*\") wiersz="${wiersz#\"}"; wiersz="${wiersz%\"}" ;;
    \'*\') wiersz="${wiersz#\'}"; wiersz="${wiersz%\'}" ;;
  esac
  printf '%s' "$wiersz"
}

# Wartości domyślne z backend/nexus/config.py — obowiązują produkcję, gdy jej pliki ich nie ustawiają.
domyslna() {
  case "$1" in
    NEXUS_DATABASE_URL) printf '%s' "postgresql+asyncpg://nexus@127.0.0.1:5433/nexus" ;;
    NEXUS_DATA_DIR) printf '%s' "dane/app" ;;
    NEXUS_QDRANT_COLLECTION) printf '%s' "nexus_documents" ;;
    NEXUS_CLAUDE_PROFILE_DIR) printf '%s' "dane/claude-profil" ;;
    NEXUS_CHMURA_URL) printf '%s' "http://127.0.0.1:8940" ;;
    NEXUS_CHMURA_KATALOG) printf '%s' "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/nextcloud" ;;
    NEXUS_CHMURA_TOKEN_FILE) printf '%s' "dane/app/chmura-token" ;;
  esac
}

# Wartość po biegu (OBECNA): zastana w konfiguracji przedsionka albo — gdy jej brak (NOWA=1) —
# wartość z opcji, do dopisania. PRODUKCYJNA: to samo ustawienie produkcji.
ustal() {
  if OBECNA="$(wartosc "$TRESC_PRZEDSIONKA" "$1")"; then
    NOWA=0
  else
    OBECNA="$2"
    NOWA=1
  fi
  PRODUKCYJNA="$(wartosc "$TRESC_PRODUKCJI" "$1")" || PRODUKCYJNA="$(domyslna "$1")"
}

BLEDY=()
UWAGI=()
DO_ZROBIENIA=()
DOPISKI=()
KATALOGI=()
ZALOZ_BAZE=0
blad() { BLEDY+=("$1"); }
stan() { printf '  %s: %s\n' "$1" "$2"; }
dopisz() {
  case "$2" in
    *[\"\\\$\`]*) blad "$1: wartość z cudzysłowem, \$ albo ukośnikiem wstecznym — wpisz ją ręcznie" ;;
    *) DOPISKI+=("$1=\"$2\"") ;;
  esac
}
# Ta sama ścieżka albo jedna w drugiej; względnej wartości produkcji (domyślnej) nie da się porównać.
wspolna_sciezka() {
  local a b
  case "$2" in /*) ;; *) return 1 ;; esac
  a="$(norm "$1")/"
  b="$(norm "$2")/"
  case "$a" in "$b"*) return 0 ;; esac
  case "$b" in "$a"*) return 0 ;; esac
  return 1
}
katalog() {  # katalog <opis> <ścieżka> <tryb>
  if jako "$KONTO" test -d "$2"; then
    if jako "$KONTO" test -w "$2"; then stan "$1" "$2 — jest"; else blad "$1: $KONTO nie może pisać w $2"; fi
    return 0
  fi
  KATALOGI+=("$3 $2")
  stan "$1" "$2 — do założenia ($3, właściciel $KONTO)"
}

nazwa_bazy() { local adres="${1%%\?*}"; printf '%s' "${adres##*/}"; }
punkt_valkey() {  # gniazdo albo host:port — bez bazy, zapytania i danych logowania
  local adres="${1%%\?*}"
  case "$adres" in
    unix://*) norm "${adres#unix://}" ;;
    *) adres="${adres#*://}"; adres="${adres##*@}"; printf '%s' "${adres%%/*}" ;;
  esac
}
numer_valkey() {
  local adres="$1" w_zapytaniu='[?&]db=([0-9]+)' w_sciezce='^rediss?://[^/?]*/([0-9]+)'
  if [[ "$adres" =~ $w_zapytaniu ]] || [[ "$adres" =~ $w_sciezce ]]; then
    printf '%s' "${BASH_REMATCH[1]}"
  else
    printf '0'
  fi
}

sprawdz_baze() {
  local nazwa produkcja wynik
  ustal NEXUS_DATABASE_URL "postgresql+asyncpg://$KONTO@/$BAZA?host=$PG_GNIAZDO&port=$PG_PORT"
  nazwa="$(nazwa_bazy "$OBECNA")"
  produkcja="$(nazwa_bazy "$PRODUKCYJNA")"
  if [ "$nazwa" = "$produkcja" ]; then
    blad "baza PostgreSQL: przedsionek wskazuje bazę produkcji ($nazwa)"
    return 0
  fi
  if [ "$nazwa" != "$BAZA" ]; then
    blad "baza PostgreSQL: konfiguracja przedsionka wskazuje $nazwa, a --baza $BAZA"
    return 0
  fi
  [ "$NOWA" = 0 ] || dopisz NEXUS_DATABASE_URL "$OBECNA"
  if ! wynik="$(jako "$KONTO" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/psql" -h "$PG_GNIAZDO" -p "$PG_PORT" \
      -d postgres -XtAc "SELECT 1 FROM pg_database WHERE datname = '$BAZA'" 2>&1)"; then
    blad "baza PostgreSQL: klaster ($PG_GNIAZDO, port $PG_PORT) nie odpowiada: ${wynik##*$'\n'}"
    return 0
  fi
  if [ "$wynik" = 1 ]; then
    stan "baza PostgreSQL" "$BAZA — jest (produkcja: $produkcja)"
  else
    ZALOZ_BAZE=1
    stan "baza PostgreSQL" "$BAZA — do założenia (produkcja: $produkcja)"
  fi
}

sprawdz_katalogi() {
  ustal NEXUS_DATA_DIR "$DANE_APLIKACJI"
  case "$OBECNA" in /*) ;; *) blad "katalog danych: NEXUS_DATA_DIR musi być ścieżką bezwzględną ($OBECNA)"; return 0 ;; esac
  if wspolna_sciezka "$OBECNA" "$PRODUKCYJNA" || wspolna_sciezka "$DANE" "$PRODUKCYJNA"; then
    blad "katalog danych: przedsionek i produkcja dzielą $PRODUKCYJNA"
    return 0
  fi
  [ "$NOWA" = 0 ] || dopisz NEXUS_DATA_DIR "$OBECNA"
  katalog "katalog danych" "$DANE" 0750
  [ "$(norm "$OBECNA")" = "$(norm "$DANE")" ] || katalog "dane aplikacji" "$OBECNA" 0750
}

sprawdz_kolekcje() {
  ustal NEXUS_QDRANT_COLLECTION "$KOLEKCJA"
  if ! [[ "$OBECNA" =~ ^[A-Za-z0-9_-]+$ ]]; then
    blad "kolekcja Qdrant: nieprawidłowa nazwa ($OBECNA)"
    return 0
  fi
  if [ "$OBECNA" = "$PRODUKCYJNA" ]; then
    blad "kolekcja Qdrant: przedsionek wskazuje kolekcję produkcji ($OBECNA)"
    return 0
  fi
  if [ "$NOWA" = 0 ]; then
    stan "kolekcja Qdrant" "$OBECNA — osobna (produkcja: $PRODUKCYJNA)"
    return 0
  fi
  dopisz NEXUS_QDRANT_COLLECTION "$OBECNA"
  stan "kolekcja Qdrant" "$OBECNA — do wpisania (produkcja: $PRODUKCYJNA); zakłada ją aplikacja przy pierwszym indeksowaniu"
  UWAGI+=("wpisy przedsionka sprzed zmiany zostają w kolekcji $PRODUKCYJNA (oddziela je owner_id); bazę wiedzy przedsionka odtwarza python -m nexus.cli przeindeksuj-wiedze w jego środowisku")
}

sprawdz_valkey() {
  local punkt numer odpowiedz produkcja="bez Valkey"
  ustal NEXUS_REDIS_URL "unix://$VALKEY_GNIAZDO?db=$VALKEY_BAZA"
  if [ -z "$OBECNA" ]; then
    stan "baza Valkey" "wyłączona w konfiguracji przedsionka — nic wspólnego"
    return 0
  fi
  punkt="$(punkt_valkey "$OBECNA")"
  numer="$(numer_valkey "$OBECNA")"
  if [ -n "$PRODUKCYJNA" ]; then
    produkcja="$(numer_valkey "$PRODUKCYJNA")"
    if [ "$punkt" = "$(punkt_valkey "$PRODUKCYJNA")" ] && [ "$numer" = "$produkcja" ]; then
      blad "baza Valkey: przedsionek wskazuje bazę produkcji ($numer)"
      return 0
    fi
  fi
  if [ "$punkt" = "$(norm "$VALKEY_GNIAZDO")" ] && [ "$numer" = "$VALKEY_BAZA_CHMURY" ]; then
    blad "baza Valkey: $numer to baza Nextcloud"
    return 0
  fi
  if [ ! -x "$VALKEY_CLI" ]; then
    UWAGI+=("baza Valkey: brak $VALKEY_CLI — nie sprawdzono, czy baza $numer istnieje")
  else
    case "$OBECNA" in
      unix://*) odpowiedz="$(jako "$KONTO" "$VALKEY_CLI" -s "$punkt" -n "$numer" ping 2>&1)" || true ;;
      *) odpowiedz="$(jako "$KONTO" "$VALKEY_CLI" -u "$OBECNA" ping 2>&1)" || true ;;
    esac
    case "$odpowiedz" in
      *"out of range"*) blad "baza Valkey: numeru $numer nie ma (valkey.conf: databases)"; return 0 ;;
      *PONG*) ;;
      *) UWAGI+=("baza Valkey: serwer nie odpowiedział — nie sprawdzono, czy baza $numer istnieje") ;;
    esac
  fi
  [ "$NOWA" = 0 ] || dopisz NEXUS_REDIS_URL "$OBECNA"
  stan "baza Valkey" "$numer$([ "$NOWA" = 0 ] || printf ' — do wpisania') (produkcja: $produkcja, Nextcloud: $VALKEY_BAZA_CHMURY)"
}

# Chmura: wyłączona (pusty adres) albo osobna instancja z deploy/chmura/staging.sh. Adres, katalog
# Nextcloud (occ.sh) albo hasło aplikacji chmury produkcji to błąd: przedsionek zakładałby konta klientów
# w chmurze produkcji. Zmiennych chmury skrypt nie dopisuje — robi to deploy/chmura/staging.sh.
sprawdz_chmure() {
  local nazwa
  if ! OBECNA="$(wartosc "$TRESC_PRZEDSIONKA" NEXUS_CHMURA_URL)"; then
    UWAGI+=("chmura: brak NEXUS_CHMURA_URL w $KONFIGURACJA — przedsionek bierze adres z nexus.env przedsionka; osobną chmurę zakłada deploy/chmura/staging.sh")
    stan "chmura" "z nexus.env przedsionka"
    return 0
  fi
  if [ -z "$OBECNA" ]; then
    stan "chmura" "wyłączona (NEXUS_CHMURA_URL pusty)"
    return 0
  fi
  for nazwa in NEXUS_CHMURA_URL NEXUS_CHMURA_KATALOG NEXUS_CHMURA_TOKEN_FILE NEXUS_CHMURA_OCC; do
    ustal "$nazwa" ""
    if [ "$NOWA" = 1 ] || [ -z "$OBECNA" ]; then
      blad "chmura: brak $nazwa w konfiguracji przedsionka — bez niego przedsionek sięga chmury produkcji (deploy/chmura/staging.sh)"
    elif [ "$OBECNA" = "$PRODUKCYJNA" ]; then
      blad "chmura: $nazwa przedsionka to wartość produkcji ($OBECNA)"
    fi
  done
  stan "chmura" "osobna instancja $(wartosc "$TRESC_PRZEDSIONKA" NEXUS_CHMURA_URL) (deploy/chmura/staging.sh)"
}

sprawdz_profil() {
  local token=0 prawa opis
  ustal NEXUS_CLAUDE_PROFILE_DIR "$PROFIL"
  case "$OBECNA" in /*) ;; *) blad "profil Claude: ścieżka musi być bezwzględna ($OBECNA)"; return 0 ;; esac
  if wspolna_sciezka "$OBECNA" "$PRODUKCYJNA"; then
    blad "profil Claude: przedsionek wskazuje profil produkcji ($PRODUKCYJNA)"
    return 0
  fi
  if jako "$KONTO" test -d "$OBECNA"; then
    if ! jako "$KONTO" test -w "$OBECNA"; then
      blad "profil Claude: $KONTO nie może pisać w $OBECNA"
      return 0
    fi
    if jako "$KONTO" test -s "$OBECNA/oauth-token"; then token=1; fi
    # Własna pula kont przedsionka (oauth-tokeny/konto-N) — nigdy kopie kont produkcji.
    if jako "$KONTO" find "$OBECNA/oauth-tokeny" -mindepth 1 -maxdepth 1 -name '[!.]*' -print -quit 2>/dev/null | grep -q .; then token=1; fi
    prawa="$(jako "$KONTO" stat -c %a -- "$OBECNA")"
    case "$prawa" in
      *00) ;;
      *) UWAGI+=("profil Claude: $OBECNA ma prawa $prawa — token powinien czytać tylko $KONTO (700)") ;;
    esac
    opis="$OBECNA — jest"
  else
    KATALOGI+=("0700 $OBECNA")
    opis="$OBECNA — do założenia (0700, właściciel $KONTO)"
  fi
  if [ "$token" = 1 ]; then
    [ "$NOWA" = 0 ] || dopisz NEXUS_CLAUDE_PROFILE_DIR "$OBECNA"
    stan "profil Claude" "$opis, token jest$([ "$NOWA" = 0 ] || printf ' — do wpisania')"
    return 0
  fi
  stan "profil Claude" "$opis, bez tokenu"
  if [ "$NOWA" = 1 ]; then
    DO_ZROBIENIA+=("token Claude (koordynator): własna pula kont przedsionka w $OBECNA/oauth-tokeny/konto-N (właściciel $KONTO, prawa 600) — NIGDY konta produkcji (wspólny limit użycia; wypchnij.sh odmawia wydania przy wspólnym tokenie); token z claude setup-token na osobnym koncie, zapis: sudo -u $KONTO env NEXUS_CLAUDE_PROFILE_DIR=$OBECNA deploy/zapisz-token.sh --konto konto-N. NEXUS_WORKER_CONCURRENCY przedsionka = liczba jego kont (dziś 1). Potem ten skrypt jeszcze raz.")
  else
    DO_ZROBIENIA+=("token Claude (koordynator): konfiguracja przedsionka wskazuje $OBECNA, a tokenu tam nie ma — agent przedsionka nie ruszy")
  fi
}

# Dopisuje wejście na koniec pliku zmiennych, z zachowaniem właściciela i praw. Nowy plik
# zakłada konto usług z prawami 600 (katalog sekretów etapu bywa własnością roota).
dopisz_do_pliku() {
  local kto
  if [ -w "$1" ]; then
    cat >> "$1"
    return 0
  fi
  if istnieje "$1"; then
    kto="$(stat -c %U -- "$1" 2>/dev/null)" || kto="$KONTO"
  else
    # Katalog sekretów etapu bywa własnością roota — nowy plik dostaje konto usług przedsionka.
    kto="$KONTO"
    if [ "$JA" = "$KONTO" ]; then
      install -m 600 /dev/null "$1"
    else
      sudo install -m 600 -o "$KONTO" -g "$(id -gn "$KONTO")" /dev/null "$1"
    fi
  fi
  jako "$kto" tee -a -- "$1" >/dev/null
}

echo "Przedsionek: $KONFIGURACJA (produkcja: ${ZNALEZIONE[*]})"
sprawdz_baze
sprawdz_katalogi
sprawdz_kolekcje
sprawdz_valkey
sprawdz_profil
sprawdz_chmure

if [ ${#BLEDY[@]} -gt 0 ]; then
  printf 'BŁĄD: %s\n' "${BLEDY[@]}" >&2
  echo "Nic nie zmieniono." >&2
  exit 1
fi
[ ${#UWAGI[@]} -eq 0 ] || printf 'uwaga: %s\n' "${UWAGI[@]}"

if [ "$SPRAWDZ" = 1 ]; then
  [ ${#DOPISKI[@]} -eq 0 ] || echo "do dopisania w $KONFIGURACJA: ${DOPISKI[*]%%=*}"
  [ ${#DO_ZROBIENIA[@]} -eq 0 ] || printf 'do zrobienia: %s\n' "${DO_ZROBIENIA[@]}"
  if [ "$ZALOZ_BAZE" = 0 ] && [ ${#KATALOGI[@]} -eq 0 ] && [ ${#DOPISKI[@]} -eq 0 ] && [ ${#DO_ZROBIENIA[@]} -eq 0 ]; then
    echo "Przedsionek ma własne zasoby — nic do zrobienia."
    exit 0
  fi
  exit 1
fi

if [ "$ZALOZ_BAZE" = 1 ]; then
  jako "$KONTO" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/createdb" -h "$PG_GNIAZDO" -p "$PG_PORT" "$BAZA"
  echo "założono bazę $BAZA"
fi
for wpis in "${KATALOGI[@]}"; do
  jako "$KONTO" mkdir -p -m "${wpis%% *}" -- "${wpis#* }"
  echo "założono katalog ${wpis#* } (${wpis%% *})"
done
if [ ${#DOPISKI[@]} -gt 0 ]; then
  {
    [ -z "$TRESC_PRZEDSIONKA" ] || echo
    printf '# Zasoby własne przedsionka (deploy/wydania/staging-setup.sh, %s)\n' "$(date +%F)"
    printf '%s\n' "${DOPISKI[@]}"
  } | dopisz_do_pliku "$KONFIGURACJA"
  echo "dopisano do $KONFIGURACJA: ${DOPISKI[*]%%=*}"
  echo "Działają od restartu obu jednostek przedsionka (API i procesu roboczego razem):"
  echo "  systemctl restart danaco-nexus-staging.service danaco-nexus-worker-staging.service"
fi
if [ "$ZALOZ_BAZE" = 0 ] && [ ${#KATALOGI[@]} -eq 0 ] && [ ${#DOPISKI[@]} -eq 0 ]; then
  echo "Nic do zmiany."
fi
[ ${#DO_ZROBIENIA[@]} -eq 0 ] || printf 'do zrobienia: %s\n' "${DO_ZROBIENIA[@]}"
