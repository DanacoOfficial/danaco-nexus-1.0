#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Instalacja i konfiguracja Nextcloud (chmura osobista Danaco Nexus).
# Uruchamiana przez deploy/instalacja.sh jako konto usługi; idempotentna.
#
# Tworzy (tylko raz):
#   rolę i bazę PostgreSQL „nextcloud” (hasło losowe w dane/nextcloud/db-haslo, prawa 600),
#   instalację Nextcloud z kontem „admin” (hasło początkowe losowe w
#   dane/nextcloud/admin-haslo-poczatkowe – do zmiany przez właściciela),
#   hasło aplikacji dla Nexusa (cloud-token w katalogu sekretów etapu, nie w config/) do WebDAV.
# Za każdym razem ustawia konfigurację systemową (domeny, proxy, pamięć podręczna, język).
#
# Konto i ścieżki to parametry instalacji; bez nich obowiązuje układ produkcji ns341156
# (ścieżki wyżej względem /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus). Oprócz parametrów
# deploy/chmura/occ.sh (NEXUS_CHMURA_KONTO, _KATALOG, _PHP_INI, _TMP):
#   NEXUS_CHMURA_DANE        pliki kont Nextcloud [uzytkownicy/chmura],
#   NEXUS_CHMURA_GNIAZDA     gniazda PostgreSQL i Valkey [dane/run],
#   NEXUS_CHMURA_TOKEN_FILE  hasło aplikacji dla Nexusa — to samo ustawienie czyta Nexus
#                            [cloud-token w katalogu sekretów etapu produkcji],
#   NEXUS_CHMURA_DOMENA      host publiczny chmury [cloud.danaco-nexus.pl],
#   NEXUS_CHMURA_SCIEZKA     ścieżka pod hostem, np. /chmura (overwritewebroot) [pusta],
#   NEXUS_CHMURA_BAZA        rola i baza PostgreSQL [nextcloud],
#   NEXUS_CHMURA_VALKEY      gniazdo Valkey na pamięć i blokady (baza 1); pusta wartość = bez Valkey
#                            (APCu i blokady w bazie) [<gniazda>/valkey.sock],
#   NEXUS_CHMURA_PROXY       adres, z którego łączy się Caddy hosta (overwritecondaddr,
#                            trusted_proxies) [127.0.0.1].
# Druga instancja (chmura przedsionka) dostaje komplet parametrów z deploy/chmura/staging.sh.
# Kod 3: config.php wskazuje inne katalogi danych albo bazy niż te parametry (niczego nie
# zmieniono).
set -euo pipefail

# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/../uklad.sh"
PRODUKCJA=/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus
KONTO="${NEXUS_CHMURA_KONTO:-danaco-nexus}"
NC_KATALOG="${NEXUS_CHMURA_KATALOG:-$PRODUKCJA/data/nextcloud}"
NC="$NC_KATALOG/nextcloud"
NC_DANE="${NEXUS_CHMURA_DANE:-$PRODUKCJA/data/uzytkownicy/chmura}"
# FrankenPHP i klient PostgreSQL usług samego Nexusa z /danaco-nexus/danaco-services — ten sam FrankenPHP,
# na którym działa chmura.
FRANKENPHP=/danaco-nexus/danaco-services/frankenphp/frankenphp
PG_BIN=/danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin
PG_SRODOWISKO=(LD_LIBRARY_PATH=/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu)
GNIAZDA="${NEXUS_CHMURA_GNIAZDA:-$PRODUKCJA/data/run}"
PG_GNIAZDO="$GNIAZDA"
PG_PORT=5433
DOMENA_CHMURY="${NEXUS_CHMURA_DOMENA:-cloud.danaco-nexus.pl}"
SCIEZKA_CHMURY="${NEXUS_CHMURA_SCIEZKA:-}"
SCIEZKA_CHMURY="${SCIEZKA_CHMURY%/}"
BAZA="${NEXUS_CHMURA_BAZA:-nextcloud}"
# Bez dwukropka: jawnie pusta wartość wyłącza Valkey (osobna instancja nie dzieli bazy 1 produkcji).
VALKEY="${NEXUS_CHMURA_VALKEY-$GNIAZDA/valkey.sock}"
PROXY="${NEXUS_CHMURA_PROXY:-127.0.0.1}"
ADMIN="admin"
TYMCZASOWE="${NEXUS_CHMURA_TMP:-$PRODUKCJA/data/tmp}"
PHP_INI="${NEXUS_CHMURA_PHP_INI:-$PRODUKCJA/config/chmura/php}"

export PHP_INI_SCAN_DIR="$PHP_INI" TMPDIR="$TYMCZASOWE" HOME="$NC_KATALOG"

case "$BAZA" in
    *[!a-z0-9_]* | "" | [0-9]*) echo "NEXUS_CHMURA_BAZA: dozwolone małe litery, cyfry i _ ($BAZA)" >&2; exit 2 ;;
esac
case "$SCIEZKA_CHMURY" in
    "" | /[A-Za-z0-9_-]*) ;;
    *) echo "NEXUS_CHMURA_SCIEZKA: oczekiwano /nazwa albo pustej ($SCIEZKA_CHMURY)" >&2; exit 2 ;;
esac

if [ "$(id -un)" != "$KONTO" ]; then
    echo "Uruchom jako $KONTO: sudo -u $KONTO $0" >&2
    exit 1
fi
umask 077

occ() { (cd "$NC" && "$FRANKENPHP" php-cli occ --no-interaction "$@"); }
losowe_haslo() { head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 40; }
psql_nexus() { env "${PG_SRODOWISKO[@]}" "$PG_BIN/psql" -h "$PG_GNIAZDO" -p "$PG_PORT" -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

# Instancja z innej maszyny albo innego układu (config.php z installed=true, ale z datadirectory
# albo dbhost innym niż tutaj, i occ, który na niej nie wstaje): „occ status” niżej uznałby ją
# za niezainstalowaną, a krok bazy założyłby nowe db-haslo. Kod 3 = nic nie zmieniono, ścieżki
# w config.php poprawia administrator, a instalacja.sh pominie start chmury.
# Działająca instancja (occ wstaje) idzie dalej jak dotąd, nawet z innymi ścieżkami.
KONFIGURACJA_NC="$NC/config/config.php"
if [ -f "$KONFIGURACJA_NC" ]; then
    # shellcheck disable=SC2016  # $CONFIG i $c rozwija PHP, nie powłoka.
    mapfile -t stan_nc < <(PLIK_KONFIGURACJI="$KONFIGURACJA_NC" "$FRANKENPHP" php-cli -r '
        ini_set("display_errors", "stderr");
        require getenv("PLIK_KONFIGURACJI");
        $c = $CONFIG ?? [];
        printf("%s\n%s\n%s\n", empty($c["installed"]) ? "nie" : "tak", $c["datadirectory"] ?? "", $c["dbhost"] ?? "");')
    if [ "${#stan_nc[@]}" -ne 3 ]; then
        echo "Nie udało się odczytać $KONFIGURACJA_NC." >&2
        exit 1
    fi
    if [ "${stan_nc[0]}" = tak ] \
        && { [ "${stan_nc[1]}" != "$NC_DANE" ] || [ "${stan_nc[2]}" != "$PG_GNIAZDO:$PG_PORT" ]; } \
        && [[ "$(occ status --output=json 2>/dev/null || true)" != *'"installed":true'* ]]; then
        echo "Nextcloud z innymi katalogami: config.php ma datadirectory=${stan_nc[1]}," \
            "dbhost=${stan_nc[2]}, a tutaj $NC_DANE i $PG_GNIAZDO:$PG_PORT." >&2
        echo "Nie instaluję nowej instancji i niczego nie zmieniam — popraw datadirectory i dbhost" \
            "w $KONFIGURACJA_NC, potem ponownie instalacja.sh." >&2
        exit 3
    fi
fi

echo "== Baza danych $BAZA"
if [ ! -s "$NC_KATALOG/db-haslo" ] && [ "${stan_nc[0]:-nie}" = tak ]; then
    # Zainstalowana instancja bez db-haslo (np. odtworzona z kopii, w której plik jest sekretem
    # poza nią): hasło roli jest już w config.php. Nowe losowe hasło zmieniłoby rolę, a Nextcloud
    # łączyłby się starym — chmura przestałaby działać (28.09, ns341156).
    # shellcheck disable=SC2016  # $CONFIG rozwija PHP, nie powłoka.
    (umask 077; PLIK_KONFIGURACJI="$KONFIGURACJA_NC" "$FRANKENPHP" php-cli -r '
        include getenv("PLIK_KONFIGURACJI");
        echo $CONFIG["dbpassword"] ?? "";' > "$NC_KATALOG/db-haslo")
fi
[ -s "$NC_KATALOG/db-haslo" ] || losowe_haslo > "$NC_KATALOG/db-haslo"
# Rola i baza z parametru: druga instancja nie może zmienić hasła roli chmury produkcji.
psql_nexus -v haslo="$(cat "$NC_KATALOG/db-haslo")" -v baza="$BAZA" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN', :'baza') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'baza') \gexec
ALTER ROLE :"baza" PASSWORD :'haslo';
SELECT format('CREATE DATABASE %I OWNER %I ENCODING ''UTF8'' TEMPLATE template0', :'baza', :'baza')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'baza') \gexec
SQL

echo "== Instalacja Nextcloud"
mkdir -p "$NC_DANE"
if ! occ status --output=json 2>/dev/null | grep -q '"installed":true'; then
    [ -s "$NC_KATALOG/admin-haslo-poczatkowe" ] || losowe_haslo > "$NC_KATALOG/admin-haslo-poczatkowe"
    occ maintenance:install \
        --database pgsql --database-name "$BAZA" --database-user "$BAZA" \
        --database-host "$PG_GNIAZDO:$PG_PORT" --database-pass "$(cat "$NC_KATALOG/db-haslo")" \
        --admin-user "$ADMIN" --admin-pass "$(cat "$NC_KATALOG/admin-haslo-poczatkowe")" \
        --data-dir "$NC_DANE"
fi

echo "== Konfiguracja systemowa"
occ config:system:set trusted_domains 0 --value=localhost
occ config:system:set trusted_domains 1 --value=127.0.0.1
occ config:system:set trusted_domains 2 --value="$DOMENA_CHMURY"
occ config:system:set trusted_proxies 0 --value="$PROXY"
occ config:system:set overwrite.cli.url --value="https://$DOMENA_CHMURY$SCIEZKA_CHMURY"
# Chmura pod ścieżką: adresy z prefiksem dostaje tylko ruch z Caddy hosta (overwritecondaddr niżej).
# Nexus łączy się z 127.0.0.1 bez prefiksu i dostaje odnośniki WebDAV bez niego.
if [ -n "$SCIEZKA_CHMURY" ]; then
    occ config:system:set overwritewebroot --value="$SCIEZKA_CHMURY"
else
    occ config:system:delete overwritewebroot
fi
# Nowe konta (klienci z planem obejmującym synchronizację) zaczynają od pustej chmury:
# przykładowe pliki Nextcloud zajmowałyby przestrzeń planu i myliły.
occ config:system:set skeletondirectory --value=""
occ config:system:set templatedirectory --value=""
occ config:system:set overwriteprotocol --value=https
occ config:system:set overwritecondaddr --value="^${PROXY//./\\.}\$"
occ config:system:set memcache.local --value='\OC\Memcache\APCu'
# Valkey (Redis) projektu: pamięć rozproszona i blokady plików (baza 1; baza 0 należy do Nexusa).
if [ -n "$VALKEY" ] && [ -S "$VALKEY" ]; then
    occ config:system:set redis host --value="$VALKEY"
    occ config:system:set redis port --type=integer --value=0
    occ config:system:set redis dbindex --type=integer --value=1
    occ config:system:set redis timeout --type=float --value=1.5
    occ config:system:set memcache.distributed --value='\OC\Memcache\Redis'
    occ config:system:set memcache.locking --value='\OC\Memcache\Redis'
elif [ -z "$VALKEY" ]; then
    # Instancja bez Valkey: blokady plików w bazie, pamięć podręczna tylko APCu.
    for klucz in memcache.distributed memcache.locking redis; do
        occ config:system:delete "$klucz"
    done
fi
occ config:system:set default_language --value=pl
occ config:system:set default_locale --value=pl_PL
occ config:system:set default_phone_region --value=PL
occ config:system:set default_timezone --value=Europe/Warsaw
occ config:system:set maintenance_window_start --type=integer --value=1
occ config:system:set log_type --value=file
occ config:system:set logfile --value="$NC_KATALOG/nextcloud.log"
occ config:system:set loglevel --type=integer --value=2
occ config:system:set tempdirectory --value="$TYMCZASOWE"
occ config:system:set htaccess.RewriteBase --value=/
occ config:system:set updatechecker --type=boolean --value=true
occ background:cron
occ maintenance:repair --include-expensive >/dev/null
occ db:add-missing-indices >/dev/null
occ maintenance:update:htaccess >/dev/null || true

echo "== Logowanie jednokrotne z Nexusa (user_saml, zmienna środowiskowa)"
# Caddy hosta pyta Nexusa (forward_auth /api/auth/sso) o sesję i przy ważnej sesji
# dodaje nagłówek X-Nexus-User; Nextcloud loguje wskazane, istniejące konto.
# Awaryjne logowanie hasłem Nextcloud: https://$DOMENA_CHMURY/login?direct=1
occ app:list --output=json | grep -q '"user_saml"' || occ app:install user_saml
occ app:enable user_saml >/dev/null
occ config:app:set user_saml type --value=environment-variable
occ config:app:set user_saml general-require_provisioned_account --value=1
occ config:app:set user_saml general-allow_multiple_user_back_ends --value=1
if ! occ saml:config:get --output=json 2>/dev/null | grep -q '"1"'; then
    occ saml:config:create >/dev/null
fi
occ saml:config:set --general-uid_mapping=HTTP_X_NEXUS_USER 1
occ saml:config:set --general-idp0_display_name="Danaco Nexus" 1

echo "== Hasło aplikacji dla Nexusa (WebDAV)"
TOKEN="${NEXUS_CHMURA_TOKEN_FILE:-$(nexus_sekrety_etapu produkcja)/cloud-token}"
if [ ! -s "$TOKEN" ]; then
    # Bez hasła logowania (tryb nieinteraktywny) – hasło aplikacji wyłącznie dla WebDAV Nexusa.
    wynik="$(occ user:auth-tokens:add --name="Danaco Nexus" "$ADMIN" 2>&1 || true)"
    haslo_aplikacji="$(printf '%s\n' "$wynik" | grep -E '^[A-Za-z0-9-]{20,}$' | tail -1 || true)"
    if [ -n "$haslo_aplikacji" ]; then
        if printf '%s\n' "$haslo_aplikacji" | nexus_zapisz_sekret "$TOKEN" "$(id -un)"; then
            echo "Zapisano $TOKEN"
        else
            echo "Nie zapisano $TOKEN — hasło aplikacji utworzone w chmurze; zapisz je ręcznie albo usuń (occ user:auth-tokens:delete)." >&2
        fi
    else
        echo "Nie udało się utworzyć hasła aplikacji: $(printf '%s' "$wynik" | tail -1)" >&2
    fi
fi

occ status
