#!/usr/bin/env bash
# Instalacja i aktualizacja Danaco Nexus na serwerze (bez Dockera).
#
# Wszystko, co należy wyłącznie do projektu, trafia do katalogu projektu:
#   .venv/               środowisko Pythona (backend)
#   (programy Qdrant, Valkey i FrankenPHP trafiają do wspólnego /danaco/programy, a na ns341156
#   do /danaco/uslugi — usług samego Nexusa poza katalogiem programów agenta)
#   dane/postgres/       klaster PostgreSQL 18 (port 5433, gniazdo w dane/run)
#   dane/qdrant/         magazyn Qdrant (porty 6335/6336)
#   dane/app/            pliki, pamięć podręczna, logi aplikacji
#   dane/claude-profil/  profil Claude Code CLI (token OAuth w pliku oauth-token)
#   .cache/              pamięć podręczna pip/uv/npm (poza partycją systemową)
# Współdzielone programy serwera (PostgreSQL 18, Java, LanguageTool, Tika,
# Tesseract, LibreOffice, FFmpeg, Real-ESRGAN, Node, Claude CLI) są tylko używane.
#
# Użycie (jako danaco-root, z katalogu projektu):  deploy/instalacja.sh
# Skrypt jest idempotentny: ponowne uruchomienie aktualizuje zależności i interfejs.
#
# Nowy serwer (jako danaco-admin):  NEXUS_UKLAD=nowy deploy/instalacja.sh
#   - dane w układzie docelowym, konto usług danaco-nexus; .env nie powstaje (zmienne
#     środowiska i klucze leżą w konfiguracja/ obok danych, zakłada je administrator);
#   - jednostki systemd renderowane z szablonów i wartości serwera (deploy/serwer/wartosci-<serwer>.env)
#     i kopiowane do /etc/systemd/system, a nie dowiązywane do repozytorium — przełączenie
#     gałęzi nie zmienia jednostek produkcji;
#   - bez kroku „Kopia zapasowa”: timer danaco-nexus-kopia włącza właściciel osobnym poleceniem;
#   - diagnostyka rozstrzyga o wyniku; czerwone wolno tylko kontrolom z NEXUS_CZERWONE_Z_ZALOZENIA.
# Parametry (zmienne środowiska) zastępują wartości poniżej:
#   NEXUS_KONTO                  konto usług
#   NEXUS_DANE                   katalog danych usług
#   NEXUS_WYDANIE_PRODUKCJI      dowiązanie do wydania, z którego działa produkcja
#   NEXUS_PROGRAMY               programy serwera
#   NEXUS_SERWER                 nowy układ: <serwer> pliku deploy/serwer/wartosci-<serwer>.env
#                                dla jednostek systemd [ns341156]; konto, dane i wydanie produkcji
#                                muszą się z nim zgadzać
#   NEXUS_PAMIEC                 pamięć podręczna pip/uv/npm i pobieranych archiwów
#   NEXUS_CZERWONE_Z_ZALOZENIA   nazwy kontroli doctor po przecinku
#   NEXUS_APLIKACJA_DIR          nowy układ: katalog aplikacji (domyślnie wydanie produkcji
#                                bez /produkcja/biezaca)
#   NEXUS_PATH_USLUGI            nowy układ: PATH usług dla bramki pierwszego wydania
#   NEXUS_CHMURA_TOKEN_FILE      nowy układ: hasło aplikacji chmury dla Nexusa
#                                (bez tych dwóch: wartości z plików środowiska usług produkcji)
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UKLAD="${NEXUS_UKLAD:-stary}"
case "$UKLAD" in
    stary)
        USLUGA_UZYTKOWNIK="${NEXUS_KONTO:-danaco-serwis}"
        DANE="${NEXUS_DANE:-$PROJEKT/dane}"
        WYDANIE_PRODUKCJI="${NEXUS_WYDANIE_PRODUKCJI:-$PROJEKT/wydania/produkcja}"
        ;;
    nowy)
        USLUGA_UZYTKOWNIK="${NEXUS_KONTO:-danaco-nexus}"
        DANE="${NEXUS_DANE:-/danaco/nexus/aplikacja/produkcja/dane}"
        WYDANIE_PRODUKCJI="${NEXUS_WYDANIE_PRODUKCJI:-/danaco/nexus/aplikacja/produkcja/biezaca}"
        SERWER="${NEXUS_SERWER:-ns341156}"
        WARTOSCI_JEDNOSTEK="$PROJEKT/deploy/serwer/wartosci-$SERWER.env"
        ;;
    *)
        echo "NEXUS_UKLAD: stary albo nowy, a jest: $UKLAD" >&2
        exit 2
        ;;
esac
# Jednostki nowego układu biorą konto i ścieżki z pliku wartości serwera, a nie z NEXUS_* —
# rozjazd sprawdzamy od razu, zanim instalacja cokolwiek pobierze albo założy.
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
if [ "$UKLAD" = nowy ]; then
    if [ ! -f "$WARTOSCI_JEDNOSTEK" ]; then
        echo "NEXUS_SERWER=$SERWER: brak pliku wartości $WARTOSCI_JEDNOSTEK" >&2
        exit 2
    fi
    zgodne_z_plikiem "$WARTOSCI_JEDNOSTEK" "NEXUS_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" "PRODUKCJA_DANE=$DANE" \
        "PRODUKCJA_KOD=$WYDANIE_PRODUKCJI"
    # Pliki usług pomocniczych (pg_hba.conf, valkey.conf, Qdrant, chmura) z szablonów deploy/serwer/renderuj.py.
    WARTOSCI_USLUG="$PROJEKT/deploy/serwer/wartosci/$SERWER.txt"
    if [ ! -f "$WARTOSCI_USLUG" ]; then
        echo "NEXUS_SERWER=$SERWER: brak pliku wartości usług pomocniczych $WARTOSCI_USLUG" >&2
        exit 2
    fi
    zgodne_z_plikiem "$WARTOSCI_USLUG" "KONTO=$USLUGA_UZYTKOWNIK" "DANE=$DANE"
    wartosc_serwera() { sed -n "s/^$1=//p" "$WARTOSCI_JEDNOSTEK"; }
    GRUPA_USLUG="$(wartosc_serwera NEXUS_GRUPA)"
    KONFIGURACJA_USLUG="$(wartosc_serwera KONFIGURACJA_USLUG)"
    UZYTKOWNICY="$(wartosc_serwera PRODUKCJA_UZYTKOWNICY)"
    ENV_WSPOLNE="$(wartosc_serwera PRODUKCJA_ENV_WSPOLNE)"
    ENV_ETAPU="$(wartosc_serwera PRODUKCJA_ENV_ETAPU)"
    for sciezka in "$KONFIGURACJA_USLUG" "$ENV_WSPOLNE" "$ENV_ETAPU"; do
        case "$sciezka" in
            /*) ;;
            *) echo "${WARTOSCI_JEDNOSTEK##*/}: oczekiwano ścieżki bezwzględnej, a jest: $sciezka" >&2; exit 2 ;;
        esac
    done
    # Układ wydań (deploy/wydania/uklad.sh): produkcja stoi na <aplikacja>/produkcja/biezaca.
    APLIKACJA="${NEXUS_APLIKACJA_DIR:-${WYDANIE_PRODUKCJI%/produkcja/biezaca}}"
    APLIKACJA="${APLIKACJA%/}"
    if [ "$APLIKACJA/produkcja/biezaca" != "$WYDANIE_PRODUKCJI" ]; then
        echo "Wydanie produkcji $WYDANIE_PRODUKCJI to nie <NEXUS_APLIKACJA_DIR>/produkcja/biezaca ($APLIKACJA)." >&2
        exit 2
    fi
fi
PROGRAMY="${NEXUS_PROGRAMY:-/danaco/programy}"
PAMIEC="${NEXUS_PAMIEC:-$PROJEKT/.cache}"
# Katalog programu: w nowym układzie (ns341156), jeśli tam jest, inaczej w starym, a bez obu —
# w nowym (ta sama zasada co backend/nexus/sciezki_programow.py). Ścieżki względne leżą
# w $PROGRAMY; nowa bezwzględna to usługa samego Nexusa w /danaco/uslugi.
program_katalog() { # nowy stary
    local nowy="$PROGRAMY/$1"
    case "$1" in /*) nowy="$1" ;; esac
    if [ -e "$nowy" ] || [ ! -e "$PROGRAMY/$2" ]; then
        echo "$nowy"
    else
        echo "$PROGRAMY/$2"
    fi
}
PYTHON="$(program_katalog kod/python/interpretery uv-pythony)/cpython-3.12.14-linux-x86_64-gnu/bin/python3.12"
UV="$PROGRAMY/bin/uv"
NODE_BIN="$(program_katalog kod/node node)/bin"
POSTGRESQL="$(program_katalog /danaco/uslugi/postgresql postgresql-18)"
PG_BIN="$POSTGRESQL/usr/lib/postgresql/18/bin"
PG_LIB="$POSTGRESQL/usr/lib/x86_64-linux-gnu"
QDRANT="$(program_katalog /danaco/uslugi/qdrant qdrant)"
VALKEY="$(program_katalog /danaco/uslugi/valkey valkey)"
FRANKENPHP="$(program_katalog /danaco/uslugi/frankenphp frankenphp)"
QDRANT_WERSJA=v1.19.1
VALKEY_WERSJA=9.1.2
FRANKENPHP_WERSJA=v1.12.7
NEXTCLOUD_WERSJA=34.0.4
PG_PORT=5433
# Czerwone z założenia (nowy układ): kopia zapasowa jest odłożona decyzją właściciela,
# a licencje narzędzi zapalają się przy kluczu produkcyjnym Stripe.
CZERWONE_Z_ZALOZENIA="${NEXUS_CZERWONE_Z_ZALOZENIA:-kopia zapasowa,licencje narzędzi}"
# Skrypty pomocnicze nowego układu dostają parametry wprost, każdy pod nazwami, które sam czyta:
# wartości domyślne z tego pliku nie są w środowisku, a sudo i tak je czyści. Bez nich
# deploy/nexus-cli.sh i deploy/chmura/*.sh wracają do konta i ścieżek starego serwera.
if [ "$UKLAD" = nowy ]; then
    PARAMETRY_CLI=(NEXUS_USLUGA_UZYTKOWNIK="$USLUGA_UZYTKOWNIK" NEXUS_PRODUKCJA_WERSJA="$WYDANIE_PRODUKCJI"
        NEXUS_PRODUKCJA_KONFIGURACJA="$ENV_WSPOLNE:$ENV_ETAPU" NEXUS_PRODUKCJA_DOM="$DANE")
    # Pliki kont Nextcloud tam, gdzie zapis daje im jednostka chmury i gdzie przenosi je
    # deploy/serwer/przenies-chmure.sh; bez PRODUKCJA_UZYTKOWNICY — w danych, jak dotąd.
    DANE_CHMURY="$DANE/nextcloud/dane"
    [ -z "$UZYTKOWNICY" ] || DANE_CHMURY="$UZYTKOWNICY/chmura"
    PARAMETRY_CHMURY=(NEXUS_CHMURA_KONTO="$USLUGA_UZYTKOWNIK" NEXUS_CHMURA_KATALOG="$DANE/nextcloud"
        NEXUS_CHMURA_DANE="$DANE_CHMURY" NEXUS_CHMURA_GNIAZDA="$DANE/run" NEXUS_CHMURA_TMP="$DANE/tmp"
        NEXUS_CHMURA_PHP_INI="$KONFIGURACJA_USLUG/chmura/php")
fi

cd "$PROJEKT"
export UV_CACHE_DIR="$PAMIEC/uv" PIP_CACHE_DIR="$PAMIEC/pip" npm_config_cache="$PAMIEC/npm"
krok() { printf '\n== %s\n' "$*"; }

# W nowym układzie administrator nie zagląda do katalogu danych — sprawdza konto usług.
# Bez tego „nie ma pliku” znaczyłoby też „nie wolno czytać”.
jest_w_danych() {
    if [ "$UKLAD" = nowy ]; then
        sudo -u "$USLUGA_UZYTKOWNIK" test -f "$1"
    else
        [ -f "$1" ]
    fi
}

# Nowy układ: jednostki to kopie wyrenderowanych szablonów, więc zmienia je dopiero ponowna
# instalacja, a nie gałąź w strefie roboczej. Renderer (--wartosci plik serwera, --do katalog)
# pisze do katalogu roboczego gotowe *.service, *.target i *.timer, a do $JEDNOSTKI_SYSTEMD
# trafiają przez sudo install; na końcu --sprawdz porównuje je z szablonami co do bajtu.
JEDNOSTKI_SYSTEMD=/etc/systemd/system
zainstaluj_jednostki() {
    local renderer="$PROJEKT/deploy/systemd/renderuj.py" katalog plik nazwa cel wynik
    local -a jednostki
    if [ ! -f "$renderer" ]; then
        echo "Brak $renderer — nowy układ nie ma z czego zbudować jednostek systemd." >&2
        return 1
    fi
    mkdir -p "$PROJEKT/.tmp"
    katalog="$(mktemp -d "$PROJEKT/.tmp/jednostki.XXXXXX")"
    .venv/bin/python "$renderer" --wartosci "$WARTOSCI_JEDNOSTEK" --do "$katalog" >/dev/null
    shopt -s nullglob
    jednostki=("$katalog"/*.service "$katalog"/*.target "$katalog"/*.timer)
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

# Nowy układ: pliki usług pomocniczych z szablonów (deploy/serwer/renderuj.py, wartości
# $WARTOSCI_USLUG) w $KONFIGURACJA_USLUG, skąd czytają je jednostki. Katalog należy do konta
# usług i tylko ono w nim pisze, więc renderer działa jako to konto (zapis atomowy, prawa 640);
# plik zgodny z szablonem zostaje nietknięty. Nazwy jednostek, których plik się zmienił,
# trafiają do ZMIENIONE_USLUGI — działająca usługa sama go nie przeczyta.
ZMIENIONE_USLUGI=()
zainstaluj_konfiguracje_uslug() {
    local renderer="$PROJEKT/deploy/serwer/renderuj.py" szablon wzgledny cel kod i
    local -a pary=(postgres/pg_hba.conf.szablon postgres/pg_hba.conf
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
        sudo -u "$USLUGA_UZYTKOWNIK" "$PYTHON" "$renderer" -w "$WARTOSCI_USLUG" "$szablon" -o "$cel" \
            --sprawdz >/dev/null || kod=$?
        case "$kod" in
            0) continue ;;
            1) ;;
            *) echo "Renderer odrzucił $szablon (kod $kod)." >&2; return 1 ;;
        esac
        sudo -u "$USLUGA_UZYTKOWNIK" "$PYTHON" "$renderer" -w "$WARTOSCI_USLUG" "$szablon" -o "$cel" --tryb 640
        echo "zapisano $cel"
        ZMIENIONE_USLUGI+=("danaco-nexus-${wzgledny%%/*}.service")
    done
}

# Logowanie jednokrotne do chmury (W2b pkt 4): Caddyfile chmury importuje
# konfiguracja/chmura/sso-sekret.caddy z sekretem w konfiguracja/chmura-sso-sekret, a Caddy hosta
# dokłada ten sam sekret z /etc/danaco/chmura-sso-sekret. Sekret powstaje raz; nigdy nie jest wypisywany.
zainstaluj_sso_chmury() {
    local sekret_hosta=/etc/danaco/chmura-sso-sekret sekret_uslug="$KONFIGURACJA_USLUG/chmura-sso-sekret"
    sudo -u "$USLUGA_UZYTKOWNIK" install -m 0640 "$PROJEKT/deploy/chmura/sso-sekret.caddy" \
        "$KONFIGURACJA_USLUG/chmura/sso-sekret.caddy"
    if ! sudo test -s "$sekret_hosta"; then
        openssl rand -hex 32 | tr -d '\n' | sudo install -o root -g caddy -m 0640 /dev/stdin "$sekret_hosta"
        echo "zapisano $sekret_hosta"
    fi
    if ! sudo -u "$USLUGA_UZYTKOWNIK" test -s "$sekret_uslug" \
        || ! sudo cmp -s "$sekret_hosta" "$sekret_uslug"; then
        sudo cat "$sekret_hosta" | sudo -u "$USLUGA_UZYTKOWNIK" sh -c "umask 077; cat > '$sekret_uslug'"
        echo "zapisano $sekret_uslug"
        ZMIENIONE_USLUGI+=("danaco-nexus-chmura.service")
    fi
}

# Nowy układ: zmienna z plików środowiska usług produkcji (później wczytany wygrywa, jak
# w systemd) — z tego samego źródła, z którego biorą ją usługi. Pliki czyta tylko konto usług.
zmienna_uslug() {
    { sudo -u "$USLUGA_UZYTKOWNIK" cat "$ENV_WSPOLNE" "$ENV_ETAPU" 2>/dev/null || true; } \
        | sed -n "s/^$1=//p" | tail -1 | tr -d "\"'"
}

# Nowy układ: diagnostyka rozstrzyga o wyniku instalacji. Kod doctor mówi tylko, że coś jest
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

krok "Katalogi projektu"
umask 002
if [ "$UKLAD" = nowy ]; then
    # Katalog danych należy do konta usług i tylko ono w nim pisze.
    mkdir -p "$PAMIEC"
    sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p "$DANE/run" "$DANE/qdrant" "$DANE/valkey" "$DANE/tmp"
    sudo -u "$USLUGA_UZYTKOWNIK" mkdir -p -m 700 "$DANE/claude-profil"
else
    mkdir -p "$DANE/app" "$DANE/run" "$DANE/qdrant" "$DANE/valkey" "$DANE/tmp" "$DANE/.cache" "$PAMIEC"
    if [ ! -d "$DANE/claude-profil" ]; then
        sudo -u "$USLUGA_UZYTKOWNIK" mkdir -m 700 "$DANE/claude-profil"
    fi
    [ -f .env ] || { cp .env.example .env; chmod 640 .env; echo "Utworzono .env z .env.example"; }
fi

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
# (instancję przeniesioną ze starego serwera zostawia deploy/serwer/przenies-chmure.sh).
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

if [ "$UKLAD" = nowy ]; then
    krok "Konfiguracja usług pomocniczych ($KONFIGURACJA_USLUG)"
    zainstaluj_konfiguracje_uslug
    zainstaluj_sso_chmury
fi

krok "Usługi systemd"
if [ "$UKLAD" = nowy ]; then
    zainstaluj_jednostki
else
    for jednostka in deploy/systemd/*.service deploy/systemd/*.target deploy/systemd/*.timer; do
        nazwa="$(basename "$jednostka")"
        if [ ! -e "/etc/systemd/system/$nazwa" ]; then
            sudo systemctl link "$PROJEKT/$jednostka"
        fi
    done
fi
sudo systemctl daemon-reload
if [ "${#ZMIENIONE_USLUGI[@]}" -gt 0 ]; then
    # Działającą usługę ze zmienionym plikiem przeładowuje, zatrzymanej nie rusza.
    sudo systemctl try-reload-or-restart "${ZMIENIONE_USLUGI[@]}"
fi
sudo systemctl enable --now danaco-nexus-postgres.service danaco-nexus-valkey.service \
    danaco-nexus-qdrant.service danaco-nexus-languagetool.service

krok "Baza danych nexus"
for _ in $(seq 1 30); do
    if [ "$UKLAD" = nowy ]; then
        sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/pg_isready" -q -h "$DANE/run" -p "$PG_PORT" && break
    else
        LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/pg_isready" -q -h "$DANE/run" -p "$PG_PORT" && break
    fi
    sleep 1
done
if ! sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/psql" -h "$DANE/run" -p "$PG_PORT" \
        -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'nexus'" | grep -q 1; then
    sudo -u "$USLUGA_UZYTKOWNIK" env LD_LIBRARY_PATH="$PG_LIB" "$PG_BIN/createdb" -h "$DANE/run" -p "$PG_PORT" nexus
fi

krok "Chmura osobista (Nextcloud)"
KOD_CHMURY=0
if [ "$UKLAD" = nowy ]; then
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
    sudo -u "$USLUGA_UZYTKOWNIK" env "${PARAMETRY_CHMURY[@]}" NEXUS_CHMURA_TOKEN_FILE="$TOKEN_CHMURY" \
        "$PROJEKT/deploy/chmura/konfiguracja.sh" || KOD_CHMURY=$?
else
    sudo -u "$USLUGA_UZYTKOWNIK" "$PROJEKT/deploy/chmura/konfiguracja.sh"
fi
case "$KOD_CHMURY" in
    0)
        sudo systemctl enable danaco-nexus-chmura.service danaco-nexus-chmura-cron.timer
        sudo systemctl restart danaco-nexus-chmura.service
        sudo systemctl start danaco-nexus-chmura-cron.timer
        ;;
    3)
        # Instancja przeniesiona ze starego serwera: config.php wskazuje jeszcze stare ścieżki.
        echo "Chmura nie wystartowała: po deploy/serwer/przenies-chmure.sh (okno G3) uruchom instalację ponownie."
        CZERWONE_Z_ZALOZENIA="$CZERWONE_Z_ZALOZENIA,chmura"
        ;;
    *) exit "$KOD_CHMURY" ;;
esac

krok "Pierwsze wydanie"
# Usługi produkcji biorą kod i interfejs z `wydania/produkcja`, więc bez wydania nie mają
# z czego wstać. Na świeżej maszynie robi je bramka — ta sama, którą przechodzi każda
# późniejsza zmiana; istniejącej instalacji ten krok nie rusza.
if [ ! -e "$WYDANIE_PRODUKCJI" ] && [ "$UKLAD" = nowy ]; then
    # Układ wydań ns341156 (deploy/wydania/uklad.sh); bramka sprawdza programy narzędzi PATH-em
    # usług, a ten leży w plikach środowiska produkcji, nie w repozytorium.
    PATH_USLUGI="${NEXUS_PATH_USLUGI:-$(zmienna_uslug PATH)}"
    if [ -z "$PATH_USLUGI" ]; then
        echo "Brak PATH w $ENV_WSPOLNE ani $ENV_ETAPU — dopisz go tam albo podaj NEXUS_PATH_USLUGI." >&2
        exit 1
    fi
    ZNACZNIK="$(NEXUS_APLIKACJA_DIR="$APLIKACJA" NEXUS_PATH_USLUGI="$PATH_USLUGI" deploy/wydania/zbuduj.sh | tail -1)"
    if [ -z "$ZNACZNIK" ] || [ ! -d "$APLIKACJA/wersje/$ZNACZNIK" ]; then
        echo "Bramka nie zbudowała wersji w $APLIKACJA/wersje (znacznik: ${ZNACZNIK:-pusty})." >&2
        exit 1
    fi
    # Katalog produkcja/ należy do root (w środku konfiguracja/ usług), więc dowiązania wydania
    # przestawia root — jako admin wypchnij.sh kończył się „Permission denied” (28.09).
    sudo env NEXUS_APLIKACJA_DIR="$APLIKACJA" deploy/wydania/wypchnij.sh produkcja "$ZNACZNIK"
elif [ ! -e "$WYDANIE_PRODUKCJI" ]; then
    # Wprost wskazany znacznik: produkcja normalnie bierze to, co stoi w przedsionku,
    # ale na świeżej maszynie przedsionka jeszcze nie ma i nie trzeba go podnosić.
    ZNACZNIK="$(deploy/wydania/zbuduj.sh | tail -1)"
    deploy/wydania/wypchnij.sh produkcja "$ZNACZNIK"
fi

krok "Aplikacja"
sudo systemctl enable danaco-nexus.target danaco-nexus-api.service danaco-nexus-worker.service
sudo systemctl restart danaco-nexus-api.service danaco-nexus-worker.service

krok "Kopia zapasowa"
if [ "$UKLAD" = nowy ]; then
    echo "Pominięta: timer włącza właściciel — sudo systemctl enable --now danaco-nexus-kopia.timer"
else
    sudo systemctl enable --now danaco-nexus-kopia.timer
fi

krok "Diagnostyka"
if [ "$UKLAD" = nowy ]; then
    diagnostyka_scisla
else
    deploy/nexus-cli.sh doctor || true
fi

# Polecenia gotowe do skopiowania: zapisz-token.sh i nexus-cli.sh bez parametrów biorą konto
# i ścieżki starego serwera.
ZAPIS_TOKENU="sudo -u $USLUGA_UZYTKOWNIK deploy/zapisz-token.sh"
HASLO="deploy/nexus-cli.sh set-password"
if [ "$UKLAD" = nowy ]; then
    ZAPIS_TOKENU="sudo -u $USLUGA_UZYTKOWNIK env NEXUS_USLUGA_UZYTKOWNIK=$USLUGA_UZYTKOWNIK"
    ZAPIS_TOKENU+=" NEXUS_CLAUDE_PROFILE_DIR=$DANE/claude-profil deploy/zapisz-token.sh"
    HASLO="${PARAMETRY_CLI[*]} $HASLO"
fi
printf '
Instalacja zakończona. Pozostałe kroki wykonuje administrator:
  1. token Claude Code CLI:   claude setup-token  →  %s
  2. hasło administratora:    %s
  3. domena (Caddy):          patrz README, sekcja „Publikacja pod domeną”
' "$ZAPIS_TOKENU" "$HASLO"
