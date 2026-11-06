#!/usr/bin/env bash
# Instalacja i aktualizacja Danaco Nexus na serwerze ns341156 (bez Dockera).
#
# Układ serwera:
#   /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus   repozytorium (stąd uruchamia się instalację)
#   /danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus/      niezmienne wersje z kontroli (kod, interfejs,
#                                        .venv) i punkty cofnięcia rollback/
#   /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/
#                                        app → wersja produkcji, config/ (pliki usług pomocniczych bez sekretów),
#                                        data/ (klaster PostgreSQL, Qdrant, Valkey, Nextcloud, profil Claude,
#                                        uzytkownicy/)
#   /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus/  app → wersja przedsionka,
#                                        config/, data/
#   /etc/danaco/secrets/danaco-nexus-1.0/nexus/<production|staging>/  pliki *.env etapów i pojedyncze sekrety
#                                        (cloud-token, cloud-sso-secret, google-api-key, home-app-key,
#                                        system-mail.json, qdrant-api-key, qdrant.env, vapid, semantic-scholar-key)
#   /danaco-nexus/danaco-services/<usługa>              PostgreSQL, Valkey, Qdrant, FrankenPHP, LanguageTool —
#                                        usługi samego Nexusa poza katalogiem programów agenta
# Programy agenta (/danaco-nexus/danaco-programs: Tika, Tesseract, LibreOffice, FFmpeg, Real-ESRGAN, Node,
# Claude CLI…) są tylko używane.
#
# Użycie (jako administrator z sudo, z repozytorium):  deploy/instalacja.sh
# Skrypt jest idempotentny: ponowne uruchomienie aktualizuje zależności i konfigurację.
#   - konto usług danaco-nexus; plików środowiska i kluczy w katalogu sekretów etapu skrypt nie zakłada
#     (poza qdrant-api-key, qdrant.env, cloud-sso-secret i vapid)
#     (robi to administrator według .env.example i deploy/wydania/*.env.example);
#   - jednostki systemd renderowane z szablonów i wartości serwera (platforma/kontrole/wartosci-<serwer>.env)
#     i kopiowane do /etc/systemd/system, a nie dowiązywane do repozytorium — przełączenie
#     gałęzi nie zmienia jednostek produkcji;
#   - diagnostyka rozstrzyga o wyniku; czerwone wolno tylko kontrolom z NEXUS_CZERWONE_Z_ZALOZENIA.
# Parametry (zmienne środowiska) zastępują wartości poniżej:
#   NEXUS_KONTO                  konto usług
#   NEXUS_DANE                   katalog danych usług
#   NEXUS_WYDANIE_PRODUKCJI      dowiązanie do wydania, z którego działa produkcja
#   NEXUS_PROGRAMY               programy serwera
#   NEXUS_SERWER                 <serwer> pliku platforma/kontrole/wartosci-<serwer>.env dla jednostek
#                                systemd [ns341156]; konto, dane i wydanie produkcji muszą się
#                                z nim zgadzać
#   NEXUS_PAMIEC                 pamięć podręczna pip/uv/npm i pobieranych archiwów
#   NEXUS_CZERWONE_Z_ZALOZENIA   nazwy kontroli doctor po przecinku
#   NEXUS_WERSJE_DIR             magazyn wersji [<katalog projektu>/releases/nexus]
#   NEXUS_PATH_USLUGI            PATH usług dla kontroli pierwszego wydania
#   NEXUS_REPOZYTORIUM_GLOWNE    repozytorium główne Nexus 1.0 (wydania/, platforma/)
#                                [<katalog projektu>/repositories/danaco-nexus-1.0]
#   NEXUS_CHMURA_TOKEN_FILE      hasło aplikacji chmury dla Nexusa
#                                (bez tych dwóch: wartości z plików środowiska usług produkcji)
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Repozytorium główne Nexus 1.0 obok katalogu aplikacji: wspólne skrypty wydań i platforma serwera
# (szablony jednostek systemd, pliki wartości serwera, renderery, serwer Caddy).
# shellcheck source=deploy/uklad.sh
. "$PROJEKT/deploy/uklad.sh"
REPOZYTORIUM_GLOWNE="${NEXUS_REPOZYTORIUM_GLOWNE:-$(dirname "$(nexus_katalog_platformy)")}"
WYDANIA="$REPOZYTORIUM_GLOWNE/wydania"
PLATFORMA="$REPOZYTORIUM_GLOWNE/platforma"
USLUGA_UZYTKOWNIK="${NEXUS_KONTO:-danaco-nexus}"
DANE="${NEXUS_DANE:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data}"
WYDANIE_PRODUKCJI="${NEXUS_WYDANIE_PRODUKCJI:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current}"
SERWER="${NEXUS_SERWER:-ns341156}"
WARTOSCI_JEDNOSTEK="$PLATFORMA/kontrole/wartosci-$SERWER.env"
# Jednostki biorą konto i ścieżki z pliku wartości serwera, a nie z NEXUS_* — rozjazd
# sprawdzamy od razu, zanim instalacja cokolwiek pobierze albo założy.
zgodne_z_plikiem() { # plik NAZWA=wartość…
    local plik="$1" para w_pliku
    shift
    for para in "$@"; do
        w_pliku="$(sed -n "s/^${para%%=*}=//p" "$plik")"
        if [ "$w_pliku" != "${para#*=}" ]; then
            echo "${plik##*/}: ${para%%=*}=$w_pliku, a instalacja ma ${para#*=}" >&2
            exit 2
        fi
    done
}
if [ ! -f "$WARTOSCI_JEDNOSTEK" ]; then
    echo "NEXUS_SERWER=$SERWER: brak pliku wartości $WARTOSCI_JEDNOSTEK" >&2
    exit 2
fi
zgodne_z_plikiem "$WARTOSCI_JEDNOSTEK" "NEXUS_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" "PRODUCTION_DANE=$DANE" \
    "PRODUCTION_KOD=$WYDANIE_PRODUKCJI"
# Pliki usług pomocniczych (pg_hba.conf, valkey.conf, Qdrant, chmura) renderuje platforma/kontrole/renderuj.py
# z tego samego pliku wartości serwera.
WARTOSCI_USLUG="$WARTOSCI_JEDNOSTEK"
wartosc_serwera() { sed -n "s/^$1=//p" "$WARTOSCI_JEDNOSTEK"; }
GRUPA_USLUG="$(wartosc_serwera NEXUS_GRUPA)"
KONFIGURACJA_USLUG="$(wartosc_serwera KONFIGURACJA_USLUG)"
UZYTKOWNICY="$(wartosc_serwera PRODUCTION_UZYTKOWNICY)"
ENV_WSPOLNE="$(wartosc_serwera PRODUCTION_ENV_WSPOLNE)"
ENV_ETAPU="$(wartosc_serwera PRODUCTION_ENV_ETAPU)"
# Katalog sekretów etapu produkcji: pojedyncze sekrety (klucze, tokeny, vapid, system-mail.json)
# leżą obok plików *.env, a nie w config/.
SEKRETY_PRODUKCJI="$(dirname -- "$ENV_ETAPU")"
for sciezka in "$KONFIGURACJA_USLUG" "$ENV_WSPOLNE" "$ENV_ETAPU"; do
    case "$sciezka" in
        /*) ;;
        *) echo "${WARTOSCI_JEDNOSTEK##*/}: oczekiwano ścieżki bezwzględnej, a jest: $sciezka" >&2; exit 2 ;;
    esac
done
# Układ wydań (repositories/danaco-nexus-1.0/wydania, konfiguracja nexus.conf): produkcja stoi na
# environments/production/nexus/current, wersje leżą w releases/nexus.
WERSJE="${NEXUS_WERSJE_DIR:-${WYDANIE_PRODUKCJI%/environments/production/nexus/current}/releases/nexus}"
WERSJE="${WERSJE%/}"
case "$WYDANIE_PRODUKCJI" in
    */environments/production/nexus/current) ;;
    *)
        echo "Wydanie produkcji $WYDANIE_PRODUKCJI to nie <projekt>/environments/production/nexus/current." >&2
        exit 2
        ;;
esac
PROGRAMY="${NEXUS_PROGRAMY:-/danaco-nexus/danaco-programs}"
PAMIEC="${NEXUS_PAMIEC:-$PROJEKT/.cache}"
# Katalogi programów jak w backend/nexus/sciezki_programow.py: programy agenta w $PROGRAMY,
# usługi samego Nexusa w /danaco-nexus/danaco-services.
USLUGI=/danaco-nexus/danaco-services
PYTHON="$PROGRAMY/code/python/interpretery/cpython-3.12.14-linux-x86_64-gnu/bin/python3.12"
UV="$PROGRAMY/bin/uv"
NODE_BIN="$PROGRAMY/code/node/bin"
POSTGRESQL="$USLUGI/postgresql"
PG_BIN="$POSTGRESQL/usr/lib/postgresql/18/bin"
PG_LIB="$POSTGRESQL/usr/lib/x86_64-linux-gnu"
QDRANT="$USLUGI/qdrant"
VALKEY="$USLUGI/valkey"
FRANKENPHP="$USLUGI/frankenphp"
QDRANT_WERSJA=v1.19.1
VALKEY_WERSJA=9.1.2
FRANKENPHP_WERSJA=v1.12.7
NEXTCLOUD_WERSJA=34.0.4
# Suma SHA-256 pliku wydania Qdranta z GitHuba (assets[].digest w api.github.com/repos/qdrant/qdrant/
# releases/tags/<wersja>), odczytana 04.10.2026. Nowa wersja = nowa suma; inna suma przerywa instalację.
# FrankenPHP bez sumy (decyzja właściciela 04.10.2026): wydawca podmienia plik pod tym samym znacznikiem.
QDRANT_SHA256=eef986e769d4d3e806dd2d546e1b4ecdd416211e54d34b4ed764fac7c58e1085
PG_PORT=5433
# Kontrole, którym wolno być czerwone z założenia (domyślnie żadna; kontrola „kopia zapasowa” tylko informuje).
CZERWONE_Z_ZALOZENIA="${NEXUS_CZERWONE_Z_ZALOZENIA:-}"
# Skrypty pomocnicze dostają parametry wprost, każdy pod nazwami, które sam czyta: wartości
# z pliku wartości serwera i NEXUS_* nie są w ich środowisku, a sudo i tak je czyści. Ich własne
# wartości domyślne to układ ns341156 — parametry pilnują zgodności z tą instalacją.
PARAMETRY_CLI=(NEXUS_USLUGA_UZYTKOWNIK="$USLUGA_UZYTKOWNIK" NEXUS_PRODUKCJA_WERSJA="$WYDANIE_PRODUKCJI"
    NEXUS_PRODUKCJA_KONFIGURACJA="$ENV_WSPOLNE:$ENV_ETAPU" NEXUS_PRODUKCJA_DOM="$DANE")
# Pliki kont Nextcloud tam, gdzie zapis daje im jednostka chmury; bez PRODUCTION_UZYTKOWNICY — w danych.
DANE_CHMURY="$DANE/nextcloud/dane"
[ -z "$UZYTKOWNICY" ] || DANE_CHMURY="$UZYTKOWNICY/chmura"
PARAMETRY_CHMURY=(NEXUS_CHMURA_KONTO="$USLUGA_UZYTKOWNIK" NEXUS_CHMURA_KATALOG="$DANE/nextcloud"
    NEXUS_CHMURA_DANE="$DANE_CHMURY" NEXUS_CHMURA_GNIAZDA="$DANE/run" NEXUS_CHMURA_TMP="$DANE/tmp"
    NEXUS_CHMURA_PHP_INI="$KONFIGURACJA_USLUG/chmura/php")

cd "$PROJEKT"
export UV_CACHE_DIR="$PAMIEC/uv" PIP_CACHE_DIR="$PAMIEC/pip" npm_config_cache="$PAMIEC/npm"
krok() { printf '\n== %s\n' "$*"; }

# Administrator nie zagląda do katalogu danych — sprawdza konto usług. Bez tego „nie ma pliku”
# znaczyłoby też „nie wolno czytać”.
jest_w_danych() { sudo -u "$USLUGA_UZYTKOWNIK" test -f "$1"; }

# Jednostki to kopie wyrenderowanych szablonów, więc zmienia je dopiero ponowna instalacja,
# a nie gałąź w strefie roboczej. Renderer (--wartosci plik serwera, --do katalog)
# pisze do katalogu roboczego gotowe *.service, *.socket, *.target i *.timer, a do $JEDNOSTKI_SYSTEMD
# trafiają przez sudo install; na końcu --sprawdz porównuje je z szablonami co do bajtu.
JEDNOSTKI_SYSTEMD=/etc/systemd/system
zainstaluj_jednostki() {
    local renderer="$PLATFORMA/jednostki/renderuj.py" katalog plik nazwa cel wynik
    local -a jednostki
    if [ ! -f "$renderer" ]; then
        echo "Brak $renderer — instalacja nie ma z czego zbudować jednostek systemd." >&2
        return 1
    fi
    mkdir -p "$PROJEKT/.tmp"
    katalog="$(mktemp -d "$PROJEKT/.tmp/jednostki.XXXXXX")"
    .venv/bin/python "$renderer" --wartosci "$WARTOSCI_JEDNOSTEK" --do "$katalog" >/dev/null
    shopt -s nullglob
    jednostki=("$katalog"/*.service "$katalog"/*.socket "$katalog"/*.target "$katalog"/*.timer)
    shopt -u nullglob
    if [ "${#jednostki[@]}" -eq 0 ]; then
        echo "Renderer nie zapisał żadnej jednostki do $katalog." >&2
        return 1
    fi
    for plik in "${jednostki[@]}"; do
        nazwa="$(basename "$plik")"
        cel="$JEDNOSTKI_SYSTEMD/$nazwa"
        # Dowiązanie (ślad po systemctl link) zastępuje kopia, nawet przy tej samej treści.
        if [ -L "$cel" ] || ! cmp -s "$plik" "$cel"; then
            sudo install -m 0644 "$plik" "$cel"
            echo "zainstalowano $cel"
        fi
    done
    rm -rf "$katalog"
    if ! wynik="$(.venv/bin/python "$renderer" --wartosci "$WARTOSCI_JEDNOSTEK" --do "$JEDNOSTKI_SYSTEMD" --sprawdz)"; then
        printf '%s\n' "$wynik" >&2
        echo "Jednostki w $JEDNOSTKI_SYSTEMD różnią się od szablonów z ${WARTOSCI_JEDNOSTEK##*/}." >&2
        return 1
    fi
}

# Pliki usług pomocniczych z szablonów (platforma/kontrole/renderuj.py, wartości
# $WARTOSCI_USLUG) w $KONFIGURACJA_USLUG, skąd czytają je jednostki. Katalog należy do konta
# usług i tylko ono w nim pisze, więc renderer działa jako to konto (zapis atomowy, prawa 640);
# plik zgodny z szablonem zostaje nietknięty. Nazwy jednostek, których plik się zmienił,
# trafiają do ZMIENIONE_USLUGI — działająca usługa sama go nie przeczyta.
ZMIENIONE_USLUGI=()
zainstaluj_konfiguracje_uslug() {
    local renderer="$PLATFORMA/kontrole/renderuj.py" szablon wzgledny cel kod i jednostka
    local -a pary=(postgres/pg_hba.conf.szablon postgres/pg_hba.conf
        postgres/pg_ident.conf.szablon postgres/pg_ident.conf
        valkey/valkey.conf.szablon valkey/valkey.conf
        qdrant/config.yaml.szablon qdrant/config.yaml
        chmura/Caddyfile.szablon chmura/Caddyfile)
    for szablon in "$PROJEKT"/deploy/chmura/php.szablon/*.szablon; do
        [ -f "$szablon" ] || continue
        szablon="${szablon##*/}"
        pary+=("chmura/php.szablon/$szablon" "chmura/php/${szablon%.szablon}")
    done
    if ! sudo -u "$USLUGA_UZYTKOWNIK" test -d "$KONFIGURACJA_USLUG"; then
        sudo install -d -o "$USLUGA_UZYTKOWNIK" -g "$GRUPA_USLUG" -m 0700 "$KONFIGURACJA_USLUG"
    fi
    for ((i = 0; i < ${#pary[@]}; i += 2)); do
        szablon="$PROJEKT/deploy/${pary[i]}"
        wzgledny="${pary[i + 1]}"
        cel="$KONFIGURACJA_USLUG/$wzgledny"
        sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p -m 0750 "${cel%/*}"
        kod=0
        sudo -u "$USLUGA_UZYTKOWNIK" "$PYTHON" "$renderer" -w "$WARTOSCI_USLUG" -w /dev/stdin "$szablon" -o "$cel" \
            --sprawdz >/dev/null <<<"CHMURA_SEKRETY=$SEKRETY_PRODUKCJI" || kod=$?
        case "$kod" in
            0) continue ;;
            1) ;;
            *) echo "Renderer odrzucił $szablon (kod $kod)." >&2; return 1 ;;
        esac
        sudo -u "$USLUGA_UZYTKOWNIK" "$PYTHON" "$renderer" -w "$WARTOSCI_USLUG" -w /dev/stdin "$szablon" -o "$cel" \
            --tryb 640 <<<"CHMURA_SEKRETY=$SEKRETY_PRODUKCJI"
        echo "zapisano $cel"
        # Kilka plików jednej usługi (pg_hba.conf i pg_ident.conf) — usługa na liście raz.
        jednostka="danaco-nexus-${wzgledny%%/*}.service"
        [[ " ${ZMIENIONE_USLUGI[*]} " == *" $jednostka "* ]] || ZMIENIONE_USLUGI+=("$jednostka")
    done
}

# Sekrety, które Caddy czyta wprost: plik leży w /etc/danaco/secrets/danaco-nexus-1.0/caddy (katalogi root 0711, pliki caddy:caddy 0600), bez dowiązań
# w /etc/danaco (platforma/caddy/README.md, „Sekrety”). Zwykły plik z dawnego układu (/etc/danaco/<nazwa>)
# trafia do katalogu Caddy; brak pliku nie jest tu błędem — zakłada go właściciel sekretu.
ustaw_sekret_caddy() {
    local nazwa=$1 plik=/etc/danaco/secrets/danaco-nexus-1.0/caddy/$1 dawny=/etc/danaco/$1
    sudo install -d -o root -g root -m 0711 /etc/danaco/secrets/danaco-nexus-1.0 /etc/danaco/secrets/danaco-nexus-1.0/caddy
    if sudo test -f "$dawny" && ! sudo test -L "$dawny"; then
        if sudo test -e "$plik"; then
            echo "$dawny i $plik istnieją obok siebie — zostaw jeden (plik Caddy: $plik)." >&2
            return 1
        fi
        sudo mv "$dawny" "$plik"
        echo "przeniesiono $dawny do $plik"
    fi
    sudo test -f "$plik" || return 0
    sudo chown caddy:caddy "$plik"
    sudo chmod 0600 "$plik"
}

# Logowanie jednokrotne do chmury (W2b pkt 4): Caddyfile chmury importuje
# config/chmura/sso-sekret.caddy z sekretem w katalogu sekretów etapu (cloud-sso-secret), a Caddy hosta
# dokłada ten sam sekret z /etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret. Sekret powstaje raz; nigdy nie jest
# wypisywany. Hasz przedsionka (staging-password) wstawia Caddy dyrektywą import w bloku test.
zainstaluj_sso_chmury() {
    local sekret_hosta=/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret sekret_uslug="$SEKRETY_PRODUKCJI/cloud-sso-secret"
    sudo -u "$USLUGA_UZYTKOWNIK" install -m 0640 "$PROJEKT/deploy/chmura/sso-sekret.caddy" \
        "$KONFIGURACJA_USLUG/chmura/sso-sekret.caddy"
    ustaw_sekret_caddy cloud-sso-secret
    ustaw_sekret_caddy staging-password
    if ! sudo test -s "$sekret_hosta"; then
        openssl rand -hex 32 | tr -d '\n' | sudo install -o caddy -g caddy -m 0600 /dev/stdin "$sekret_hosta"
        echo "zapisano $sekret_hosta"
        ustaw_sekret_caddy cloud-sso-secret
    fi
    if ! sudo -u "$USLUGA_UZYTKOWNIK" test -s "$sekret_uslug" \
        || ! sudo cmp -s "$sekret_hosta" "$sekret_uslug"; then
        sudo cat "$sekret_hosta" | sudo install -m 0600 -o "$USLUGA_UZYTKOWNIK" -g "$GRUPA_USLUG" /dev/stdin "$sekret_uslug"
        echo "zapisano $sekret_uslug"
        ZMIENIONE_USLUGI+=("danaco-nexus-cloud.service")
    fi
}

# Zmienna z plików środowiska usług produkcji (później wczytany wygrywa, jak
# w systemd) — z tego samego źródła, z którego biorą ją usługi. Pliki czyta tylko konto usług.
zmienna_uslug() {
    { sudo -u "$USLUGA_UZYTKOWNIK" cat "$ENV_WSPOLNE" "$ENV_ETAPU" 2>/dev/null || true; } \
        | sed -n "s/^$1=//p" | tail -1 | tr -d "\"'"
}

# Diagnostyka rozstrzyga o wyniku instalacji. Kod doctor mówi tylko, że coś jest
# czerwone; które — widać w wierszach „BŁĄD  <kontrola>  <opis>” (nexus/cli.py). Kopia wyniku
# idzie do pliku roboczego: tee na /dev/fd/N otwiera od nowa i ucina dziennik instalacji.
diagnostyka_scisla() {
    local wynik wiersz nazwa kod=0
    local -a dopuszczone=() nieoczekiwane=()
    mkdir -p "$PROJEKT/.tmp"
    wynik="$(mktemp "$PROJEKT/.tmp/doctor.XXXXXX")"
    env "${PARAMETRY_CLI[@]}" deploy/nexus-cli.sh doctor | tee "$wynik" || kod=$?
    while IFS= read -r wiersz; do
        case "$wiersz" in
            "BŁĄD  "*) nazwa="${wiersz#BŁĄD  }" ;;
            *) continue ;;
        esac
        nazwa="${nazwa%%  *}"
        case ",$CZERWONE_Z_ZALOZENIA," in
            *",$nazwa,"*) dopuszczone+=("$nazwa") ;;
            *) nieoczekiwane+=("$nazwa") ;;
        esac
    done <"$wynik"
    rm -f "$wynik"
    if [ "$kod" -eq 0 ]; then
        return 0
    fi
    if [ "${#dopuszczone[@]}" -gt 0 ]; then
        printf 'czerwona z założenia: %s\n' "${dopuszczone[@]}"
    fi
    if [ "${#nieoczekiwane[@]}" -gt 0 ]; then
        printf 'czerwona spoza listy: %s\n' "${nieoczekiwane[@]}" >&2
        echo "Instalacja niegotowa: popraw powyższe i uruchom ją ponownie." >&2
        return 1
    fi
    if [ "${#dopuszczone[@]}" -eq 0 ]; then
        echo "Diagnostyka nie doszła do końca (kod $kod)." >&2
        return 1
    fi
}

krok "Katalogi danych"
umask 002
# Katalog danych należy do konta usług i tylko ono w nim pisze.
mkdir -p "$PAMIEC"
sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p "$DANE/run" "$DANE/qdrant" "$DANE/valkey" "$DANE/tmp"
sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p -m 700 "$DANE/claude-profil"

krok "Środowisko Pythona (.venv)"
[ -x .venv/bin/python ] || "$UV" venv --python "$PYTHON" .venv
"$UV" pip install --python .venv/bin/python -e "backend[test]"

krok "Interfejs WWW (frontend/dist)"
(cd frontend && PATH="$NODE_BIN:$PATH" npm ci --no-audit --no-fund && PATH="$NODE_BIN:$PATH" npm run build)

krok "Qdrant $QDRANT_WERSJA ($QDRANT)"
if [ ! -x "$QDRANT/qdrant" ] || [ "$(cat "$QDRANT/WERSJA" 2>/dev/null)" != "$QDRANT_WERSJA" ]; then
    mkdir -p "$QDRANT"
    archiwum="$PAMIEC/qdrant-$QDRANT_WERSJA.tar.gz"
    curl -fsSL --retry 3 -o "$archiwum" \
        "https://github.com/qdrant/qdrant/releases/download/$QDRANT_WERSJA/qdrant-x86_64-unknown-linux-gnu.tar.gz"
    echo "$QDRANT_SHA256  $archiwum" | sha256sum -c --quiet - || { echo "Błędna suma kontrolna Qdranta" >&2; exit 1; }
    tar -xzf "$archiwum" -C "$QDRANT" qdrant
    echo "$QDRANT_WERSJA" > "$QDRANT/WERSJA"
fi
"$QDRANT/qdrant" --version

krok "Valkey $VALKEY_WERSJA ($VALKEY) – Redis projektu"
if [ ! -x "$VALKEY/bin/valkey-server" ] || [ "$(cat "$VALKEY/WERSJA" 2>/dev/null)" != "$VALKEY_WERSJA" ]; then
    archiwum="$PAMIEC/valkey-$VALKEY_WERSJA-noble-x86_64.tar.gz"
    adres="https://download.valkey.io/releases/valkey-$VALKEY_WERSJA-noble-x86_64.tar.gz"
    curl -fsSL --retry 3 -o "$archiwum" "$adres"
    oczekiwana="$(curl -fsSL "$adres.sha256" | cut -d' ' -f1)"
    [ "$(sha256sum "$archiwum" | cut -d' ' -f1)" = "$oczekiwana" ] || { echo "Błędna suma kontrolna Valkey" >&2; exit 1; }
    mkdir -p "$VALKEY"
    tar -xzf "$archiwum" -C "$VALKEY" --strip-components=1
    echo "$VALKEY_WERSJA" > "$VALKEY/WERSJA"
fi
"$VALKEY/bin/valkey-server" --version

krok "FrankenPHP $FRANKENPHP_WERSJA ($FRANKENPHP) – serwer PHP chmury"
if [ ! -x "$FRANKENPHP/frankenphp" ] || [ "$(cat "$FRANKENPHP/WERSJA" 2>/dev/null)" != "$FRANKENPHP_WERSJA" ]; then
    mkdir -p "$FRANKENPHP"
    curl -fsSL --retry 3 -o "$FRANKENPHP/frankenphp.nowy" \
        "https://github.com/php/frankenphp/releases/download/$FRANKENPHP_WERSJA/frankenphp-linux-x86_64"
    chmod 755 "$FRANKENPHP/frankenphp.nowy"
    mv -f "$FRANKENPHP/frankenphp.nowy" "$FRANKENPHP/frankenphp"
    echo "$FRANKENPHP_WERSJA" > "$FRANKENPHP/WERSJA"
fi

krok "Nextcloud $NEXTCLOUD_WERSJA (dane/nextcloud/nextcloud) – chmura osobista"
# Istniejącej instancji archiwum nie nadpisuje: rozpakowanie tylko bez version.php, a instalację
# w bazie (occ maintenance:install) chmura/konfiguracja.sh robi tylko, gdy occ status mówi „nie”
# (instancji z config.php wskazującym inne katalogi nie rusza — kod 3 niżej).
if ! jest_w_danych "$DANE/nextcloud/nextcloud/version.php"; then
    archiwum="$PAMIEC/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2"
    if [ ! -f "$archiwum" ]; then
        curl -fsSL --retry 3 -o "$archiwum" "https://download.nextcloud.com/server/releases/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2"
    fi
    oczekiwana="$(curl -fsSL "https://download.nextcloud.com/server/releases/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2.sha256" | head -1 | cut -d' ' -f1)"
    [ "$(sha256sum "$archiwum" | cut -d' ' -f1)" = "$oczekiwana" ] || { echo "Błędna suma kontrolna Nextcloud" >&2; exit 1; }
    sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p "$DANE/nextcloud"
    sudo -u "$USLUGA_UZYTKOWNIK" tar -xjf "$archiwum" -C "$DANE/nextcloud"
fi
# Aktualizacje Nextcloud wykonuje jego własny mechanizm (occ upgrade / aktualizator).

krok "Klaster PostgreSQL (dane/postgres, port $PG_PORT)"
if ! sudo -u "$USLUGA_UZYTKOWNIK" test -f "$DANE/postgres/PG_VERSION"; then
    sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/initdb" \
        -D "$DANE/postgres" --encoding=UTF8 --locale=C.UTF-8 \
        --auth-local=peer --auth-host=reject --username="$USLUGA_UZYTKOWNIK"
fi

krok "Konfiguracja usług pomocniczych ($KONFIGURACJA_USLUG)"
zainstaluj_konfiguracje_uslug
zainstaluj_sso_chmury

krok "Klucz API Qdranta"
# Plik wartości z QDRANT_KLUCZ_API daje jednostkę Qdranta z EnvironmentFile=qdrant.env bez „-”: bez klucza
# usługa nie wstanie. Skrypt zakłada klucz tylko wtedy, gdy go nie ma, i wpisuje NEXUS_QDRANT_API_KEY_FILE
# do plików środowiska etapów; działające usługi biorą klucz po restarcie w jednym oknie (opis w skrypcie).
if [ -n "$(wartosc_serwera QDRANT_KLUCZ_API)" ]; then
    # Jako root: katalog sekretów etapu bywa własnością roota, pliki dostają właściciela konta usług.
    sudo env NEXUS_USLUGA_UZYTKOWNIK="$USLUGA_UZYTKOWNIK" \
        NEXUS_SEKRETY_PRODUKCJI="$SEKRETY_PRODUKCJI" "$PROJEKT/deploy/zapisz-klucz-qdrant.sh"
fi

krok "Klucz VAPID powiadomień push"
# Aplikacja tworzy vapid przy pierwszym starcie API, ale tylko tam, gdzie konto usług może pisać; katalog
# sekretów etapu bywa własnością roota, więc brakujący klucz zakłada instalacja (EC P-256, PKCS#8, 0600).
# Istniejącego klucza nie rusza (wymiana unieważnia subskrypcje push).
if ! sudo test -s "$SEKRETY_PRODUKCJI/vapid"; then
    openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 \
        | sudo install -m 0600 -o "$USLUGA_UZYTKOWNIK" -g "$GRUPA_USLUG" /dev/stdin "$SEKRETY_PRODUKCJI/vapid"
    echo "zapisano $SEKRETY_PRODUKCJI/vapid"
fi

krok "Usługi systemd"
zainstaluj_jednostki
sudo systemctl daemon-reload
if [ "${#ZMIENIONE_USLUGI[@]}" -gt 0 ]; then
    # Działającą usługę ze zmienionym plikiem przeładowuje, zatrzymanej nie rusza.
    sudo systemctl try-reload-or-restart "${ZMIENIONE_USLUGI[@]}"
fi
sudo systemctl enable --now danaco-nexus-postgres.service danaco-nexus-valkey.service \
    danaco-nexus-qdrant.service danaco-nexus-languagetool.service

krok "Ustawienia jądra (/etc/sysctl.d)"
# kernel.yama.ptrace_scope = 1: procesy konta usług nie czytają nawzajem swojej pamięci.
# Nazwa 90-… stawia plik po ustawieniach pakietów; kontrola doctor „ptrace” sprawdza wartość bieżącą.
if ! cmp -s "$PLATFORMA/kontrole/sysctl-danaco-nexus.conf" /etc/sysctl.d/90-danaco-nexus.conf; then
    sudo install -m 644 -o root -g root "$PLATFORMA/kontrole/sysctl-danaco-nexus.conf" /etc/sysctl.d/90-danaco-nexus.conf
    sudo sysctl --load=/etc/sysctl.d/90-danaco-nexus.conf
fi

krok "Baza danych nexus"
for _ in $(seq 1 30); do
    sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/pg_isready" -q -h "$DANE/run" -p "$PG_PORT" && break
    sleep 1
done
if ! sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/psql" -h "$DANE/run" -p "$PG_PORT" \
        -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'nexus'" | grep -q 1; then
    sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/createdb" -h "$DANE/run" -p "$PG_PORT" nexus
fi

krok "Chmura osobista (Nextcloud)"
KOD_CHMURY=0
# Hasło aplikacji chmury tam, gdzie szuka go Nexus — inaczej powstałoby drugie, nieczytane.
TOKEN_CHMURY="${NEXUS_CHMURA_TOKEN_FILE:-$(zmienna_uslug NEXUS_CHMURA_TOKEN_FILE)}"
case "$TOKEN_CHMURY" in
    /*) ;;
    *)
        echo "Brak NEXUS_CHMURA_TOKEN_FILE (ścieżki bezwzględnej) w $ENV_WSPOLNE ani $ENV_ETAPU —" \
            "dopisz ją tam albo podaj instalacji." >&2
        exit 1
        ;;
esac
# Katalog sekretów etapu bywa własnością roota: pusty plik konta usług pozwala konfiguracja.sh zapisać
# hasło aplikacji w miejscu (pusty plik liczy się jak brak hasła).
if ! sudo test -e "$TOKEN_CHMURY"; then
    sudo install -m 0600 -o "$USLUGA_UZYTKOWNIK" -g "$GRUPA_USLUG" /dev/null "$TOKEN_CHMURY"
fi
sudo -u "$USLUGA_UZYTKOWNIK" env "${PARAMETRY_CHMURY[@]}" NEXUS_CHMURA_TOKEN_FILE="$TOKEN_CHMURY" \
    "$PROJEKT/deploy/chmura/konfiguracja.sh" || KOD_CHMURY=$?
case "$KOD_CHMURY" in
    0)
        sudo systemctl enable danaco-nexus-cloud.service danaco-nexus-cloud-cron.timer
        sudo systemctl restart danaco-nexus-cloud.service
        sudo systemctl start danaco-nexus-cloud-cron.timer
        ;;
    3)
        # config.php wskazuje inne katalogi danych albo bazy niż ta instalacja (np. instancja
        # skopiowana z innej maszyny) — konfiguracja.sh niczego nie zmieniła.
        echo "Chmura nie wystartowała: popraw datadirectory i dbhost w config.php Nextcloud" \
            "i uruchom instalację ponownie."
        CZERWONE_Z_ZALOZENIA="$CZERWONE_Z_ZALOZENIA,chmura"
        ;;
    *) exit "$KOD_CHMURY" ;;
esac

krok "Pierwsze wydanie"
# Usługi produkcji biorą kod i interfejs z environments/production/nexus/current, więc bez wydania nie mają
# z czego wstać. Na świeżej maszynie robi je kontrola — ta sama, którą przechodzi każda
# późniejsza zmiana; istniejącej instalacji ten krok nie rusza.
if [ ! -e "$WYDANIE_PRODUKCJI" ]; then
    # Wspólne skrypty wydań (WYDANIA, konfiguracja nexus.conf z tym samym katalogiem aplikacji); kontrola
    # sprawdza programy narzędzi PATH-em usług, a ten leży w plikach środowiska produkcji, nie w repozytorium.
    PATH_USLUGI="${NEXUS_PATH_USLUGI:-$(zmienna_uslug PATH)}"
    if [ -z "$PATH_USLUGI" ]; then
        echo "Brak PATH w $ENV_WSPOLNE ani $ENV_ETAPU — dopisz go tam albo podaj NEXUS_PATH_USLUGI." >&2
        exit 1
    fi
    ZNACZNIK="$(NEXUS_PATH_USLUGI="$PATH_USLUGI" "$WYDANIA/zbuduj.sh" nexus | tail -1)"
    if [ -z "$ZNACZNIK" ] || [ ! -d "$WERSJE/$ZNACZNIK" ]; then
        echo "Kontrola nie zbudowała wersji w $WERSJE (znacznik: ${ZNACZNIK:-pusty})." >&2
        exit 1
    fi
    # Katalog etapu produkcji należy do root (w środku config/ usług), więc dowiązania wydania
    # przestawia root — jako admin wypchnij.sh kończył się „Permission denied” (28.09).
    sudo "$WYDANIA/wypchnij.sh" nexus produkcja "$ZNACZNIK"
fi

krok "Migracja schematu bazy"
# Procesy usług schematu nie zakładają: baza ma być na rewizji kodu wydania, zanim usługi wystartują.
# Kolejne wydania migrują same (hak przed_przelaczeniem_aplikacji); tu pusta baza albo baza z kopii.
env "${PARAMETRY_CLI[@]}" deploy/nexus-cli.sh schemat --migruj

krok "Aplikacja"
sudo systemctl enable danaco-nexus.target danaco-nexus-api.service danaco-nexus-worker.service
sudo systemctl restart danaco-nexus-api.service danaco-nexus-worker.service

krok "Diagnostyka"
diagnostyka_scisla

# Polecenia gotowe do skopiowania, z parametrami tej instalacji (mogą różnić się od wartości
# domyślnych skryptów, gdy podano NEXUS_KONTO albo NEXUS_DANE).
ZAPIS_TOKENU="sudo -u $USLUGA_UZYTKOWNIK env NEXUS_USLUGA_UZYTKOWNIK=$USLUGA_UZYTKOWNIK"
ZAPIS_TOKENU+=" NEXUS_CLAUDE_PROFILE_DIR=$DANE/claude-profil deploy/zapisz-token.sh"
KLUCZ_HOME="${PARAMETRY_CLI[*]} deploy/nexus-cli.sh home-klucz zapisz"
printf '
Instalacja zakończona. Pozostałe kroki wykonuje administrator:
  1. token Claude Code CLI:   claude setup-token  →  %s
  2. konto Nexus Home:        NEXUS_HOME_URL i NEXUS_ADMIN_SUB w nexus.env, klucz aplikacji: %s
  3. domena (Caddy):          patrz README, sekcja „Publikacja pod domeną”
' "$ZAPIS_TOKENU" "$KLUCZ_HOME"
