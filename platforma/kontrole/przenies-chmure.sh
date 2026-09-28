#!/usr/bin/env bash
# Chmura Nextcloud na nowym serwerze Nexusa: ścieżki w config.php i magazyn w oc_storages
# (plan przeprowadzki: W2c pkt 4, W4 pkt 2 i G3). Uruchamia koordynator na nowym serwerze jako
# admin albo root; occ i psql pracują jako konto usług (--konto).
#
#   deploy/serwer/przenies-chmure.sh --sprawdz    plan i kontrola warunków, bez zmian
#   deploy/serwer/przenies-chmure.sh [--skanuj]   przeniesienie (--skanuj: occ files:scan --all)
#   deploy/serwer/przenies-chmure.sh --pomoc      wszystkie opcje
#
# Kiedy: w oknie G3 (W4 pkt 5), po dosyłce przenies-dane.sh i po przenies-baze.sh — occ łączy
# się z bazą nextcloud, a ta przychodzi dopiero z przeniesionym klastrem. Warunki: przenies-dane.sh
# skopiował dane/nextcloud (kod, config.php) i katalog danych z plikiem .ncdata, przenies-baze.sh
# uruchomił klaster z rolą konta usług, instalacja.sh wyrenderowała ustawienia PHP chmury
# (<produkcja>/konfiguracja/chmura/php). Każda kolejna kopia config.php albo klastra wymaga
# ponownego biegu; skrypt jest idempotentny.
#
# Klucze config.php: datadirectory i dbhost zapisał tylko occ maintenance:install, więc bez tego
# skryptu zostają stare — deploy/chmura/konfiguracja.sh ich nie ustawia. logfile, tempdirectory,
# redis host i trusted_domains konfiguracja.sh poprawia przy każdym biegu, ale w G3 rusza ona
# dopiero po tym skrypcie, a chmura ma wstać od razu — dlatego ustawia je i ten skrypt.
#
# occ na świeżej kopii nie wstaje: przy każdym poleceniu żąda .ncdata w katalogu danych i łączy się
# z bazą także w trybie serwisowym, a config.php wskazuje stary serwer. Nextcloud czyta NC_<klucz>
# przed config.php, a config:system:set zapisuje tylko plik (lib/private/Config.php), więc zmiany
# idą z NC_datadirectory i NC_dbhost. Kontrola końcowa idzie bez nich.
set -euo pipefail

TRYB=zmiana
SKANUJ=0
ZOSTAW_SERWISOWY=0
PRODUKCJA=/danaco/nexus/aplikacja/produkcja
NEXTCLOUD=
KATALOG_DANYCH=
STARY_PROJEKT=/danaco/projekty/danaco-nexus
STARY_KATALOG_DANYCH=
GNIAZDA=
PG_PORT=5433
VALKEY=
TMP_KATALOG=
LOGFILE=
DOMENA="${NEXUS_CHMURA_DOMENA:-cloud.danaco-nexus.pl}"
KONTO=danaco-nexus
PHP_INI=
# Usługi samego Nexusa na ns341156 leżą w /danaco/uslugi, poza katalogiem programów.
FRANKENPHP=/danaco/uslugi/frankenphp/frankenphp
PG_BIN=/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin
PG_LIB=/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu
HOST=danaco-nexus
DZIENNIK=

uzycie() {
    cat <<EOF
Użycie: deploy/serwer/przenies-chmure.sh [--sprawdz] [--skanuj] [--zostaw-tryb-serwisowy] [opcje]

  --sprawdz                  plan i kontrola warunków, bez zmian (kod 1: warunek niespełniony)
  --skanuj                   na końcu occ files:scan --all (wymaga gniazda Valkey)
  --zostaw-tryb-serwisowy    nie wyłącza trybu serwisowego Nextcloud na końcu
  --dziennik PLIK            domyślnie \$TMPDIR/przeprowadzka/przenies-chmure-<czas UTC>.log

Ścieżki i konto (domyślne według planu przeprowadzki):
  --produkcja KATALOG             $PRODUKCJA
  --nextcloud KATALOG             <produkcja>/dane/nextcloud (kod w nextcloud/, config.php w nextcloud/config/)
  --katalog-danych KATALOG        <produkcja>/uzytkownicy/chmura (nowy datadirectory, z plikiem .ncdata)
  --stary-projekt KATALOG         $STARY_PROJEKT
  --stary-katalog-danych KATALOG  <stary-projekt>/dane/nextcloud/dane
  --gniazda KATALOG               <produkcja>/dane/run (gniazda PostgreSQL i Valkey)
  --pg-port PORT                  $PG_PORT
  --valkey GNIAZDO                <gniazda>/valkey.sock
  --tmp KATALOG                   <produkcja>/dane/tmp (tempdirectory)
  --logfile PLIK                  <nextcloud>/nextcloud.log
  --domena NAZWA                  $DOMENA (albo NEXUS_CHMURA_DOMENA)
  --konto NAZWA                   $KONTO (właściciel config.php; rola bazy przez peer)
  --php-ini KATALOG               <produkcja>/konfiguracja/chmura/php (PHP_INI_SCAN_DIR, renderuje instalacja.sh)
  --frankenphp PLIK               $FRANKENPHP
  --pg-bin KATALOG                $PG_BIN
  --pg-lib KATALOG                $PG_LIB
  --host NAZWA                    $HOST (na serwerze o innej nazwie skrypt odmawia pracy)
EOF
}

wartosc() {
    [[ $# -ge 2 && -n "$2" ]] || { echo "Opcja $1 wymaga wartości (spis: --pomoc)." >&2; exit 2; }
}

while (($#)); do
    case "$1" in
        --sprawdz) TRYB=sprawdz ;;
        --skanuj) SKANUJ=1 ;;
        --zostaw-tryb-serwisowy) ZOSTAW_SERWISOWY=1 ;;
        --pomoc | -h | --help) uzycie; exit 0 ;;
        --dziennik) wartosc "$@"; DZIENNIK="$2"; shift ;;
        --produkcja) wartosc "$@"; PRODUKCJA="$2"; shift ;;
        --nextcloud) wartosc "$@"; NEXTCLOUD="$2"; shift ;;
        --katalog-danych) wartosc "$@"; KATALOG_DANYCH="$2"; shift ;;
        --stary-projekt) wartosc "$@"; STARY_PROJEKT="$2"; shift ;;
        --stary-katalog-danych) wartosc "$@"; STARY_KATALOG_DANYCH="$2"; shift ;;
        --gniazda) wartosc "$@"; GNIAZDA="$2"; shift ;;
        --pg-port) wartosc "$@"; PG_PORT="$2"; shift ;;
        --valkey) wartosc "$@"; VALKEY="$2"; shift ;;
        --tmp) wartosc "$@"; TMP_KATALOG="$2"; shift ;;
        --logfile) wartosc "$@"; LOGFILE="$2"; shift ;;
        --domena) wartosc "$@"; DOMENA="$2"; shift ;;
        --konto) wartosc "$@"; KONTO="$2"; shift ;;
        --php-ini) wartosc "$@"; PHP_INI="$2"; shift ;;
        --frankenphp) wartosc "$@"; FRANKENPHP="$2"; shift ;;
        --pg-bin) wartosc "$@"; PG_BIN="$2"; shift ;;
        --pg-lib) wartosc "$@"; PG_LIB="$2"; shift ;;
        --host) wartosc "$@"; HOST="$2"; shift ;;
        *) echo "Nieznana opcja: $1 (spis: --pomoc)." >&2; exit 2 ;;
    esac
    shift
done

bez_ukosnika() {
    local sciezka="$1"
    while [[ "$sciezka" == */ && "$sciezka" != / ]]; do sciezka="${sciezka%/}"; done
    printf '%s' "$sciezka"
}

PRODUKCJA="$(bez_ukosnika "$PRODUKCJA")"
NEXTCLOUD="$(bez_ukosnika "${NEXTCLOUD:-$PRODUKCJA/dane/nextcloud}")"
KATALOG_DANYCH="$(bez_ukosnika "${KATALOG_DANYCH:-$PRODUKCJA/uzytkownicy/chmura}")"
STARY_PROJEKT="$(bez_ukosnika "$STARY_PROJEKT")"
STARY_KATALOG_DANYCH="$(bez_ukosnika "${STARY_KATALOG_DANYCH:-$STARY_PROJEKT/dane/nextcloud/dane}")"
GNIAZDA="$(bez_ukosnika "${GNIAZDA:-$PRODUKCJA/dane/run}")"
VALKEY="${VALKEY:-$GNIAZDA/valkey.sock}"
TMP_KATALOG="$(bez_ukosnika "${TMP_KATALOG:-$PRODUKCJA/dane/tmp}")"
LOGFILE="${LOGFILE:-$NEXTCLOUD/nextcloud.log}"
PHP_INI="$(bez_ukosnika "${PHP_INI:-$PRODUKCJA/konfiguracja/chmura/php}")"
KOD="$NEXTCLOUD/nextcloud"
DBHOST="$GNIAZDA:$PG_PORT"

for sciezka in "$PRODUKCJA" "$NEXTCLOUD" "$KATALOG_DANYCH" "$STARY_PROJEKT" "$STARY_KATALOG_DANYCH" \
    "$GNIAZDA" "$VALKEY" "$TMP_KATALOG" "$LOGFILE" "$PHP_INI" "$FRANKENPHP" "$PG_BIN"; do
    [[ "$sciezka" == /* ]] || { echo "Ścieżka musi być bezwzględna: $sciezka" >&2; exit 2; }
done
[[ "$PG_PORT" =~ ^[0-9]+$ ]] || { echo "Port PostgreSQL musi być liczbą: $PG_PORT" >&2; exit 2; }
if ((SKANUJ && ZOSTAW_SERWISOWY)); then
    echo "--skanuj wymaga wyłączenia trybu serwisowego, więc nie łączy się z --zostaw-tryb-serwisowy." >&2
    exit 2
fi

# Ochrona starego serwera: tam te same polecenia zepsułyby działającą chmurę produkcji.
TEN_HOST="$(uname -n)"
if [[ "${TEN_HOST%%.*}" != "${HOST%%.*}" ]]; then
    echo "BŁĄD: to nie jest serwer $HOST (tu: $TEN_HOST). Skrypt działa tylko na nowym serwerze Nexusa; inną nazwę podaje --host." >&2
    exit 1
fi

DZIENNIK="${DZIENNIK:-${TMPDIR:-/tmp}/przeprowadzka/przenies-chmure-$(date -u +%Y%m%dT%H%M%SZ).log}"
mkdir -p "$(dirname "$DZIENNIK")"
exec > >(tee -a "$DZIENNIK") 2>&1

# Klucze config.php: klucz (słowa jak w occ), wartość docelowa, czy konfiguracja.sh ustawia go sam.
# datadirectory i dbhost zapisał tylko occ maintenance:install; resztę konfiguracja.sh poprawia przy
# każdym biegu, ale w G3 rusza dopiero po tym skrypcie (redis host tylko przy istniejącym gnieździe).
KLUCZE=(
    "datadirectory" "$KATALOG_DANYCH" nie
    "dbhost" "$DBHOST" nie
    "logfile" "$LOGFILE" tak
    "tempdirectory" "$TMP_KATALOG" tak
    "redis host" "$VALKEY" tak
    "trusted_domains 0" "localhost" tak
    "trusted_domains 1" "127.0.0.1" tak
    "trusted_domains 2" "$DOMENA" tak
)

BLEDY=0
SERWIS_WLACZONY=0
krok() { printf '\n== %s (%s)\n' "$*" "$(date -u +%H:%M:%SZ)"; }
ok() { printf '   ok: %s\n' "$*"; }
uwaga() { printf '   uwaga: %s\n' "$*"; }
blad() { printf '   BŁĄD: %s\n' "$*"; BLEDY=$((BLEDY + 1)); }
wciecie() { sed -e 's/^/      /'; }

przerwij() {
    printf '\nBŁĄD: %s\n' "$*"
    if ((SERWIS_WLACZONY)); then
        printf 'Nextcloud zostaje w trybie serwisowym. Po usunięciu przyczyny uruchom skrypt ponownie.\n'
    fi
    printf 'Dziennik: %s\n' "$DZIENNIK"
    exit 1
}

jako_konto() {
    if [[ "$(id -un)" == "$KONTO" ]]; then
        "$@"
    else
        sudo -n -u "$KONTO" -- "$@"
    fi
}

# occ jak w deploy/chmura/konfiguracja.sh, lecz jako konto usług i z czystym środowiskiem.
# deploy/chmura/occ.sh się nie nadaje: jego sudo usuwa zmienne NC_*.
_occ() {
    local -a srodowisko=(PATH=/usr/bin:/bin LANG=C.UTF-8 HOME="$NEXTCLOUD" TMPDIR="$TMP_KATALOG"
        PHP_INI_SCAN_DIR="$PHP_INI")
    if [[ "$1" == --nadpisz ]]; then
        shift
        srodowisko+=("NC_datadirectory=$KATALOG_DANYCH" "NC_dbhost=$DBHOST")
    fi
    # shellcheck disable=SC2016  # $1 i $@ rozwija powłoka potomna.
    jako_konto /usr/bin/env -i "${srodowisko[@]}" /bin/bash -c 'cd "$1" && shift && exec "$@"' occ \
        "$KOD" "$FRANKENPHP" php-cli occ --no-interaction "$@"
}
occ() { _occ "$@"; }
occ_nadpisz() { _occ --nadpisz "$@"; }

psql_chmury() {
    jako_konto /usr/bin/env -i LANG=C.UTF-8 LD_LIBRARY_PATH="$PG_LIB" PGAPPNAME=przenies-chmure \
        "$PG_BIN/psql" -X -h "$GNIAZDA" -p "$PG_PORT" -d "$BAZA" -v ON_ERROR_STOP=1 -qtA "$@"
}

# Identyfikator magazynu jak \OC\Files\Storage\Local::getId() i Storage::adjustStorageId().
id_magazynu() {
    local katalog="${1//\/\//\/}" id
    [[ "$katalog" == */ ]] || katalog="$katalog/"
    id="local::$katalog"
    if (($(printf '%s' "$id" | wc -c) > 64)); then
        id="$(printf '%s' "$id" | md5sum | cut -d' ' -f1)"
    fi
    printf '%s' "$id"
}

# Liczby wierszy: „stary|nowy|inne pod starą ścieżką”.
stan_magazynu() {
    psql_chmury -v tabela="$TABELA" -v stary="$ID_STARY" -v nowy="$ID_NOWY" -v prefiks="$PREFIKS_STARY" <<'SQL'
SELECT (SELECT count(*) FROM :"tabela" WHERE id = :'stary')
    || '|' || (SELECT count(*) FROM :"tabela" WHERE id = :'nowy')
    || '|' || (SELECT count(*) FROM :"tabela" WHERE starts_with(id, :'prefiks') AND id <> :'stary');
SQL
}

opisz_magazyny() {
    psql_chmury -v tabela="$TABELA" -v filecache="$TABELA_PLIKOW" <<'SQL'
SELECT s.numeric_id || '  ' || s.id || '  (wpisów w filecache: '
    || (SELECT count(*) FROM :"filecache" f WHERE f.storage = s.numeric_id) || ')'
FROM :"tabela" s WHERE s.id LIKE 'local::%' OR length(s.id) = 32 ORDER BY s.numeric_id LIMIT 20;
SQL
}

# Zmiana w jednej transakcji: inna liczba zmienionych wierszy niż 1 wycofuje całość.
przenies_magazyn() {
    psql_chmury -v tabela="$TABELA" -v stary="$ID_STARY" -v nowy="$ID_NOWY" <<'SQL'
BEGIN;
SET LOCAL przenosiny.tabela TO :'tabela';
SET LOCAL przenosiny.stary TO :'stary';
SET LOCAL przenosiny.nowy TO :'nowy';
DO $przenosiny$
DECLARE
    zmienione integer;
BEGIN
    EXECUTE format('UPDATE %I SET id = $1 WHERE id = $2', current_setting('przenosiny.tabela'))
        USING current_setting('przenosiny.nowy'), current_setting('przenosiny.stary');
    GET DIAGNOSTICS zmienione = ROW_COUNT;
    IF zmienione <> 1 THEN
        RAISE EXCEPTION 'w tabeli % zmieniono % wierszy zamiast 1; transakcja wycofana',
            current_setting('przenosiny.tabela'), zmienione;
    END IF;
END
$przenosiny$;
COMMIT;
SQL
}

# Liczby z stan_magazynu do ILE_STARYCH, ILE_NOWYCH, ILE_INNYCH; kod 1, gdy zapytanie zawiodło.
policz_magazyny() {
    local wynik
    wynik="$(stan_magazynu)" || return 1
    IFS='|' read -r ILE_STARYCH ILE_NOWYCH ILE_INNYCH <<<"$wynik"
    [[ "$ILE_STARYCH|$ILE_NOWYCH|$ILE_INNYCH" =~ ^[0-9]+\|[0-9]+\|[0-9]+$ ]]
}

if [[ "$TRYB" == sprawdz ]]; then
    krok "Przeniesienie chmury Nextcloud: tryb --sprawdz, bez zmian"
else
    krok "Przeniesienie chmury Nextcloud"
fi
printf '   serwer %s, konto usług %s, dziennik %s\n' "$TEN_HOST" "$KONTO" "$DZIENNIK"
printf '   Nextcloud %s, katalog danych %s\n' "$KOD" "$KATALOG_DANYCH"
printf '   stary katalog danych %s\n' "$STARY_KATALOG_DANYCH"

krok "Warunki"
if [[ -x "$FRANKENPHP" ]]; then ok "FrankenPHP: $FRANKENPHP"; else blad "brak programu FrankenPHP: $FRANKENPHP"; fi
if [[ -x "$PG_BIN/psql" && -x "$PG_BIN/pg_isready" ]]; then
    ok "klient PostgreSQL: $PG_BIN"
else
    blad "brak psql lub pg_isready w $PG_BIN"
fi
id -u "$KONTO" >/dev/null 2>&1 || blad "brak konta $KONTO"
if ((BLEDY == 0)) && ! jako_konto true 2>/dev/null; then
    blad "nie da się działać jako $KONTO (sudo -n -u $KONTO); uruchom jako danaco-admin albo root"
fi
((BLEDY == 0)) || przerwij "bez programów i konta usług dalsza kontrola nie ma sensu"

if jako_konto test -d "$PHP_INI" && jako_konto test -r "$PHP_INI"; then
    ok "ustawienia PHP: $PHP_INI"
else
    blad "konto $KONTO nie czyta katalogu ustawień PHP $PHP_INI (--php-ini; renderuje go instalacja.sh)"
fi
if jako_konto test -f "$KOD/occ" && jako_konto test -f "$KOD/version.php"; then
    ok "kod Nextcloud: $KOD"
else
    blad "brak kodu Nextcloud w $KOD (occ, version.php) — najpierw przenies-dane.sh"
fi
wlasciciel="$(jako_konto stat -c %U "$KOD/config/config.php" 2>/dev/null || true)"
if [[ -z "$wlasciciel" ]]; then
    blad "brak $KOD/config/config.php — bez niego instalacja założyłaby nową, pustą chmurę (W4 pkt 2)"
elif [[ "$wlasciciel" != "$KONTO" ]]; then
    blad "config.php należy do $wlasciciel, a occ działa tylko jako właściciel pliku ($KONTO)"
else
    ok "config.php należy do $KONTO"
fi
if jako_konto test -f "$KATALOG_DANYCH/.ncdata" && jako_konto test -w "$KATALOG_DANYCH"; then
    ok "katalog danych z plikiem .ncdata: $KATALOG_DANYCH"
else
    blad "brak zapisywalnego katalogu danych z plikiem .ncdata: $KATALOG_DANYCH (--katalog-danych; kopiuje go przenies-dane.sh)"
fi
if jako_konto test -d "$TMP_KATALOG" && jako_konto test -w "$TMP_KATALOG"; then
    ok "katalog tymczasowy: $TMP_KATALOG"
else
    blad "brak zapisywalnego katalogu tymczasowego $TMP_KATALOG (--tmp)"
fi
if jako_konto test -w "$(dirname "$LOGFILE")"; then
    ok "katalog dziennika Nextcloud: $(dirname "$LOGFILE")"
else
    blad "brak zapisywalnego katalogu dla $LOGFILE (--logfile)"
fi
if jako_konto test -S "$VALKEY"; then
    ok "gniazdo Valkey: $VALKEY"
elif ((SKANUJ)); then
    blad "brak gniazda Valkey $VALKEY — files:scan (--skanuj) potrzebuje blokad w Valkey"
else
    uwaga "brak gniazda Valkey $VALKEY — chmura ruszy dopiero z usługą danaco-nexus-valkey"
fi
if jako_konto /usr/bin/env -i LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/pg_isready" -q -h "$GNIAZDA" -p "$PG_PORT"; then
    ok "PostgreSQL przyjmuje połączenia: $DBHOST"
else
    blad "PostgreSQL nie przyjmuje połączeń na $DBHOST — najpierw przenies-baze.sh i usługa klastra"
fi

SERWIS_PRZED=nieznany
if ((BLEDY == 0)); then
    if wyjscie="$(occ_nadpisz status --output=json 2>&1)"; then
        stan="$(grep '^{' <<<"$wyjscie" | tail -1 || true)"
        wersja="$(sed -n 's/.*"versionstring":"\([^"]*\)".*/\1/p' <<<"$stan")"
        if [[ "$stan" == *'"maintenance":true'* ]]; then SERWIS_PRZED=włączony; else SERWIS_PRZED=wyłączony; fi
        if [[ "$stan" != *'"installed":true'* ]]; then
            blad "config.php nie ma installed=true — to nie jest przeniesiona instancja"
        elif [[ "$stan" != *'"needsDbUpgrade":false'* ]]; then
            blad "Nextcloud $wersja wymaga aktualizacji bazy — kod musi mieć wersję ze starego serwera"
        else
            ok "occ (z NC_datadirectory i NC_dbhost): Nextcloud $wersja, tryb serwisowy $SERWIS_PRZED"
        fi
    else
        blad "occ nie wstaje nawet z nowymi ścieżkami w NC_*:"
        head -8 <<<"$wyjscie" | wciecie
    fi
fi

if ((BLEDY == 0)); then
    typ="$(occ_nadpisz config:system:get dbtype 2>/dev/null || true)"
    BAZA="$(occ_nadpisz config:system:get dbname --default-value=nextcloud 2>/dev/null || true)"
    prefiks="$(occ_nadpisz config:system:get dbtableprefix --default-value=oc_ 2>/dev/null || true)"
    TABELA="${prefiks,,}storages"
    TABELA_PLIKOW="${prefiks,,}filecache"
    if [[ "$typ" != pgsql ]]; then
        blad "config.php: dbtype=$typ, a skrypt obsługuje wyłącznie pgsql"
    elif psql_chmury -c 'SELECT 1' >/dev/null; then
        ok "baza $BAZA dostępna dla $KONTO (peer), tabela magazynów $TABELA"
    else
        blad "psql jako $KONTO do bazy $BAZA nie działa — rola po przenies-baze.sh i wpis peer w pg_hba.conf"
    fi
fi

ID_STARY="$(id_magazynu "$STARY_KATALOG_DANYCH")"
ID_NOWY="$(id_magazynu "$KATALOG_DANYCH")"
PREFIKS_STARY="local::${STARY_KATALOG_DANYCH//\/\//\/}/"
STAN_MAGAZYNU=
if ((BLEDY == 0)); then
    if ! policz_magazyny; then
        blad "zapytanie o $TABELA w bazie $BAZA nie powiodło się"
    elif ((ILE_INNYCH > 0)); then
        blad "$TABELA ma $ILE_INNYCH innych magazynów pod starą ścieżką, a skrypt przenosi tylko główny:"
        opisz_magazyny | wciecie
    elif ((ILE_STARYCH == 1 && ILE_NOWYCH == 0)); then
        STAN_MAGAZYNU=stary
        ok "$TABELA: magazyn $ID_STARY czeka na przeniesienie"
    elif ((ILE_STARYCH == 0 && ILE_NOWYCH == 1)); then
        STAN_MAGAZYNU=nowy
        ok "$TABELA: magazyn ma już nową ścieżkę $ID_NOWY"
    elif ((ILE_STARYCH == 1 && ILE_NOWYCH == 1)); then
        blad "$TABELA ma i stary, i nowy magazyn; nowy powstał, gdy Nextcloud pracował z nową ścieżką przed przeniesieniem — zdecyduj ręcznie:"
        opisz_magazyny | wciecie
    else
        blad "$TABELA nie ma magazynu $ID_STARY ani $ID_NOWY — sprawdź --stary-katalog-danych:"
        opisz_magazyny | wciecie
    fi
fi

((BLEDY == 0)) || przerwij "warunki niespełnione: $BLEDY (niczego nie zmieniono)"

krok "Plan"
# datadirectory i dbhost z config.php da się odczytać dopiero wtedy, gdy occ wstaje bez NC_*.
CZYSTY=0
if occ status --output=json >/dev/null 2>&1; then CZYSTY=1; fi
ZMIANY=()
printf '   %-18s %-16s %s\n' "klucz config.php" "konfiguracja.sh" "obecna → docelowa"
for ((i = 0; i < ${#KLUCZE[@]}; i += 3)); do
    klucz="${KLUCZE[i]}"
    cel="${KLUCZE[i + 1]}"
    read -r -a czesci <<<"$klucz"
    if [[ "$klucz" == datadirectory || "$klucz" == dbhost ]] && ((!CZYSTY)); then
        obecna="(stara; occ bez NC_* nie wstaje)"
    elif [[ "$klucz" == datadirectory || "$klucz" == dbhost ]]; then
        obecna="$(occ config:system:get "${czesci[@]}" 2>/dev/null)" || obecna="(brak)"
    else
        obecna="$(occ_nadpisz config:system:get "${czesci[@]}" 2>/dev/null)" || obecna="(brak)"
    fi
    if [[ "$obecna" == "$cel" ]]; then
        printf '   %-18s %-16s bez zmian: %s\n' "$klucz" "${KLUCZE[i + 2]}" "$cel"
    else
        printf '   %-18s %-16s %s → %s\n' "$klucz" "${KLUCZE[i + 2]}" "$obecna" "$cel"
        ZMIANY+=("$i")
    fi
done
if [[ "$STAN_MAGAZYNU" == stary ]]; then
    printf '   %s: UPDATE SET id = %s WHERE id = %s (jedna transakcja, dokładnie 1 wiersz)\n' \
        "$TABELA" "$ID_NOWY" "$ID_STARY"
else
    printf '   %s: bez zmian\n' "$TABELA"
fi
DO_ZMIANY=0
if ((${#ZMIANY[@]} > 0)) || [[ "$STAN_MAGAZYNU" == stary ]]; then
    DO_ZMIANY=1
    printf '   tryb serwisowy: włączony przed zmianami (teraz %s)\n' "$SERWIS_PRZED"
fi
if ((ZOSTAW_SERWISOWY)); then
    printf '   na końcu: tryb serwisowy zostaje\n'
else
    printf '   na końcu: occ maintenance:mode --off\n'
fi
if ((SKANUJ)); then printf '   na końcu: occ files:scan --all\n'; fi

if [[ "$TRYB" == sprawdz ]]; then
    krok "Tryb --sprawdz: warunki spełnione, niczego nie zmieniono"
    exit 0
fi

if ((DO_ZMIANY)); then
    krok "Tryb serwisowy"
    occ_nadpisz maintenance:mode --on || przerwij "nie udało się włączyć trybu serwisowego"
    SERWIS_WLACZONY=1

    krok "config.php (occ config:system:set)"
    for i in "${ZMIANY[@]}"; do
        read -r -a czesci <<<"${KLUCZE[i]}"
        occ_nadpisz config:system:set "${czesci[@]}" --value="${KLUCZE[i + 1]}" \
            || przerwij "occ config:system:set ${KLUCZE[i]} nie powiódł się"
    done

    if [[ "$STAN_MAGAZYNU" == stary ]]; then
        krok "$TABELA: $ID_STARY → $ID_NOWY"
        przenies_magazyn || przerwij "zmiana w $TABELA wycofana (transakcja)"
        ok "zmieniono 1 wiersz"
    fi
else
    krok "Nic do zmiany: config.php i $TABELA mają już nowe ścieżki"
fi

krok "Kontrola bez NC_* (sam config.php)"
BLEDY=0
if wyjscie="$(occ status --output=json 2>&1)"; then
    ok "occ wstaje bez nadpisań"
    for ((i = 0; i < ${#KLUCZE[@]}; i += 3)); do
        read -r -a czesci <<<"${KLUCZE[i]}"
        obecna="$(occ config:system:get "${czesci[@]}" 2>/dev/null)" || obecna="(brak)"
        if [[ "$obecna" == "${KLUCZE[i + 1]}" ]]; then
            ok "${KLUCZE[i]} = $obecna"
        else
            blad "${KLUCZE[i]} = $obecna, oczekiwano ${KLUCZE[i + 1]}"
        fi
    done
    # Bez --private: wartości wrażliwe (m.in. datadirectory, dbhost, redis host) są zamaskowane,
    # więc sprawdza je pętla wyżej; tu chodzi o pozostałe klucze.
    if lista="$(occ config:list system 2>/dev/null)"; then
        pozostale="$(grep -F -- "$STARY_PROJEKT" <<<"$lista" || true)"
        if [[ -n "$pozostale" ]]; then
            blad "config.php nadal zawiera ścieżki $STARY_PROJEKT (popraw occ config:system:set i uruchom ponownie):"
            wciecie <<<"$pozostale"
        else
            ok "config.php bez ścieżek $STARY_PROJEKT"
        fi
    else
        blad "occ config:list system nie powiódł się"
    fi
else
    blad "occ bez NC_* nie wstaje:"
    head -8 <<<"$wyjscie" | wciecie
fi
if ! policz_magazyny; then
    blad "zapytanie o $TABELA nie powiodło się"
elif ((ILE_STARYCH == 0 && ILE_NOWYCH == 1 && ILE_INNYCH == 0)); then
    ok "$TABELA: $ID_NOWY"
else
    blad "$TABELA: starych $ILE_STARYCH, nowych $ILE_NOWYCH, innych pod starą ścieżką $ILE_INNYCH"
fi
((BLEDY == 0)) || przerwij "kontrola końcowa nie przeszła: $BLEDY"

if ((!ZOSTAW_SERWISOWY)); then
    krok "Wyłączenie trybu serwisowego"
    occ maintenance:mode --off || przerwij "nie udało się wyłączyć trybu serwisowego"
    SERWIS_WLACZONY=0
fi

if ((SKANUJ)); then
    krok "occ files:scan --all"
    occ files:scan --all || przerwij "files:scan nie powiódł się; przeniesienie jest gotowe, skanowanie powtórz ręcznie"
fi

krok "Gotowe"
printf '   config.php: zmienionych kluczy %d; %s: %s\n' "${#ZMIANY[@]}" "$TABELA" "$ID_NOWY"
printf '   dziennik: %s\n' "$DZIENNIK"
