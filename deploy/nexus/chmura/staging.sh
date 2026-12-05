#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Osobna chmura testowa przedsionka: druga instancja Nextcloud na FrankenPHP, odizolowana od
# chmury produkcji (opis: deploy/chmura/README.md).
#
#   deploy/chmura/staging.sh --sprawdz   — stan instancji (kod 1, gdy czegoś brakuje); nic nie zmienia
#   deploy/chmura/staging.sh             — zakłada brakujące i ustawia konfigurację; idempotentny
#
# Uruchamia administrator z sudo, z repozytorium (jak deploy/instalacja.sh). Wartości bierze z pliku
# serwera platforma/kontrole/wartosci-<serwer>.env (NEXUS_SERWER, domyślnie ns341156): konto, dane
# i konfiguracja przedsionka, STAGING_CHMURA_PORT, STAGING_CHMURA_ADRES.
#
# Od produkcji różni się wszystkim poza programami (FrankenPHP, klaster PostgreSQL 5433):
#   kod i dane Nextcloud     <dane przedsionka>/nextcloud/{nextcloud,dane}
#   konfiguracja usługi      <konfiguracja przedsionka>/chmura/{Caddyfile,php/,sso-sekret.caddy}
#   sekrety                  <sekrety etapu przedsionka>/cloud-token, cloud-sso-secret (600; katalog
#                            /etc/danaco/secrets/danaco-nexus-1.0/nexus/staging, ten z przedsionek.env);
#                            /etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret-staging (caddy:caddy 600) dla Caddy hosta
#   baza                     rola i baza nextcloud_test (wpis w deploy/postgres/pg_hba.conf.szablon)
#   Valkey                   brak (APCu, blokady w bazie) — baza 1 Valkey należy do chmury produkcji
#   jednostki                danaco-nexus-cloud-staging.service, danaco-nexus-cloud-cron-staging.{service,timer}
# i ustawia w przedsionek.env zmienne chmury (NEXUS_CHMURA_*), łącznie z occ.sh wydania przedsionka
# i jego parametrami — bez nich Nexus przedsionka zakładałby konta w chmurze produkcji.
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Platforma serwera (pliki wartości, renderery, szablony jednostek) w repozytorium głównym projektu.
# shellcheck source=deploy/uklad.sh
. "$PROJEKT/deploy/uklad.sh"
PLATFORMA="$(nexus_katalog_platformy)"
SERWER="${NEXUS_SERWER:-ns341156}"
WARTOSCI="$PLATFORMA/kontrole/wartosci-$SERWER.env"
PYTHON="${NEXUS_PYTHON:-python3}"
SPRAWDZ=0
case "${1:-}" in
    --sprawdz) SPRAWDZ=1 ;;
    "") ;;
    *) echo "Użycie: $0 [--sprawdz]" >&2; exit 2 ;;
esac

wartosc() {
    local w
    w="$(sed -n "s/^$1=//p" "$WARTOSCI")"
    [ -n "$w" ] || { echo "${WARTOSCI##*/}: brak wartości $1" >&2; exit 2; }
    printf '%s' "$w"
}
KONTO="$(wartosc STAGING_UZYTKOWNIK)"
DANE="$(wartosc STAGING_DANE)"
KONFIGURACJA="$(wartosc STAGING_KONFIGURACJA)"
ENV_ETAPU="$(wartosc STAGING_ENV_ETAPU)"
# Katalog sekretów etapu przedsionka = katalog jego pliku środowiska (przedsionek.env, nexus.env).
SEKRETY="$(dirname -- "$ENV_ETAPU")"
KOD="$(wartosc STAGING_KOD)"
GNIAZDA="$(wartosc STAGING_GNIAZDA)"
PORT="$(wartosc STAGING_CHMURA_PORT)"
ADRES="$(wartosc STAGING_CHMURA_ADRES)"
case "$ADRES" in
    https://*/*) ;;
    *) echo "STAGING_CHMURA_ADRES: oczekiwano https://host/ścieżka ($ADRES)" >&2; exit 2 ;;
esac
DOMENA="${ADRES#https://}"
SCIEZKA="/${DOMENA#*/}"
DOMENA="${DOMENA%%/*}"
NEXTCLOUD_WERSJA="$(sed -n 's/^NEXTCLOUD_WERSJA=//p' "$PROJEKT/deploy/instalacja.sh")"
NC_KATALOG="$DANE/nextcloud"
SEKRET_HOSTA=/etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret-staging
SEKRET_USLUGI="$SEKRETY/cloud-sso-secret"
# Caddy hosta łączy się z chmurą przedsionka z tego adresu (local_address w platforma/caddy/danaco-nexus-home.caddy):
# tylko ten ruch dostaje od Nextcloud adresy z prefiksem ścieżki.
PROXY=127.0.0.2
# Target zawiera je we Wants= przedsionka, więc wchodzi tu razem z nimi.
JEDNOSTKI=(danaco-nexus-cloud-staging.service danaco-nexus-cloud-cron-staging.service
    danaco-nexus-cloud-cron-staging.timer danaco-nexus.target)
# Zmienne Nexusa przedsionka: adresy chmury, hasło aplikacji i occ.sh wydania przedsionka z parametrami
# tej instancji (Nexus woła occ.sh ze swoim środowiskiem — chmura_konta.occ_uslugi).
ZMIENNE=(
    "NEXUS_CHMURA_URL=http://127.0.0.1:$PORT"
    "NEXUS_CHMURA_PUBLIC_URL=$ADRES"
    "NEXUS_CHMURA_TOKEN_FILE=$SEKRETY/cloud-token"
    "NEXUS_CHMURA_OCC=$KOD/deploy/chmura/occ.sh"
    "NEXUS_CHMURA_KONTO=$KONTO"
    "NEXUS_CHMURA_KATALOG=$NC_KATALOG"
    "NEXUS_CHMURA_PHP_INI=$KONFIGURACJA/chmura/php"
    "NEXUS_CHMURA_TMP=$DANE/tmp"
)

jako() { sudo -u "$KONTO" "$@"; }
BRAKI=()
brak() { BRAKI+=("$1"); [ "$SPRAWDZ" = 1 ] || echo "-> $1"; }

# Pliki usługi z szablonów chmury produkcji: te same symbole, wartości przedsionka (drugi plik -w
# nadpisuje pierwszy). Renderer działa jako konto usług — tylko ono pisze w konfiguracji przedsionka.
jako mkdir -p "$DANE/tmp"
NADPISANIA="$(jako mktemp -p "$DANE/tmp" chmura-wartosci.XXXXXX)"
trap 'jako rm -f "$NADPISANIA"' EXIT
printf 'CHMURA_DANE=%s\nCHMURA_KONFIGURACJA=%s\nCHMURA_SEKRETY=%s\nCHMURA_PORT=%s\n' "$DANE" "$KONFIGURACJA" "$SEKRETY" "$PORT" \
    | jako tee "$NADPISANIA" >/dev/null
renderuj() { # szablon cel [opcje renderera]
    jako "$PYTHON" "$PLATFORMA/kontrole/renderuj.py" -w "$WARTOSCI" -w "$NADPISANIA" "$1" -o "$2" "${@:3}"
}

echo "== Kod Nextcloud $NEXTCLOUD_WERSJA ($NC_KATALOG/nextcloud)"
if ! jako test -f "$NC_KATALOG/nextcloud/version.php"; then
    brak "kod Nextcloud"
    if [ "$SPRAWDZ" = 0 ]; then
        # Archiwum pobiera konto usług do plików tymczasowych przedsionka i usuwa po rozpakowaniu.
        archiwum="$DANE/tmp/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2"
        jako curl -fsSL --retry 3 -o "$archiwum" \
            "https://download.nextcloud.com/server/releases/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2"
        oczekiwana="$(curl -fsSL "https://download.nextcloud.com/server/releases/nextcloud-$NEXTCLOUD_WERSJA.tar.bz2.sha256" | head -1 | cut -d' ' -f1)"
        if [ "$(jako sha256sum "$archiwum" | cut -d' ' -f1)" != "$oczekiwana" ]; then
            jako rm -f "$archiwum"
            echo "Błędna suma kontrolna Nextcloud" >&2
            exit 1
        fi
        jako mkdir -p -m 0770 "$NC_KATALOG" "$NC_KATALOG/dane"
        jako tar -xjf "$archiwum" -C "$NC_KATALOG"
        jako rm -f "$archiwum"
    fi
fi

echo "== Konfiguracja usługi ($KONFIGURACJA/chmura)"
[ "$SPRAWDZ" = 1 ] || jako install -d -m 0750 "$KONFIGURACJA/chmura" "$KONFIGURACJA/chmura/php"
for para in "Caddyfile.szablon:Caddyfile" "php.szablon/nextcloud.ini.szablon:php/nextcloud.ini"; do
    cel="$KONFIGURACJA/chmura/${para#*:}"
    if ! renderuj "$PROJEKT/deploy/chmura/${para%%:*}" "$cel" --sprawdz >/dev/null 2>&1; then
        brak "chmura/${para#*:}"
        [ "$SPRAWDZ" = 1 ] || renderuj "$PROJEKT/deploy/chmura/${para%%:*}" "$cel" --tryb 640 >/dev/null
    fi
done
if ! jako cmp -s "$PROJEKT/deploy/chmura/sso-sekret.caddy" "$KONFIGURACJA/chmura/sso-sekret.caddy"; then
    brak "chmura/sso-sekret.caddy"
    [ "$SPRAWDZ" = 1 ] || jako install -m 0640 "$PROJEKT/deploy/chmura/sso-sekret.caddy" "$KONFIGURACJA/chmura/sso-sekret.caddy"
fi

echo "== Sekret logowania jednokrotnego (Caddy hosta ↔ chmura przedsionka)"
if ! sudo test -s "$SEKRET_HOSTA"; then
    brak "$SEKRET_HOSTA"
    [ "$SPRAWDZ" = 1 ] || openssl rand -hex 32 | tr -d '\n' | sudo install -o caddy -g caddy -m 0600 /dev/stdin "$SEKRET_HOSTA"
fi
if ! jako test -s "$SEKRET_USLUGI" || ! sudo cmp -s "$SEKRET_HOSTA" "$SEKRET_USLUGI"; then
    brak "cloud-sso-secret"
    [ "$SPRAWDZ" = 1 ] || sudo cat "$SEKRET_HOSTA" \
        | sudo install -m 0600 -o "$KONTO" -g "$(id -gn "$KONTO")" /dev/stdin "$SEKRET_USLUGI"
fi

echo "== Jednostki systemd"
katalog="$(mktemp -d)"
trap 'jako rm -f "$NADPISANIA"; rm -rf "$katalog"' EXIT
"$PYTHON" "$PLATFORMA/jednostki/renderuj.py" --wartosci "$WARTOSCI" --do "$katalog" >/dev/null
nowe_jednostki=0
for nazwa in "${JEDNOSTKI[@]}"; do
    if ! cmp -s "$katalog/$nazwa" "/etc/systemd/system/$nazwa"; then
        brak "$nazwa"
        if [ "$SPRAWDZ" = 0 ]; then
            sudo install -m 0644 "$katalog/$nazwa" "/etc/systemd/system/$nazwa"
            nowe_jednostki=1
        fi
    fi
done
[ "$nowe_jednostki" = 0 ] || sudo systemctl daemon-reload

if [ "$SPRAWDZ" = 0 ]; then
    # Katalog sekretów etapu bywa własnością roota: pusty plik konta usług pozwala konfiguracja.sh zapisać
    # hasło aplikacji w miejscu (pusty plik liczy się jak brak hasła).
    if ! sudo test -e "$SEKRETY/cloud-token"; then
        sudo install -m 0600 -o "$KONTO" -g "$(id -gn "$KONTO")" /dev/null "$SEKRETY/cloud-token"
    fi
    echo "== Instalacja i konfiguracja Nextcloud (deploy/chmura/konfiguracja.sh)"
    jako env NEXUS_CHMURA_KONTO="$KONTO" NEXUS_CHMURA_KATALOG="$NC_KATALOG" \
        NEXUS_CHMURA_DANE="$NC_KATALOG/dane" NEXUS_CHMURA_GNIAZDA="$GNIAZDA" NEXUS_CHMURA_TMP="$DANE/tmp" \
        NEXUS_CHMURA_PHP_INI="$KONFIGURACJA/chmura/php" NEXUS_CHMURA_TOKEN_FILE="$SEKRETY/cloud-token" \
        NEXUS_CHMURA_DOMENA="$DOMENA" NEXUS_CHMURA_SCIEZKA="$SCIEZKA" NEXUS_CHMURA_BAZA=nextcloud_test \
        NEXUS_CHMURA_VALKEY= NEXUS_CHMURA_PROXY="$PROXY" \
        "$PROJEKT/deploy/chmura/konfiguracja.sh"
    sudo systemctl enable danaco-nexus-cloud-staging.service danaco-nexus-cloud-cron-staging.timer
    if [ ${#BRAKI[@]} -gt 0 ]; then
        sudo systemctl restart danaco-nexus-cloud-staging.service
    else
        sudo systemctl start danaco-nexus-cloud-staging.service
    fi
    sudo systemctl start danaco-nexus-cloud-cron-staging.timer
fi

echo "== Zmienne Nexusa przedsionka ($ENV_ETAPU)"
# Tylko nazwy i wartości tych kluczy — reszta pliku (z sekretami) nie jest wypisywana ani zmieniana.
roznice="$(jako "$PYTHON" - "$ENV_ETAPU" "$SPRAWDZ" "${ZMIENNE[@]}" <<'PY'
import os, sys, tempfile
plik, sprawdz, pary = sys.argv[1], sys.argv[2] == "1", sys.argv[3:]
wiersze = open(plik, encoding="utf-8").read().splitlines()
zmienione = []
for para in pary:
    nazwa = para.split("=", 1)[0]
    numery = [i for i, w in enumerate(wiersze) if w.startswith(nazwa + "=")]
    if numery and all(wiersze[i] == para for i in numery):
        continue
    zmienione.append(nazwa)
    if numery:
        for i in numery:
            wiersze[i] = para
    else:
        wiersze.append(para)
if zmienione and not sprawdz:
    katalog = os.path.dirname(plik)
    deskryptor, tymczasowy = tempfile.mkstemp(dir=katalog, prefix=".przedsionek.env.")
    with os.fdopen(deskryptor, "w", encoding="utf-8") as wynik:
        wynik.write("\n".join(wiersze) + "\n")
    os.chmod(tymczasowy, 0o600)
    os.replace(tymczasowy, plik)
print(" ".join(zmienione))
PY
)"
if [ -n "$roznice" ]; then
    brak "przedsionek.env: $roznice"
    if [ "$SPRAWDZ" = 0 ]; then
        for usluga in danaco-nexus-staging.service danaco-nexus-worker-staging.service; do
            ! systemctl is-active --quiet "$usluga" || sudo systemctl restart "$usluga"
        done
    fi
fi

if [ "$SPRAWDZ" = 1 ]; then
    systemctl is-active --quiet danaco-nexus-cloud-staging.service || brak "danaco-nexus-cloud-staging nie działa"
    if [ ${#BRAKI[@]} -gt 0 ]; then
        printf 'do zrobienia: %s\n' "${BRAKI[@]}"
        exit 1
    fi
fi
kod="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/status.php" || true)"
echo "chmura przedsionka: http://127.0.0.1:$PORT/status.php → $kod, adres publiczny $ADRES/"
[ "$kod" = 200 ]
