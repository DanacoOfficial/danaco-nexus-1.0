#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Instaluje etap Nexus Home (production albo staging): katalogi etapu i wydań, konfigurację
# bez sekretów, miejsce na sekrety, rolę i bazę w klastrze PostgreSQL Nexusa oraz schemat bazy.
#
#   deploy/install-stage.sh production|staging [--sprawdz] [opcje]
#   deploy/install-stage.sh --help
#
# Dawne nazwy etapów produkcja i przedsionek oraz dawna nazwa skryptu zainstaluj-etap.sh działają dalej.
#
# Uruchamia koordynator przez sudo. Drugi bieg niczego nie zmienia: do nexus-home.env dopisuje
# tylko brakujące zmienne (istniejących nie zmienia), sekretów nie czyta ani nie zmienia, rolę
# i bazę zakłada skrypt idempotentny. --sprawdz wypisuje, co trzeba zrobić (kod 1), i nic nie zmienia.
# Kod 3: rola i baza są, ale konto usług nie loguje się rolą etapu — brak wpisów pg_hba.conf
# i pg_ident.conf (deploy/wdrozenie.md, „Baza”); po ich dopisaniu i przeładowaniu klastra bieg się powtarza.
# Bez roota (próby na katalogach tymczasowych) konto usług musi być kontem uruchamiającym.

set -euo pipefail

KOD="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ETAP=""
SPRAWDZ=0
PROJEKT_DIR="${NEXUS_HOME_PROJEKT_DIR:-/danaco-nexus/danaco-projects/danaco-nexus-1.0}"
KORZEN_SEKRETOW="${NEXUS_HOME_KORZEN_SEKRETOW:-/etc/danaco/secrets/danaco-nexus-1.0}"
APLIKACJA=""
KONTO=danaco-nexus
OPERATOR="${SUDO_USER:-admin}"
PG_GNIAZDO=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/run
PG_PORT=5433
PG_ADMIN=""
# PostgreSQL usług Nexusa (jak deploy/wydania/staging-setup.sh Nexusa); pusty --pg-bin = psql z PATH.
PG_BIN=/danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin
PG_LIB=/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu
ADRES=""
WYSTAWCA=""
SYNC=""
NEXUS=""
MAIL=""
DOMENA_KONT=""
BAZA=""
ROLA=""
LIMIT=""
WERSJA=""

pomoc() {
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
  cat <<POMOC

Opcje (domyślne: układ serwera ns341156):
  --aplikacja KATALOG   katalog aplikacji w poprzednim układzie   [układ projektu $PROJEKT_DIR, gdy ma
                        environments/ albo releases/nexus-home; inaczej $PROJEKT_DIR/nexus-home]
  --konto NAZWA         konto usług etapu                          [$KONTO]
  --operator NAZWA      właściciel wersje/ i przywracanie/         [$OPERATOR]
  --pg-gniazdo KATALOG  katalog gniazda klastra PostgreSQL         [$PG_GNIAZDO]
  --pg-port PORT                                                   [$PG_PORT]
  --pg-admin ROLA       rola administracyjna klastra               [konto usług]
  --pg-bin KATALOG      programy PostgreSQL; pusty = psql z PATH   [$PG_BIN]
  --pg-lib KATALOG      biblioteki PostgreSQL                      [$PG_LIB]
  --adres URL           NEXUS_HOME_PUBLIC_URL     [production https://danaco-nexus.pl, staging https://test.danaco-nexus.pl]
  --wystawca URL        NEXUS_HOME_OIDC_WYSTAWCA                   [adres]
  --sync URL            NEXUS_HOME_SYNC_URL       [production http://127.0.0.1:8991, staging http://127.0.0.1:8981]
  --nexus URL           NEXUS_HOME_NEXUS_URL      [production http://127.0.0.1:8930, staging http://127.0.0.1:8950]
  --domena-kont DOMENA  NEXUS_HOME_POCZTA_DOMENA_KONT  [nexus.mail.pl na obu etapach]
  --mail URL            NEXUS_HOME_MAIL_URL: płaszczyzna sterowania Nexus Mail (pętla zwrotna)
                        [production http://127.0.0.1:8913, staging http://127.0.0.1:8903]
  --baza NAZWA          baza etapu                [nexus_home, nexus_home_przedsionek: nazwa żywej bazy stagingu]
  --rola NAZWA          rola aplikacji etapu      [nexus_home_app, nexus_home_test_app]
  --limit-polaczen N    CONNECTION LIMIT roli     [production 30, staging 15]
  --wersja ZNACZNIK     wersja, której kodem powstaje schemat      [najnowsza w wersje/]
POMOC
}

while [ $# -gt 0 ]; do
  case "$1" in
    production | produkcja | staging | przedsionek)
      [ -z "$ETAP" ] || {
        echo "Podaj jeden etap." >&2
        exit 2
      }
      # ETAP keeps the value that the release hooks and the settings of the stage know (produkcja|przedsionek).
      case "$1" in
        production | produkcja) ETAP=produkcja ;;
        *) ETAP=przedsionek ;;
      esac
      shift
      ;;
    --sprawdz)
      SPRAWDZ=1
      shift
      ;;
    --aplikacja | --konto | --operator | --pg-gniazdo | --pg-port | --pg-admin | --pg-bin | --pg-lib | \
      --adres | --wystawca | --sync | --nexus | --mail | --domena-kont | --baza | --rola | --limit-polaczen | --wersja)
      [ $# -ge 2 ] || {
        echo "$1 wymaga wartości." >&2
        exit 2
      }
      case "$1" in
        --aplikacja) APLIKACJA="${2%/}" ;;
        --konto) KONTO="$2" ;;
        --operator) OPERATOR="$2" ;;
        --pg-gniazdo) PG_GNIAZDO="$2" ;;
        --pg-port) PG_PORT="$2" ;;
        --pg-admin) PG_ADMIN="$2" ;;
        --pg-bin) PG_BIN="$2" ;;
        --pg-lib) PG_LIB="$2" ;;
        --adres) ADRES="${2%/}" ;;
        --wystawca) WYSTAWCA="${2%/}" ;;
        --sync) SYNC="${2%/}" ;;
        --nexus) NEXUS="${2%/}" ;;
        --mail) MAIL="${2%/}" ;;
        --domena-kont) DOMENA_KONT="$2" ;;
        --baza) BAZA="$2" ;;
        --rola) ROLA="$2" ;;
        --limit-polaczen) LIMIT="$2" ;;
        --wersja) WERSJA="$2" ;;
      esac
      shift 2
      ;;
    -h | --help)
      pomoc
      exit 0
      ;;
    *)
      echo "Nieznany argument: $1 (pomoc: $0 --help)" >&2
      exit 2
      ;;
  esac
done
[ -n "$ETAP" ] || {
  echo "Podaj etap: production albo staging (dawne nazwy: produkcja albo przedsionek; pomoc: $0 --help)." >&2
  exit 2
}
if [ "$ETAP" = produkcja ]; then
  ADRES="${ADRES:-https://danaco-nexus.pl}"
  SYNC="${SYNC:-http://127.0.0.1:8991}"
  NEXUS="${NEXUS:-http://127.0.0.1:8930}"
  MAIL="${MAIL:-http://127.0.0.1:8913}"
  BAZA="${BAZA:-nexus_home}"
  ROLA="${ROLA:-nexus_home_app}"
  LIMIT="${LIMIT:-30}"
else
  ADRES="${ADRES:-https://test.danaco-nexus.pl}"
  SYNC="${SYNC:-http://127.0.0.1:8981}"
  NEXUS="${NEXUS:-http://127.0.0.1:8950}"
  MAIL="${MAIL:-http://127.0.0.1:8903}"
  BAZA="${BAZA:-nexus_home_przedsionek}"
  ROLA="${ROLA:-nexus_home_test_app}"
  LIMIT="${LIMIT:-15}"
fi
WYSTAWCA="${WYSTAWCA:-$ADRES}"
# Konto to adres @nexus.mail.pl. Przedsionek używa tej samej domeny, bo zakłada skrzynki w swoim
# Nexus Mail (--mail), nie w produkcyjnym; domenę testową wolno podać przez --domena-kont.
DOMENA_KONT="${DOMENA_KONT:-nexus.mail.pl}"
PG_ADMIN="${PG_ADMIN:-$KONTO}"
case "${APLIKACJA:-/}" in /*) ;; *)
  echo "--aplikacja musi być ścieżką bezwzględną." >&2
  exit 2
  ;;
esac
case "$LIMIT$PG_PORT" in *[!0-9]*)
  echo "--limit-polaczen i --pg-port to liczby." >&2
  exit 2
  ;;
esac

# Właściciele: z roota konta serwera; bez roota wszystko należy do konta uruchamiającego,
# które musi być kontem usług (próba na katalogach tymczasowych).
if [ "$(id -u)" -eq 0 ]; then
  id "$KONTO" >/dev/null 2>&1 || {
    echo "Nie ma konta usług $KONTO." >&2
    exit 1
  }
  id "$OPERATOR" >/dev/null 2>&1 || {
    echo "Nie ma konta operatora $OPERATOR." >&2
    exit 1
  }
  KONTO_GRUPA="$(id -gn "$KONTO")"
  OPERATOR_GRUPA="$(id -gn "$OPERATOR")"
  ROOT_U=root ROOT_G=root
  jako_konto() { runuser -u "$KONTO" -- "$@"; }
else
  if [ "$(id -un)" != "$KONTO" ]; then
    echo "Bez roota konto usług (--konto $KONTO) musi być kontem uruchamiającym — uruchom przez sudo." >&2
    exit 1
  fi
  KONTO_GRUPA="$(id -gn)" OPERATOR="$KONTO" OPERATOR_GRUPA="$KONTO_GRUPA" ROOT_U="$KONTO" ROOT_G="$KONTO_GRUPA"
  jako_konto() { "$@"; }
fi

# Układ projektu: environments/<etap>/nexus-home/{config,data}, wersje w releases/nexus-home, pliki *.env
# i secrets/ w sekretach projektu (<sekrety>/nexus-home/<etap>). Poprzedni: <aplikacja>/<etap>/{konfiguracja,dane}.
if [ -z "$APLIKACJA" ] && { [ -d "$PROJEKT_DIR/environments" ] || [ -d "$PROJEKT_DIR/releases/nexus-home" ]; }; then
  UKLAD_PROJEKTU=1
  if [ "$ETAP" = produkcja ]; then SRODOWISKO=production; else SRODOWISKO=staging; fi
  ETAP_KATALOG="$PROJEKT_DIR/environments/$SRODOWISKO/nexus-home"
  KONFIGURACJA="$ETAP_KATALOG/config"
  DANE="$ETAP_KATALOG/data"
  PLIKI_ETAPU="$KORZEN_SEKRETOW/nexus-home/$SRODOWISKO"
  WERSJE_DIR="$PROJEKT_DIR/releases/nexus-home"
  PRZYWRACANIE_DIR="$WERSJE_DIR/rollback"
  APLIKACJA_CLI=()
else
  UKLAD_PROJEKTU=0
  APLIKACJA="${APLIKACJA:-$PROJEKT_DIR/nexus-home}"
  ETAP_KATALOG="$APLIKACJA/$ETAP"
  KONFIGURACJA="$ETAP_KATALOG/konfiguracja"
  DANE="$ETAP_KATALOG/dane"
  PLIKI_ETAPU="$KONFIGURACJA"
  WERSJE_DIR="$APLIKACJA/wersje"
  PRZYWRACANIE_DIR="$APLIKACJA/przywracanie"
  APLIKACJA_CLI=(--aplikacja "$APLIKACJA")
fi
ZMIENNE="$PLIKI_ETAPU/nexus-home.env"
SEKRETY="$PLIKI_ETAPU/secrets.env"

DO_ZROBIENIA=0
# zrob OPIS POLECENIE… — w --sprawdz tylko wypisuje, co trzeba zrobić.
zrob() {
  local opis="$1"
  shift
  if [ "$SPRAWDZ" -eq 1 ]; then
    echo "do zrobienia: $opis"
    DO_ZROBIENIA=1
    return 0
  fi
  "$@"
  echo "zrobione: $opis"
}

ma_acl() { command -v getfacl >/dev/null 2>&1 && [ -n "$(getfacl -s -p "$1" 2>/dev/null)" ]; }

# Konto usług może podmienić wpisy swoich katalogów na dowiązania (np. do /etc/shadow), więc root
# nie zmienia przez nie właściciela ani praw: dowiązanie przerywa bieg, chown idzie bez podążania
# za dowiązaniem, a prawa, ACL i treść plików konta usług zmienia samo konto usług.
bez_dowiazania() {
  if [ -L "$1" ]; then
    echo "BŁĄD: $1 jest dowiązaniem symbolicznym — przerywam bez zmian." >&2
    exit 1
  fi
}
jako_wlasciciel() {
  local wlasciciel="$1"
  shift
  if [ "$wlasciciel" = "$KONTO" ]; then jako_konto "$@"; else "$@"; fi
}

# Katalog z właścicielem i prawami. Katalogi etapu nie mają ACL: domyślne ACL katalogu aplikacji
# dawałyby kontom roboczym dostęp do konfiguracji i danych usług.
ustaw_katalog() {
  local sciezka="$1" wlasciciel="$2" grupa="$3" prawa="$4" bez_acl="${5:-}"
  bez_dowiazania "$sciezka"
  mkdir -p "$sciezka"
  chown -h "$wlasciciel:$grupa" "$sciezka"
  jako_wlasciciel "$wlasciciel" chmod "$prawa" "$sciezka"
  if [ -n "$bez_acl" ] && command -v setfacl >/dev/null 2>&1; then
    jako_wlasciciel "$wlasciciel" setfacl -b -k "$sciezka"
  fi
}
katalog() {
  local sciezka="$1" wlasciciel="$2" grupa="$3" prawa="$4" bez_acl="${5:-}" stan
  bez_dowiazania "$sciezka"
  if [ ! -d "$sciezka" ]; then
    zrob "katalog $sciezka ($wlasciciel:$grupa $prawa)" ustaw_katalog "$@"
    return 0
  fi
  stan="$(stat -c '%U:%G %a' "$sciezka")"
  if [ "$stan" != "$wlasciciel:$grupa ${prawa#0}" ]; then
    zrob "właściciel i prawa $sciezka: $stan → $wlasciciel:$grupa $prawa" ustaw_katalog "$@"
  elif [ -n "$bez_acl" ] && ma_acl "$sciezka"; then
    zrob "zdjęcie ACL z $sciezka" ustaw_katalog "$@"
  fi
}

# Plik z właścicielem konta usług i prawami. Treść ze standardowego wejścia (czytana zawsze, także
# w --sprawdz i przy istniejącym pliku) trafia do pliku tylko przy jego zakładaniu.
ustaw_plik() {
  local plik="$1" prawa="$2" tresc="${3-}"
  bez_dowiazania "$plik"
  if [ $# -ge 3 ]; then
    # shellcheck disable=SC2016 # argumenty rozwija powłoka konta usług
    jako_konto bash -c 'umask 077 && printf "%s\n" "$1" >"$2"' zapis "$tresc" "$plik"
  fi
  chown -h "$KONTO:$KONTO_GRUPA" "$plik"
  jako_konto chmod "$prawa" "$plik"
  if command -v setfacl >/dev/null 2>&1; then jako_konto setfacl -b "$plik"; fi
}
plik() {
  local plik="$1" prawa="$2" stan tresc
  tresc="$(cat)"
  bez_dowiazania "$plik"
  if [ ! -e "$plik" ]; then
    zrob "plik $plik ($KONTO $prawa)" ustaw_plik "$plik" "$prawa" "$tresc"
    return 0
  fi
  stan="$(stat -c '%U:%G %a' "$plik")"
  if [ "$stan" != "$KONTO:$KONTO_GRUPA $prawa" ] || ma_acl "$plik"; then
    zrob "właściciel i prawa $plik: $stan → $KONTO:$KONTO_GRUPA $prawa" ustaw_plik "$plik" "$prawa"
  fi
}

echo "== Nexus Home: instalacja etapu $ETAP ($ETAP_KATALOG)"

# Katalogi wydań i etapu w układzie wspólnych skryptów (repozytorium/wydania/README.md): wersje
# pisze budowa (operator), przywracanie/ i dowiązania etapów — promocja przez sudo.
if [ "$UKLAD_PROJEKTU" = 0 ] && [ ! -d "$APLIKACJA" ]; then
  echo "Nie ma katalogu aplikacji $APLIKACJA." >&2
  exit 1
fi
katalog "$WERSJE_DIR" "$ROOT_U" "$OPERATOR_GRUPA" 2775
katalog "$PRZYWRACANIE_DIR" "$OPERATOR" "$OPERATOR_GRUPA" 2755
katalog "$ETAP_KATALOG" "$ROOT_U" "$ROOT_G" 0755 bez-acl
katalog "$KONFIGURACJA" "$KONTO" "$KONTO_GRUPA" 0700 bez-acl
# Sekrety projektu: katalog root 0711 (secrets/README.md) — usługa przechodzi do swoich plików, nie listuje.
[ "$UKLAD_PROJEKTU" = 0 ] || katalog "$PLIKI_ETAPU" "$ROOT_U" "$ROOT_G" 0711 bez-acl
katalog "$PLIKI_ETAPU/sekrety" "$KONTO" "$KONTO_GRUPA" 0700 bez-acl
katalog "$KONFIGURACJA/oidc-klucze" "$KONTO" "$KONTO_GRUPA" 0700 bez-acl
katalog "$DANE" "$KONTO" "$KONTO_GRUPA" 0750 bez-acl

# Zmienne etapu bez sekretów. Wartości ze znakami specjalnymi w apostrofach: plik czyta systemd
# (EnvironmentFile) i powłoka (deploy/nexus-home-cli.sh), a obie zdejmują apostrofy tak samo.
ADRES_BAZY="postgresql+asyncpg://$ROLA@/$BAZA?host=$PG_GNIAZDO&port=$PG_PORT"
# Back-channel logout klientów Nexus Mail (ADR-0040 Nexus Mail): płaszczyzna sterowania etapu na pętli
# zwrotnej przyjmuje token wylogowania pod /v1/auth/backchannel-logout dla każdego klienta nexus-mail-*.
KLIENCI_POCZTY=(nexus-mail-web nexus-mail-account-center nexus-mail-admin nexus-mail-desktop nexus-mail-mobile)
WYLOGOWANIE_ZAPLECZA=""
for klient in "${KLIENCI_POCZTY[@]}"; do
  WYLOGOWANIE_ZAPLECZA="${WYLOGOWANIE_ZAPLECZA:+$WYLOGOWANIE_ZAPLECZA, }\"$klient\": \"$MAIL/v1/auth/backchannel-logout\""
done
WPISY=(
  "NEXUS_HOME_DATABASE_URL='$ADRES_BAZY'"
  "NEXUS_HOME_DATA_DIR=$DANE"
  "NEXUS_HOME_PUBLIC_URL=$ADRES"
  "NEXUS_HOME_OIDC_WYSTAWCA=$WYSTAWCA"
  "NEXUS_HOME_COOKIE_SECURE=true"
  "NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK="
  "NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK="
  "NEXUS_HOME_SYNC_URL=$SYNC"
  "NEXUS_HOME_SYNC_SEKRET_PLIK=$PLIKI_ETAPU/secrets/nexus-one-sync-secret"
  "NEXUS_HOME_NEXUS_URL=$NEXUS"
  "NEXUS_HOME_NEXUS_SEKRET_PLIK=$PLIKI_ETAPU/secrets/nexus-sekret-wewnetrzny"
  "NEXUS_HOME_POCZTA_PLIK=$PLIKI_ETAPU/secrets/system-mail.json"
  "NEXUS_HOME_POCZTA_DOMENA_KONT=$DOMENA_KONT"
  "NEXUS_HOME_MAIL_URL=$MAIL"
  "NEXUS_HOME_MAIL_SEKRET_PLIK=$PLIKI_ETAPU/secrets/nexus-mail-sekret-usluga"
  "NEXUS_HOME_OIDC_WYLOGOWANIE_ZAPLECZA='{$WYLOGOWANIE_ZAPLECZA}'"
)
naglowek_zmiennych() {
  cat <<NAGLOWEK
# Nexus Home — zmienne etapu $ETAP, bez sekretów (opis: deploy/wdrozenie.md, backend/nexus_home/config.py,
# dokumentacja/platnosci/README.md). Plik czytają systemd i powłoka: wartości ze znakami specjalnymi
# w apostrofach, np. NEXUS_HOME_KLUCZE_APLIKACJI='{"nexus": "<skrót>"}'. Sekrety: secrets.env (0600)
# i pliki w secrets/ (0600). Puste NEXUS_HOME_PLATNOSCI_*_PLIK = sprzedaż wyłączona. Bez pliku
# NEXUS_HOME_SYNC_SEKRET_PLIK usunięcia kont czekają w kolejce na serwer Sync Nexus One, a bez pliku
# NEXUS_HOME_POCZTA_PLIK wiadomości kont (odzyskiwanie hasła, potwierdzenie adresu) czekają na konto SMTP.
NAGLOWEK
  printf '%s\n' "${WPISY[@]}"
}
dopisz_zmienne() {
  bez_dowiazania "$ZMIENNE"
  # shellcheck disable=SC2016 # argumenty rozwija powłoka konta usług
  jako_konto bash -c 'plik="$1"; shift; printf "%s\n" "$@" >>"$plik"' dopisz "$ZMIENNE" "$@"
}
if [ ! -e "$ZMIENNE" ]; then
  naglowek_zmiennych | plik "$ZMIENNE" 640
else
  BRAKUJACE=()
  for wpis in "${WPISY[@]}"; do
    grep -q "^${wpis%%=*}=" "$ZMIENNE" || BRAKUJACE+=("$wpis")
  done
  if [ ${#BRAKUJACE[@]} -gt 0 ]; then
    zrob "dopisanie do $ZMIENNE: $(printf '%s ' "${BRAKUJACE[@]%%=*}")" dopisz_zmienne "${BRAKUJACE[@]}"
  fi
  plik "$ZMIENNE" 640 </dev/null
  for wpis in "${WPISY[@]}"; do
    obecny="$(grep "^${wpis%%=*}=" "$ZMIENNE" | tail -n 1 || true)"
    if [ -n "$obecny" ] && [ "$obecny" != "$wpis" ]; then
      echo "UWAGA: $ZMIENNE ma ${wpis%%=*} inne niż domyślne tego biegu — zostawiam (domyślne: ${wpis#*=})"
    fi
  done
fi

cat <<SEKRETY | plik "$SEKRETY" 600
# Nexus Home — sekrety etapu $ETAP (prawa 600, konto $KONTO). Wiersze NAZWA=wartość, czyta je systemd
# (EnvironmentFile) i deploy/nexus-home-cli.sh. Klucze Stripe trzymaj w plikach secrets/ (0600)
# wskazanych zmiennymi NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK i …_WEBHOOK_SEKRET_PLIK w nexus-home.env.
SEKRETY

# PostgreSQL: rola administracyjna klastra przez gniazdo, na koncie usług (peer).
if [ -n "$PG_BIN" ] && [ -x "$PG_BIN/psql" ]; then
  PSQL=(env "LD_LIBRARY_PATH=$PG_LIB" "$PG_BIN/psql")
else
  PSQL=(psql)
fi
psql_admin() { jako_konto "${PSQL[@]}" -X -q -h "$PG_GNIAZDO" -p "$PG_PORT" -U "$PG_ADMIN" -d postgres -v ON_ERROR_STOP=1 "$@"; }
zaloz_role_i_baze() {
  psql_admin -v rola="$ROLA" -v baza="$BAZA" -v limit="$LIMIT" -f - <"$KOD/deploy/postgres/rola-i-baza.sql"
}
if ! STAN_BAZY="$(printf "%s\n" "SELECT (SELECT count(*) FROM pg_roles WHERE rolname = :'rola' AND NOT rolsuper
                AND rolconnlimit = :limit) || ',' || (SELECT count(*) FROM pg_database d JOIN pg_roles r
                ON r.oid = d.datdba WHERE d.datname = :'baza' AND r.rolname = :'rola');" |
  psql_admin -tA -v rola="$ROLA" -v baza="$BAZA" -v limit="$LIMIT" -f - 2>&1)"; then
  echo "BŁĄD: nie łączę się z klastrem PostgreSQL ($PG_GNIAZDO, port $PG_PORT, rola $PG_ADMIN): $STAN_BAZY" >&2
  exit 1
fi
if [ "$STAN_BAZY" != "1,1" ]; then
  zrob "rola $ROLA i baza $BAZA (deploy/postgres/rola-i-baza.sql)" zaloz_role_i_baze
fi

# Logowanie konta usług rolą etapu: wpisy pg_hba.conf i pg_ident.conf należą do konfiguracji klastra
# Nexusa (szablony deploy/postgres w repozytorium Nexusa), nie do tej instalacji.
if [ "$SPRAWDZ" -eq 1 ] && [ "$STAN_BAZY" != "1,1" ]; then
  echo "do zrobienia: sprawdzenie logowania rolą $ROLA (po założeniu roli)"
elif ! WYNIK="$(jako_konto "${PSQL[@]}" -X -q -tA -h "$PG_GNIAZDO" -p "$PG_PORT" -U "$ROLA" -d "$BAZA" -c 'SELECT 1' 2>&1)"; then
  cat >&2 <<HBA
$([ "$SPRAWDZ" -eq 1 ] && echo 'do zrobienia' || echo 'BŁĄD'): konto $KONTO nie loguje się rolą $ROLA do bazy $BAZA: $WYNIK
Brak wpisów w konfiguracji klastra (szablony Nexusa deploy/postgres/*.szablon, deploy/wdrozenie.md, sekcja Baza):
  pg_hba.conf:   local   $BAZA  $ROLA  peer map=$BAZA
  pg_ident.conf: $BAZA  $KONTO  $ROLA
Po dopisaniu: SELECT pg_reload_conf(); i ponowny bieg tego skryptu.
HBA
  [ "$SPRAWDZ" -eq 1 ] || exit 3
  DO_ZROBIENIA=1
else
  echo "baza: konto $KONTO loguje się rolą $ROLA do $BAZA"
fi

# Schemat bazy kodem wersji (nexus-home-cli schemat --migruj), gdy jest jakakolwiek wersja.
if [ -z "$WERSJA" ]; then
  # Wersje mają nazwy od daty; w releases/nexus-home leży też rollback/.
  WERSJA="$(find "$WERSJE_DIR" -mindepth 1 -maxdepth 1 -type d -name '[0-9]*' ! -name '*.tmp' -printf '%f\n' 2>/dev/null |
    LC_ALL=C sort | tail -n 1)"
fi
if [ -z "$WERSJA" ]; then
  echo "schemat: brak wersji w $WERSJE_DIR — powstanie przy pierwszym wydaniu (hak migracji) albo po budowie: $0 $ETAP"
elif [ "$SPRAWDZ" -eq 1 ]; then
  echo "schemat: przy instalacji kodem wersji $WERSJA (nexus-home-cli schemat --migruj)"
else
  zrob "schemat bazy kodem wersji $WERSJA" \
    env NEXUS_HOME_PROJEKT_DIR="$PROJEKT_DIR" NEXUS_HOME_KORZEN_SEKRETOW="$KORZEN_SEKRETOW" \
    bash "$KOD/deploy/nexus-home-cli.sh" "$ETAP" "${APLIKACJA_CLI[@]}" --wersja "$WERSJA" schemat --migruj
fi

# Stan rzeczy, które przenosi koordynator (deploy/wdrozenie.md): klucze OIDC i konto testowe.
if [ -n "$(find "$KONFIGURACJA/oidc-klucze" -maxdepth 1 -name '*.pem' -print -quit 2>/dev/null)" ]; then
  echo "klucze OIDC: są w $KONFIGURACJA/oidc-klucze"
else
  echo "klucze OIDC: brak — przenieś klucze Nexusa: deploy/nexus-home-cli.sh $ETAP oidc-klucze przenies --z <katalog kluczy Nexusa>"
fi
if [ -e "$PLIKI_ETAPU/smoke-account.env" ]; then
  echo "konto testowe: $PLIKI_ETAPU/smoke-account.env"
else
  echo "konto testowe: brak $PLIKI_ETAPU/smoke-account.env (test dymny $ETAP $([ "$ETAP" = produkcja ] && echo 'go wymaga' || echo 'pominie logowanie'))"
fi

if [ "$SPRAWDZ" -eq 1 ]; then
  if [ "$DO_ZROBIENIA" -eq 1 ]; then exit 1; fi
  echo "etap $ETAP zainstalowany — nic do zrobienia"
fi
