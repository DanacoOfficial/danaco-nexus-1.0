#!/usr/bin/env bash
# Przenosi klaster PostgreSQL 18 Nexusa ze starego serwera na ns341156 i zmienia nazwę roli
# właściciela danaco-serwis → danaco-nexus (plan przeprowadzki: W2c pkt 3, W4 pkt 5, ustalenia
# S-14 i K-09). Uruchamia koordynator na STARYM serwerze przez sudo, w oknie G3, gdy usługi
# Nexusa po obu stronach stoją:
#
#   sudo deploy/serwer/przenies-baze.sh --sprawdz   warunki po obu stronach i plan kroków, bez zmian
#   sudo deploy/serwer/przenies-baze.sh             kopia klastra, zmiana nazwy roli, start usługi
#
# Kroki:
#   1. źródło: klaster zatrzymany czysto (pg_controldata: „shut down”), usługa nie działa;
#   2. cel: usługa klastra zatrzymana (jeśli działa świeży klaster z instalacja.sh), pozostałe
#      usługi Nexusa stoją; zastany katalog klastra innego pochodzenia odsunięty obok (mv, nie rm);
#   3. rsync katalogu klastra (bez ACL i xattr, właściciel danaco-nexus, katalogi 700, pliki 600);
#   4. zmiana nazwy roli na tymczasowej instancji klastra, uruchomionej jako danaco-nexus
#      z gniazdem w katalogu tymczasowym i z tymczasowymi plikami hba_file i ident_file:
#        pg_ident: przenosiny danaco-nexus danaco-serwis / przenosiny danaco-nexus przenosiny
#        pg_hba:   local all danaco-serwis,przenosiny peer map=przenosiny + wiersze docelowe
#      jako danaco-serwis: CREATE ROLE przenosiny SUPERUSER LOGIN;
#      jako przenosiny:    ALTER ROLE "danaco-serwis" RENAME TO "danaco-nexus";
#      pg_hba tylko z wierszy docelowych (plik instalacji), przeładowanie (pg_ctl reload);
#      jako danaco-nexus:  DROP ROLE przenosiny [; DROP DATABASE nexus_audyt — --usun-nexus-audyt];
#      kontrola ról (odpowiednik \du) i tego, że danaco-serwis już się nie zaloguje;
#   5. start usługi klastra, psql jako danaco-nexus przez docelowy pg_hba, brak wpisów tymczasowych.
# Wpisy tymczasowe istnieją wyłącznie w katalogu tymczasowym tej instancji: pułapka EXIT
# zatrzymuje ją i usuwa katalog także po błędzie, a plików konfiguracji instalacji
# (konfiguracja/postgres/pg_hba.conf, <klaster>/pg_ident.conf) skrypt nie zmienia wcale.
# PostgreSQL nie zmienia nazwy roli bieżącej sesji, stąd rola przejściowa
# (https://www.postgresql.org/docs/18/sql-alterrole.html).
#
# Powtarzalny: stan zapisuje w pliku <klaster-celu>.przenosiny (identyfikator klastra źródła
# i etap). Po etapie „gotowe” nie kopiuje drugi raz — nadpisałby dane zapisane już na ns341156;
# świadomie robi to dopiero --od-nowa (np. po powrocie na stary serwer).
#
# Opcje [domyślnie według planu]:
#   --sprawdz               warunki i plan, bez zmian (kod 0 — wykonalne, 1 — warunek niespełniony)
#   --zrodlo KATALOG        klaster na starym serwerze [/danaco/projekty/danaco-nexus/dane/postgres]
#   --uslugi-zrodla "J …"   jednostki starego serwera, które muszą stać [danaco-nexus-postgres.service]
#   --host KONTO@ADRES      ns341156 przez SSH, sieć vRack [admin@10.10.0.2]; '' = cel lokalny (atrapy)
#   --klucz PLIK            klucz przeprowadzki [/danaco/uzytkownik/admin/.ssh/admin]
#   --znane-hosty PLIK      known_hosts dla ssh spod sudo [/danaco/uzytkownik/admin/.ssh/known_hosts]
#   --cel KATALOG           klaster na ns341156 [/danaco/nexus/aplikacja/produkcja/dane/postgres]
#   --pg-hba PLIK           docelowy pg_hba.conf (hba_file usługi, renderuje instalacja.sh)
#                           [/danaco/nexus/aplikacja/produkcja/konfiguracja/postgres/pg_hba.conf]
#   --gniazda KATALOG       gniazda usługi klastra na ns341156 [/danaco/nexus/aplikacja/produkcja/dane/run]
#   --konto NAZWA           konto usług na ns341156, właściciel klastra [danaco-nexus]
#   --stara-rola NAZWA      [danaco-serwis]     --nowa-rola NAZWA  [= --konto]
#   --rola-przejsciowa N    [przenosiny]        --port N           [5433]
#   --usluga-celu J         usługa klastra na ns341156 [danaco-nexus-postgres.service]; '' = bez systemctl
#   --uslugi-celu "J …"     inne usługi ns341156, które muszą stać [usługi aplikacji i chmury]
#   --pg-bin KATALOG        PostgreSQL starego serwera (źródło; pg_controldata)
#                           [/danaco/programy/postgresql-18/usr/lib/postgresql/18/bin]
#   --pg-lib KATALOG        [/danaco/programy/postgresql-18/usr/lib/x86_64-linux-gnu]
#   --pg-bin-celu KATALOG   PostgreSQL usług Nexusa na ns341156 (cel; /danaco/uslugi, poza
#                           katalogiem programów) [/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin]
#   --pg-lib-celu KATALOG   [/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu]
#   --usun-nexus-audyt      po zmianie roli DROP DATABASE nexus_audyt (pozostałość audytu, za zgodą)
#   --od-nowa               kopiuj ponownie mimo etapu „gotowe”
#   --bez-startu            nie uruchamiaj usługi klastra na końcu
#   --dziennik PLIK         [<repozytorium>/.logs/przenies-baze-<czas>.log]
# Kody wyjścia: 0 dobrze, 1 błąd albo warunek niespełniony, 2 zły argument.

set -Eeuo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ZRODLO=/danaco/projekty/danaco-nexus/dane/postgres
USLUGI_ZRODLA=danaco-nexus-postgres.service
HOST=admin@10.10.0.2
KLUCZ=/danaco/uzytkownik/admin/.ssh/admin
ZNANE_HOSTY=/danaco/uzytkownik/admin/.ssh/known_hosts
CEL=/danaco/nexus/aplikacja/produkcja/dane/postgres
PG_HBA=/danaco/nexus/aplikacja/produkcja/konfiguracja/postgres/pg_hba.conf
GNIAZDA=/danaco/nexus/aplikacja/produkcja/dane/run
KONTO=danaco-nexus
STARA=danaco-serwis
NOWA=
PRZEJSCIOWA=przenosiny
PORT=5433
USLUGA_CELU=danaco-nexus-postgres.service
USLUGI_CELU="danaco-nexus-api.service danaco-nexus-worker.service danaco-nexus-przedsionek.service"
USLUGI_CELU+=" danaco-nexus-worker-przedsionek.service danaco-nexus-chmura.service danaco-nexus-chmura-cron.timer"
PG_BIN=/danaco/programy/postgresql-18/usr/lib/postgresql/18/bin
PG_LIB=/danaco/programy/postgresql-18/usr/lib/x86_64-linux-gnu
PG_BIN_CELU=/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin
PG_LIB_CELU=/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu
USUN_AUDYT=0
OD_NOWA=0
BEZ_STARTU=0
SPRAWDZ=0
DZIENNIK=

# ---------------------------------------------------------------------------------------------
# Część wykonywana po stronie celu (root przez ssh + sudo -n albo lokalnie). Dostaje akcję
# i wartości NAZWA=wartość; niczego nie bierze ze środowiska strony źródła. pg_bin i pg_lib
# to programy celu (--pg-bin-celu, --pg-lib-celu), nie źródła.
read -r -d '' SKRYPT_CELU <<'KONIEC' || true
set -Eeuo pipefail
export LC_ALL=C
akcja=$1
shift
konto='' cel='' hba='' gniazda='' stara='' nowa='' przejsciowa='' port='' usluga='' inne=''
pg_bin='' pg_lib='' zrodlo_id='' usun_audyt=0 od_nowa=0
for para in "$@"; do
  case ${para%%=*} in
    konto | cel | hba | gniazda | stara | nowa | przejsciowa | port | usluga | inne | pg_bin | pg_lib | \
      zrodlo_id | usun_audyt | od_nowa) printf -v "${para%%=*}" '%s' "${para#*=}" ;;
    *) echo "nieznany parametr celu: ${para%%=*}" >&2; exit 2 ;;
  esac
done
znacznik="$cel.przenosiny"

jako_konto() {
  if [ "$(id -un)" = "$konto" ]; then "$@"; else runuser -u "$konto" -- "$@"; fi
}
pg() {
  local program=$1
  shift
  jako_konto env LC_ALL=C LD_LIBRARY_PATH="$pg_lib" "$pg_bin/$program" "$@"
}
etap() { sed -n 's/^etap=//p' "$znacznik" 2>/dev/null || true; }
zrodlo_znacznika() { sed -n 's/^zrodlo=//p' "$znacznik" 2>/dev/null || true; }
zapisz_etap() {
  printf 'zrodlo=%s\netap=%s\nczas=%s\n' "$zrodlo_id" "$1" "$(date -u +%FT%TZ)" >"$znacznik.nowy"
  mv -f "$znacznik.nowy" "$znacznik"
}
identyfikator() { pg pg_controldata -D "$1" 2>/dev/null | sed -n 's/^Database system identifier: *//p'; }
stan_klastra() { pg pg_controldata -D "$1" 2>/dev/null | sed -n 's/^Database cluster state: *//p'; }
dziala() {
  [ -n "$1" ] && command -v systemctl >/dev/null 2>&1 || return 1
  case $(systemctl is-active "$1" 2>/dev/null || true) in
    active | activating | reloading | deactivating | refreshing) return 0 ;;
  esac
  return 1
}
wiersz_docelowy() { grep -Eq "^[[:space:]]*local[[:space:]]+all[[:space:]]+${nowa}[[:space:]]+peer[[:space:]]*$" "$hba"; }

# Stan celu i warunki; kod 3, gdy warunek niespełniony.
cel_stan() {
  local braki=0 j
  id -u "$konto" >/dev/null 2>&1 || { echo "BRAK: konto $konto"; braki=1; }
  for j in postgres pg_ctl pg_controldata psql pg_isready; do
    [ -x "$pg_bin/$j" ] || { echo "BRAK: $pg_bin/$j"; braki=1; }
  done
  command -v rsync >/dev/null 2>&1 || { echo "BRAK: rsync"; braki=1; }
  if [ ! -r "$hba" ]; then
    echo "BRAK: docelowy $hba (renderuje go instalacja.sh)"
    braki=1
  elif ! wiersz_docelowy; then
    echo "BRAK: w $hba wiersza 'local all $nowa peer'"
    braki=1
  elif grep -q "$przejsciowa" "$hba"; then
    echo "BŁĄD: $hba wspomina rolę przejściową $przejsciowa"
    braki=1
  fi
  [ -d "$(dirname "$cel")" ] || { echo "BRAK: katalog $(dirname "$cel")"; braki=1; }
  for j in $inne; do
    if dziala "$j"; then echo "DZIAŁA: $j (musi stać)"; braki=1; fi
  done
  if dziala "$usluga"; then echo "usługa klastra $usluga działa — zostanie zatrzymana"; fi
  if [ -f "$znacznik" ]; then
    echo "znacznik $znacznik: etap $(etap), źródło $(zrodlo_znacznika)"
    if [ "$(zrodlo_znacznika)" = "$zrodlo_id" ] && [ "$od_nowa" != 1 ] && [ "$(etap)" = gotowe ]; then
      echo "POMIŃ KOPIĘ I ROLĘ: etap gotowe — klaster już przeniesiony i działa (ponowna kopia tylko z --od-nowa)"
    elif [ "$(zrodlo_znacznika)" = "$zrodlo_id" ] && [ "$od_nowa" != 1 ] && [ "$(etap)" = rola ]; then
      echo "POMIŃ KOPIĘ: etap rola — nazwa roli już zmieniona, zostaje start i kontrola"
    elif [ "$(zrodlo_znacznika)" != "$zrodlo_id" ]; then
      echo "znacznik z innego klastra źródła — zastany katalog zostanie odsunięty"
    fi
  elif [ -e "$cel" ]; then
    echo "zastany $cel (identyfikator $(identyfikator "$cel" || true)) — zostanie odsunięty do $cel.przed-przenosinami-<czas>"
  else
    echo "brak $cel — kopia do pustego miejsca"
  fi
  [ "$braki" = 0 ] || exit 3
}

# Przed rsync: usługa klastra stoi, zastany klaster innego pochodzenia odsunięty, znacznik „kopia”.
cel_przygotuj() {
  cel_stan
  if dziala "$usluga"; then
    systemctl stop "$usluga"
    echo "zatrzymano $usluga"
  fi
  if [ -e "$cel/postmaster.pid" ]; then
    echo "BŁĄD: $cel/postmaster.pid — klaster na celu nadal działa poza $usluga" >&2
    exit 1
  fi
  if [ -e "$cel" ] && { [ ! -f "$znacznik" ] || [ "$(zrodlo_znacznika)" != "$zrodlo_id" ] || [ "$od_nowa" = 1 ]; }; then
    odsuniety="$cel.przed-przenosinami-$(date -u +%Y%m%dT%H%M%SZ)"
    mv "$cel" "$odsuniety"
    echo "odsunięto zastany klaster do $odsuniety"
  fi
  install -d -o "$konto" -g "$konto" -m 0700 "$cel"
  zapisz_etap kopia
}

# Zmiana nazwy roli na tymczasowej instancji. Wszystko tymczasowe leży w $tymczasowy.
tymczasowy=
instancja=0
psql_jako() {
  local rola=$1
  shift
  pg psql -X -q -t -A -v ON_ERROR_STOP=1 -h "$tymczasowy" -p "$port" -d postgres -U "$rola" "$@"
}
role() {
  psql_jako "$1" -c "SELECT string_agg(rolname, ' ' ORDER BY rolname) FROM pg_roles
    WHERE rolname IN ('$stara', '$nowa', '$przejsciowa')"
}
posprzataj() {
  local kod=$?
  trap - EXIT
  if [ "$instancja" = 1 ]; then
    # Rola przejściowa bez wpisu w pg_hba nikogo nie wpuści, ale nie zostawiamy jej: najpierw
    # jako nowa rola (po zmianie nazwy), inaczej jako stara (przed zmianą).
    if [ "$kod" != 0 ]; then
      psql_jako "$nowa" -c "DROP ROLE IF EXISTS \"$przejsciowa\"" 2>/dev/null ||
        psql_jako "$stara" -c "DROP ROLE IF EXISTS \"$przejsciowa\"" 2>/dev/null || true
    fi
    pg pg_ctl stop -D "$cel" -m fast -w -t 300 >/dev/null 2>&1 || echo "UWAGA: pg_ctl stop nie powiódł się" >&2
  fi
  if [ -n "$tymczasowy" ] && [ -d "$tymczasowy" ]; then
    if [ "$kod" != 0 ] && [ -f "$tymczasowy/postgres.log" ]; then
      echo "--- dziennik tymczasowej instancji (koniec) ---" >&2
      tail -n 20 "$tymczasowy/postgres.log" >&2 || true
    fi
    rm -rf -- "$tymczasowy"
  fi
  exit "$kod"
}

cel_rola() {
  local obecne wynik ma_stara=0 ma_nowa=0
  [ "$(zrodlo_znacznika)" = "$zrodlo_id" ] || { echo "BŁĄD: znacznik nie pochodzi z tego klastra źródła" >&2; exit 1; }
  [ "$(identyfikator "$cel")" = "$zrodlo_id" ] || { echo "BŁĄD: klaster w $cel ma inny identyfikator niż źródło" >&2; exit 1; }
  [ "$(cat "$cel/PG_VERSION")" = 18 ] || { echo "BŁĄD: $cel nie jest klastrem PostgreSQL 18" >&2; exit 1; }
  [ ! -e "$cel/postmaster.pid" ] || { echo "BŁĄD: klaster w $cel działa" >&2; exit 1; }
  trap posprzataj EXIT
  tymczasowy=$(mktemp -d /tmp/przenosiny-bazy.XXXXXX)
  chown "$konto:$konto" "$tymczasowy"
  chmod 0700 "$tymczasowy"
  printf '%s %s %s\n' "$przejsciowa" "$konto" "$stara" "$przejsciowa" "$konto" "$przejsciowa" \
    >"$tymczasowy/pg_ident.conf"
  { printf 'local all %s,%s peer map=%s\n' "$stara" "$przejsciowa" "$przejsciowa"; cat "$hba"; } \
    >"$tymczasowy/pg_hba.conf"
  chown "$konto:$konto" "$tymczasowy/pg_ident.conf" "$tymczasowy/pg_hba.conf"
  echo "tymczasowa instancja: gniazdo $tymczasowy, hba_file i ident_file z wpisami przejściowymi"
  instancja=1
  pg pg_ctl start -D "$cel" -l "$tymczasowy/postgres.log" -w -t 300 -o "-c port=$port -c listen_addresses= \
-c unix_socket_directories=$tymczasowy -c hba_file=$tymczasowy/pg_hba.conf -c ident_file=$tymczasowy/pg_ident.conf" \
    >/dev/null
  if obecne=$(role "$stara" 2>/dev/null); then :; else obecne=$(role "$nowa"); fi
  echo "role przed zmianą: $obecne"
  # Każda rola osobno: nazwy rozdziela jedna spacja, więc jeden wzorzec z obiema nazwami
  # (*" stara "*" nowa "*) nie trafia w role sąsiadujące na liście.
  case " $obecne " in *" $stara "*) ma_stara=1 ;; esac
  case " $obecne " in *" $nowa "*) ma_nowa=1 ;; esac
  if [ "$ma_stara$ma_nowa" = 11 ]; then
    echo "BŁĄD: istnieją obie role, $stara i $nowa — rozstrzygnij ręcznie" >&2
    exit 1
  elif [ "$ma_stara" = 1 ]; then
    psql_jako "$stara" -c "DO \$\$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$przejsciowa') THEN
        CREATE ROLE \"$przejsciowa\" SUPERUSER LOGIN;
      END IF; END \$\$"
    echo "jako $stara: CREATE ROLE $przejsciowa SUPERUSER LOGIN"
    psql_jako "$przejsciowa" -c "ALTER ROLE \"$stara\" RENAME TO \"$nowa\""
    echo "jako $przejsciowa: ALTER ROLE \"$stara\" RENAME TO \"$nowa\""
  elif [ "$ma_nowa" = 1 ]; then
    echo "nazwa roli już zmieniona — dalej tylko sprzątanie i kontrola"
  else
    echo "BŁĄD: nie ma ani $stara, ani $nowa" >&2
    exit 1
  fi
  cat "$hba" >"$tymczasowy/pg_hba.conf"
  pg pg_ctl reload -D "$cel" >/dev/null
  sleep 2
  echo "pg_hba tymczasowej instancji: tylko wiersze docelowe z $hba, przeładowano"
  psql_jako "$nowa" -c "DROP ROLE IF EXISTS \"$przejsciowa\""
  echo "jako $nowa: DROP ROLE $przejsciowa"
  if [ "$usun_audyt" = 1 ]; then
    psql_jako "$nowa" -c "DROP DATABASE IF EXISTS nexus_audyt"
    echo "jako $nowa: DROP DATABASE nexus_audyt"
  fi
  wynik=$(psql_jako "$nowa" -F ' ' -c "SELECT rolname, CASE WHEN rolsuper THEN 'superużytkownik' ELSE '' END
    FROM pg_roles WHERE rolname !~ '^pg_' ORDER BY rolname")
  echo "role po zmianie (\\du):"
  printf '%s\n' "$wynik" | sed 's/^/     /'
  grep -qx "$nowa superużytkownik" <<<"$wynik" || { echo "BŁĄD: $nowa nie jest superużytkownikiem" >&2; exit 1; }
  if grep -Eq "^($stara|$przejsciowa)( |$)" <<<"$wynik"; then
    echo "BŁĄD: zostały role $stara albo $przejsciowa" >&2
    exit 1
  fi
  if psql_jako "$stara" -c 'SELECT 1' >/dev/null 2>&1; then
    echo "BŁĄD: pg_hba nadal wpuszcza $stara" >&2
    exit 1
  fi
  echo "kontrola: $nowa jedynym superużytkownikiem spośród ról Nexusa, $stara się nie loguje"
  pg psql -X -q -t -A -h "$tymczasowy" -p "$port" -U "$nowa" -d postgres \
    -c "SELECT 'bazy: ' || string_agg(datname || ' (' || pg_get_userbyid(datdba) || ')', ', ' ORDER BY datname)
        FROM pg_database WHERE NOT datistemplate"
  zapisz_etap rola
}

# Start usługi klastra i kontrola przez docelowy pg_hba; brak wpisów tymczasowych w plikach.
cel_start() {
  local wynik i
  if grep -q "$przejsciowa" "$hba" "$cel/pg_ident.conf" 2>/dev/null; then
    echo "BŁĄD: wpis $przejsciowa w $hba albo $cel/pg_ident.conf" >&2
    exit 1
  fi
  echo "brak wpisów tymczasowych w $hba i $cel/pg_ident.conf"
  if [ -z "$usluga" ]; then
    echo "bez usługi (--usluga-celu '') — klaster zostaje zatrzymany"
    zapisz_etap gotowe
    return 0
  fi
  systemctl start "$usluga"
  for i in $(seq 1 60); do
    pg pg_isready -q -h "$gniazda" -p "$port" && break
    [ "$i" = 60 ] && { echo "BŁĄD: klaster nie przyjmuje połączeń na $gniazda" >&2; exit 1; }
    sleep 1
  done
  wynik=$(pg psql -X -q -t -A -h "$gniazda" -p "$port" -d postgres -c 'SELECT current_user')
  [ "$wynik" = "$nowa" ] || { echo "BŁĄD: psql przez usługę zalogował jako '$wynik'" >&2; exit 1; }
  echo "usługa $usluga działa, psql jako $konto → rola $wynik (peer, docelowy pg_hba)"
  zapisz_etap gotowe
}

case $akcja in
  stan) cel_stan ;;
  przygotuj) cel_przygotuj ;;
  rola) cel_rola ;;
  start) cel_start ;;
  *) echo "nieznana akcja celu: $akcja" >&2; exit 2 ;;
esac
KONIEC
# ---------------------------------------------------------------------------------------------

pomoc() { awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; }
blad_argumentu() {
  echo "przenies-baze: $*" >&2
  echo "Pomoc: $0 --help" >&2
  exit 2
}
pisz() { printf '%s\n' "$*"; printf '%s\n' "$*" >&3; }
blad() { printf 'BŁĄD: %s\n' "$*" >&2; printf 'BŁĄD: %s\n' "$*" >&3; }
krok() { pisz ""; pisz "-- $*"; }
wciecie() { while IFS= read -r w; do pisz "   $w"; done; }

ARGUMENTY=("$@")
while (($#)); do
  case $1 in
    --sprawdz) SPRAWDZ=1; shift ;;
    --usun-nexus-audyt) USUN_AUDYT=1; shift ;;
    --od-nowa) OD_NOWA=1; shift ;;
    --bez-startu) BEZ_STARTU=1; shift ;;
    -h | --help) pomoc; exit 0 ;;
    --zrodlo | --uslugi-zrodla | --host | --klucz | --znane-hosty | --cel | --pg-hba | --gniazda | --konto | \
      --stara-rola | --nowa-rola | --rola-przejsciowa | --port | --usluga-celu | --uslugi-celu | --pg-bin | \
      --pg-lib | --pg-bin-celu | --pg-lib-celu | --dziennik)
      [[ $# -ge 2 ]] || blad_argumentu "$1 wymaga wartości"
      case $1 in
        --zrodlo) ZRODLO=$2 ;;
        --uslugi-zrodla) USLUGI_ZRODLA=$2 ;;
        --host) HOST=$2 ;;
        --klucz) KLUCZ=$2 ;;
        --znane-hosty) ZNANE_HOSTY=$2 ;;
        --cel) CEL=$2 ;;
        --pg-hba) PG_HBA=$2 ;;
        --gniazda) GNIAZDA=$2 ;;
        --konto) KONTO=$2 ;;
        --stara-rola) STARA=$2 ;;
        --nowa-rola) NOWA=$2 ;;
        --rola-przejsciowa) PRZEJSCIOWA=$2 ;;
        --port) PORT=$2 ;;
        --usluga-celu) USLUGA_CELU=$2 ;;
        --uslugi-celu) USLUGI_CELU=$2 ;;
        --pg-bin) PG_BIN=$2 ;;
        --pg-lib) PG_LIB=$2 ;;
        --pg-bin-celu) PG_BIN_CELU=$2 ;;
        --pg-lib-celu) PG_LIB_CELU=$2 ;;
        --dziennik) DZIENNIK=$2 ;;
      esac
      shift 2
      ;;
    *) blad_argumentu "nieznany argument: $1" ;;
  esac
done
NOWA=${NOWA:-$KONTO}

# Wartości trafiają do poleceń po stronie celu, SQL i opcji pg_ctl -o: tylko bezpieczne znaki.
for s in "$ZRODLO" "$CEL" "$PG_HBA" "$GNIAZDA" "$PG_BIN" "$PG_LIB" "$PG_BIN_CELU" "$PG_LIB_CELU" "$KLUCZ" \
  "$ZNANE_HOSTY"; do
  [[ $s =~ ^/[A-Za-z0-9._/-]*[A-Za-z0-9._-]$ && /$s/ != */../* ]] ||
    blad_argumentu "ścieżka musi być bezwzględna, bez spacji i '..', bez / na końcu: $s"
done
for s in "$KONTO" "$STARA" "$NOWA" "$PRZEJSCIOWA"; do
  [[ $s =~ ^[a-z_][a-z0-9_-]*$ ]] || blad_argumentu "niedozwolona nazwa konta albo roli: $s"
done
[[ $STARA != "$NOWA" && $PRZEJSCIOWA != "$STARA" && $PRZEJSCIOWA != "$NOWA" ]] ||
  blad_argumentu "stara, nowa i przejściowa rola muszą być różne"
[[ $PORT =~ ^[0-9]+$ ]] || blad_argumentu "--port wymaga liczby"
for s in $USLUGI_ZRODLA $USLUGI_CELU $USLUGA_CELU; do
  [[ $s =~ ^[A-Za-z0-9@._-]+$ ]] || blad_argumentu "niedozwolona nazwa jednostki: $s"
done
[[ -z $HOST || $HOST =~ ^[A-Za-z0-9._-]+@[A-Za-z0-9.:-]+$ ]] || blad_argumentu "--host ma postać konto@adres"
if [[ -z $HOST && $CEL == "$ZRODLO" ]]; then blad_argumentu "--cel i --zrodlo to ten sam katalog"; fi

if [[ -z $DZIENNIK ]]; then
  DZIENNIK="$REPO/.logs/przenies-baze$( ((SPRAWDZ)) && echo -sprawdz)-$(date -u +%Y%m%dT%H%M%SZ).log"
fi
mkdir -p "$(dirname "$DZIENNIK")"
(umask 077 && : >>"$DZIENNIK")
if ((EUID == 0)) && [[ -n ${SUDO_UID:-} ]]; then chown "$SUDO_UID:${SUDO_GID:-$SUDO_UID}" "$DZIENNIK"; fi
exec 3>>"$DZIENNIK"
trap 'blad "przerwane w wierszu $LINENO (kod $?)"' ERR

SSH_OPCJE=(-i "$KLUCZ" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes
  -o "UserKnownHostsFile=$ZNANE_HOSTY" -o ConnectTimeout=20)
adres_celu() { if [[ -n $HOST ]]; then printf '%s:%s' "$HOST" "$1"; else printf '%s' "$1"; fi; }
na_celu() {
  local akcja=$1
  local -a parametry=(akcja "konto=$KONTO" "cel=$CEL" "hba=$PG_HBA" "gniazda=$GNIAZDA" "stara=$STARA"
    "nowa=$NOWA" "przejsciowa=$PRZEJSCIOWA" "port=$PORT" "usluga=$USLUGA_CELU" "inne=$USLUGI_CELU"
    "pg_bin=$PG_BIN_CELU" "pg_lib=$PG_LIB_CELU" "zrodlo_id=${ZRODLO_ID:-}" "usun_audyt=$USUN_AUDYT"
    "od_nowa=$OD_NOWA")
  parametry[0]=$akcja
  if [[ -z $HOST ]]; then
    bash -s -- "${parametry[@]}" <<<"$SKRYPT_CELU"
  else
    # shellcheck disable=SC2029  # argumenty celowo rozwija strona źródła, w postaci %q
    ssh "${SSH_OPCJE[@]}" "$HOST" "sudo -n bash -s -- $(printf '%q ' "${parametry[@]}")" <<<"$SKRYPT_CELU"
  fi
}
pg_zrodla() {
  local program=$1
  shift
  env LC_ALL=C LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/$program" "$@"
}

pisz "== przenies-baze$( ((SPRAWDZ)) && echo ': --sprawdz (bez zmian)')"
pisz "   źródło: $ZRODLO"
pisz "   cel:    $(adres_celu "$CEL") (konto $KONTO, hba_file $PG_HBA)"
pisz "   PostgreSQL: źródło $PG_BIN, cel $PG_BIN_CELU"
pisz "   rola:   $STARA → $NOWA przez przejściową $PRZEJSCIOWA"
pisz "   dziennik: $DZIENNIK"
printf '   polecenie: %s\n   uruchomił: %s (sudo: %s), %s\n' "$(printf '%q ' "$0" "${ARGUMENTY[@]}")" \
  "$(id -un)" "${SUDO_USER:-brak}" "$(date -u '+%F %T UTC')" >&3

# 1. Źródło --------------------------------------------------------------------------------------
krok "1. Źródło: klaster zatrzymany czysto"
BRAKI=0
if [[ ! -r $ZRODLO/PG_VERSION ]]; then
  blad "nie mogę odczytać $ZRODLO/PG_VERSION — uruchom przez sudo (klaster należy do danaco-serwis) albo popraw --zrodlo"
  exit 1
fi
[[ $(<"$ZRODLO/PG_VERSION") == 18 ]] || { blad "$ZRODLO nie jest klastrem PostgreSQL 18"; exit 1; }
for j in $USLUGI_ZRODLA; do
  stan=$(systemctl is-active "$j" 2>/dev/null || true)
  case $stan in
    active | activating | reloading | deactivating | refreshing)
      pisz "   DZIAŁA: $j — zatrzymaj usługi Nexusa (okno G3)"
      BRAKI=1
      ;;
    *) pisz "   $j: ${stan:-nieznany}" ;;
  esac
done
if [[ -e $ZRODLO/postmaster.pid ]]; then
  pisz "   DZIAŁA: $ZRODLO/postmaster.pid istnieje — klaster pracuje"
  BRAKI=1
fi
KONTROLA=$(pg_zrodla pg_controldata -D "$ZRODLO") || { blad "pg_controldata $ZRODLO nie działa"; exit 1; }
ZRODLO_ID=$(sed -n 's/^Database system identifier: *//p' <<<"$KONTROLA")
STAN_ZRODLA=$(sed -n 's/^Database cluster state: *//p' <<<"$KONTROLA")
pisz "   identyfikator klastra: $ZRODLO_ID, stan: $STAN_ZRODLA, rozmiar: $(du -sh "$ZRODLO" | cut -f1)"
if [[ $STAN_ZRODLA != "shut down" ]]; then
  pisz "   NIE ZATRZYMANY CZYSTO: stan '$STAN_ZRODLA' — kopia plików byłaby niespójna"
  BRAKI=1
fi
[[ $ZRODLO_ID =~ ^[0-9]+$ ]] || { blad "nie odczytano identyfikatora klastra"; exit 1; }

# 2. Cel -----------------------------------------------------------------------------------------
krok "2. Cel: $(adres_celu "$CEL")"
if [[ -n $HOST && ! -r $KLUCZ ]]; then blad "nie mogę odczytać klucza $KLUCZ (--klucz)"; exit 1; fi
if [[ -n $HOST && ! -r $ZNANE_HOSTY ]]; then blad "brak $ZNANE_HOSTY (--znane-hosty)"; exit 1; fi
kod=0
wynik=$(na_celu stan 2>&1) || kod=$?
wciecie <<<"$wynik"
case $kod in
  0) ;;
  3) BRAKI=1 ;;
  *) blad "sprawdzenie celu zakończone kodem $kod (ssh, klucz, known_hosts, sudo -n)"; exit 1 ;;
esac
POMIN_KOPIE=0
POMIN_ROLE=0
if grep -q '^POMIŃ KOPIĘ' <<<"$wynik"; then POMIN_KOPIE=1; fi
if grep -q '^POMIŃ KOPIĘ I ROLĘ' <<<"$wynik"; then POMIN_ROLE=1; fi

RSYNC=(rsync -aH --no-D --no-acls --no-xattrs --delete "--chown=$KONTO:$KONTO"
  "--chmod=D0700,F0600" --exclude=/postmaster.pid --exclude=/postmaster.opts --stats)
if [[ -n $HOST ]]; then RSYNC+=(-e "ssh ${SSH_OPCJE[*]}" "--rsync-path=sudo -n rsync"); fi
if ((EUID != 0)); then
  RSYNC=("${RSYNC[@]/--chown=*/}")
fi
POLECENIE_RSYNC=()
for a in "${RSYNC[@]}"; do [[ -n $a ]] && POLECENIE_RSYNC+=("$a"); done
POLECENIE_RSYNC+=("$ZRODLO/" "$(adres_celu "$CEL")/")

if ((SPRAWDZ)); then
  krok "Plan (niczego nie zmieniono)"
  pisz "   1. źródło zatrzymane czysto — sprawdzone wyżej"
  if ((POMIN_KOPIE)); then
    pisz "   2–3. kopia pominięta: cel ma już ten klaster (etap wyżej; --od-nowa kopiuje ponownie)"
  else
    pisz "   2. cel: ${USLUGA_CELU:+systemctl stop $USLUGA_CELU (jeśli działa); }zastany klaster innego pochodzenia:"
    pisz "      mv $CEL $CEL.przed-przenosinami-<czas>; install -d -o $KONTO -m 0700 $CEL; znacznik $CEL.przenosiny"
    pisz "   3. \$ $(printf '%q ' "${POLECENIE_RSYNC[@]}")"
  fi
  if ((POMIN_ROLE)); then pisz "   4. zmiana roli pominięta: etap gotowe"; fi
  pisz "   4. tymczasowa instancja jako $KONTO: pg_ctl start -D $CEL -o \"-c port=$PORT -c listen_addresses="
  pisz "        -c unix_socket_directories=<tmp> -c hba_file=<tmp>/pg_hba.conf -c ident_file=<tmp>/pg_ident.conf\""
  pisz "      <tmp>/pg_ident.conf:  $PRZEJSCIOWA $KONTO $STARA"
  pisz "                            $PRZEJSCIOWA $KONTO $PRZEJSCIOWA"
  pisz "      <tmp>/pg_hba.conf:    local all $STARA,$PRZEJSCIOWA peer map=$PRZEJSCIOWA"
  pisz "                            + wiersze docelowe z $PG_HBA"
  pisz "      jako $STARA:        CREATE ROLE \"$PRZEJSCIOWA\" SUPERUSER LOGIN"
  pisz "      jako $PRZEJSCIOWA:  ALTER ROLE \"$STARA\" RENAME TO \"$NOWA\""
  pisz "      <tmp>/pg_hba.conf = $PG_HBA; pg_ctl reload"
  pisz "      jako $NOWA:  DROP ROLE \"$PRZEJSCIOWA\""
  if ((USUN_AUDYT)); then pisz "      jako $NOWA:  DROP DATABASE nexus_audyt"; fi
  pisz "      kontrola: role (\\du) — $NOWA superużytkownikiem, bez $STARA i $PRZEJSCIOWA; $STARA się nie loguje"
  pisz "      pg_ctl stop; rm -rf <tmp> (pułapka EXIT także po błędzie)"
  if ((BEZ_STARTU)) || [[ -z $USLUGA_CELU ]]; then
    pisz "   5. bez startu usługi; kontrola braku wpisów $PRZEJSCIOWA w $PG_HBA i $CEL/pg_ident.conf"
  else
    pisz "   5. systemctl start $USLUGA_CELU; psql -h $GNIAZDA jako $KONTO → current_user = $NOWA;"
    pisz "      brak wpisów $PRZEJSCIOWA w $PG_HBA i $CEL/pg_ident.conf"
  fi
  if ((BRAKI)); then
    pisz ""
    pisz "== --sprawdz: warunki NIESPEŁNIONE (wyżej: DZIAŁA / BRAK / NIE ZATRZYMANY) — kod 1"
    exit 1
  fi
  pisz ""
  pisz "== --sprawdz: plan wykonalny, niczego nie zmieniono"
  exit 0
fi

((BRAKI == 0)) || { blad "warunki niespełnione (wyżej) — niczego nie zmieniono"; exit 1; }
if ((EUID != 0)) && [[ -n $HOST ]]; then blad "uruchom przez sudo — klaster należy do danaco-serwis"; exit 1; fi

# 3. Kopia ---------------------------------------------------------------------------------------
if ((POMIN_KOPIE)); then
  krok "2–3. Kopia pominięta: cel ma już ten klaster (etap w znaczniku)"
else
  krok "2. Cel: przygotowanie"
  wynik=$(na_celu przygotuj 2>&1) || { wciecie <<<"$wynik"; blad "przygotowanie celu nie powiodło się"; exit 1; }
  wciecie <<<"$wynik"
  krok "3. Kopia klastra"
  printf '$ %s\n' "$(printf '%q ' "${POLECENIE_RSYNC[@]}")" >&3
  kod=0
  wynik=$("${POLECENIE_RSYNC[@]}" 2>&1) || kod=$?
  printf '%s\n' "$wynik" >&3
  if ((kod != 0)); then
    grep -E '^rsync|error|failed' <<<"$wynik" | head -5 | wciecie || true
    blad "rsync zakończony kodem $kod — uruchom ponownie (kopia jest powtarzalna)"
    exit 1
  fi
  pisz "   $(grep -E '^Total transferred file size' <<<"$wynik" || echo 'skopiowano')"
  # Źródło nie mogło ruszyć w trakcie: ten sam identyfikator i nadal „shut down”.
  [[ ! -e $ZRODLO/postmaster.pid ]] || { blad "klaster źródła wystartował w trakcie kopii"; exit 1; }
fi

# 4. Rola ----------------------------------------------------------------------------------------
if ((POMIN_ROLE)); then
  krok "4. Zmiana nazwy roli pominięta: etap gotowe"
else
  krok "4. Zmiana nazwy roli $STARA → $NOWA"
  kod=0
  wynik=$(na_celu rola 2>&1) || kod=$?
  wciecie <<<"$wynik"
  ((kod == 0)) || { blad "zmiana roli nie powiodła się (tymczasowa instancja zatrzymana, wpisy tymczasowe usunięte)"; exit 1; }
fi

# 5. Start ---------------------------------------------------------------------------------------
if ((BEZ_STARTU)); then
  USLUGA_CELU=
fi
krok "5. Usługa klastra i kontrola"
kod=0
wynik=$(na_celu start 2>&1) || kod=$?
wciecie <<<"$wynik"
((kod == 0)) || { blad "kontrola po starcie nie przeszła"; exit 1; }

pisz ""
pisz "== gotowe: klaster na $(adres_celu "$CEL"), właściciel ról $NOWA"
pisz "   dalej (W4 pkt 5): przenies-chmure.sh, sprawdz-przeniesienie.sh, start usług Nexusa"
