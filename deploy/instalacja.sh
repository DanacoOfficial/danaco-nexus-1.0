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
if [ "$UKLAD" = nowy ]; then
    if [ ! -f "$WARTOSCI_JEDNOSTEK" ]; then
        echo "NEXUS_SERWER=$SERWER: brak pliku wartości $WARTOSCI_JEDNOSTEK" >&2
        exit 2
    fi
    for para in "NEXUS_UZYTKOWNIK=$USLUGA_UZYTKOWNIK" "PRODUKCJA_DANE=$DANE" "PRODUKCJA_KOD=$WYDANIE_PRODUKCJI"; do
        w_pliku="$(sed -n "s/^${para%%=*}=//p" "$WARTOSCI_JEDNOSTEK")"
        if [ "$w_pliku" != "${para#*=}" ]; then
            echo "${WARTOSCI_JEDNOSTEK##*/}: ${para%%=*}=$w_pliku, a instalacja ma ${para#*=}" >&2
            exit 2
        fi
    done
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
# Skrypty pomocnicze nowego układu dostają parametry wprost: wartości domyślne z tego pliku
# nie są w środowisku, a sudo i tak je czyści.
PARAMETRY_UKLADU=(NEXUS_UKLAD="$UKLAD" NEXUS_KONTO="$USLUGA_UZYTKOWNIK" NEXUS_DANE="$DANE"
    NEXUS_WYDANIE_PRODUKCJI="$WYDANIE_PRODUKCJI" NEXUS_PROGRAMY="$PROGRAMY")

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

# Nowy układ: diagnostyka rozstrzyga o wyniku instalacji. Kod doctor mówi tylko, że coś jest
# czerwone; które — widać w wierszach „BŁĄD  <kontrola>  <opis>” (nexus/cli.py). Kopia wyniku
# idzie do pliku roboczego: tee na /dev/fd/N otwiera od nowa i ucina dziennik instalacji.
diagnostyka_scisla() {
    local wynik wiersz nazwa kod=0
    local -a dopuszczone=() nieoczekiwane=()
    mkdir -p "$PROJEKT/.tmp"
    wynik="$(mktemp "$PROJEKT/.tmp/doctor.XXXXXX")"
    env "${PARAMETRY_UKLADU[@]}" deploy/nexus-cli.sh doctor | tee "$wynik" || kod=$?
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
# w bazie (occ maintenance:install) chmura/konfiguracja.sh robi tylko, gdy occ status mówi „nie”.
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
if [ "$UKLAD" = nowy ]; then
    sudo -u "$USLUGA_UZYTKOWNIK" env "${PARAMETRY_UKLADU[@]}" "$PROJEKT/deploy/chmura/konfiguracja.sh"
else
    sudo -u "$USLUGA_UZYTKOWNIK" "$PROJEKT/deploy/chmura/konfiguracja.sh"
fi
sudo systemctl enable danaco-nexus-chmura.service danaco-nexus-chmura-cron.timer
sudo systemctl restart danaco-nexus-chmura.service
sudo systemctl start danaco-nexus-chmura-cron.timer

krok "Pierwsze wydanie"
# Usługi produkcji biorą kod i interfejs z `wydania/produkcja`, więc bez wydania nie mają
# z czego wstać. Na świeżej maszynie robi je bramka — ta sama, którą przechodzi każda
# późniejsza zmiana; istniejącej instalacji ten krok nie rusza.
if [ ! -e "$WYDANIE_PRODUKCJI" ]; then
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

printf '
Instalacja zakończona. Pozostałe kroki wykonuje administrator:
  1. token Claude Code CLI:   claude setup-token  →  sudo -u %s deploy/zapisz-token.sh
  2. hasło administratora:    deploy/nexus-cli.sh set-password
  3. domena (Caddy):          patrz README, sekcja „Publikacja pod domeną”
' "$USLUGA_UZYTKOWNIK"
