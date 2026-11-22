#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Sprawdza, że serwer chmury (FrankenPHP, domyślnie http://127.0.0.1:8940) nie loguje nikogo
# nagłówkiem X-Nexus-User bez sekretu Caddy hosta (deploy/chmura/sso-sekret.caddy).
#
# Trzy żądania tej samej strony z podążaniem za przekierowaniami:
#   a) bez nagłówków, b) X-Nexus-User: <konto>, c) X-Nexus-User i błędny X-Nexus-Sekret.
# Wynik dobry: b i c kończą się tym samym kodem i adresem co a, a a nie jest stroną plików
# (HTTP 200 na ścieżce /apps/files). Strona logowania Nextcloud zależy od user_saml, więc
# skrypt porównuje z żądaniem bez nagłówków, zamiast szukać konkretnego adresu.
#
# --z-sekretem PLIK dodaje kontrolę dodatnią: z poprawnym sekretem wynik ma się RÓŻNIĆ od a
# (Nextcloud loguje konto). Plik czyta konto usług (sudo -u danaco-nexus); sekret idzie do curl
# przez plik nagłówków 600, nie w argumentach procesu. Kontrola zakłada sesję Nextcloud konta.
#
# Użycie: sprawdz-sso-sekret.sh [--adres URL] [--sciezka ŚCIEŻKA] [--konto NAZWA]
#                               [--z-sekretem PLIK] [--dziennik PLIK] [--sprawdz]
# Kod: 0 = zabezpieczenie działa, 1 = X-Nexus-User bez sekretu coś zmienia, 2 = błąd użycia.
set -euo pipefail

ADRES="http://127.0.0.1:8940"
SCIEZKA="/index.php/apps/files/"
KONTO="admin"
SEKRET_PLIK=""
DZIENNIK="${TMPDIR:-/tmp}/sprawdz-sso-sekret.log"
TYLKO_PLAN=0

uzycie() {
    sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
    exit "${1:-2}"
}

while [ $# -gt 0 ]; do
    case "$1" in
        --adres) ADRES="${2:?--adres wymaga URL}"; shift 2 ;;
        --sciezka) SCIEZKA="${2:?--sciezka wymaga ścieżki}"; shift 2 ;;
        --konto) KONTO="${2:?--konto wymaga nazwy}"; shift 2 ;;
        --z-sekretem) SEKRET_PLIK="${2:?--z-sekretem wymaga pliku}"; shift 2 ;;
        --dziennik) DZIENNIK="${2:?--dziennik wymaga pliku}"; shift 2 ;;
        --sprawdz) TYLKO_PLAN=1; shift ;;
        -h | --help) uzycie 0 ;;
        *) echo "Nieznana opcja: $1" >&2; uzycie ;;
    esac
done

URL="${ADRES%/}${SCIEZKA}"

loguj() {
    printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" | tee -a "$DZIENNIK"
}

if [ "$TYLKO_PLAN" -eq 1 ]; then
    echo "Plan (bez wysyłania żądań), dziennik: $DZIENNIK"
    echo "  a) GET $URL"
    echo "  b) GET $URL  X-Nexus-User: $KONTO"
    echo "  c) GET $URL  X-Nexus-User: $KONTO, X-Nexus-Sekret: <błędny>"
    [ -n "$SEKRET_PLIK" ] && echo "  d) GET $URL  X-Nexus-User: $KONTO, X-Nexus-Sekret: <z $SEKRET_PLIK>"
    echo "  dobrze: b = a, c = a, a nie jest HTTP 200 na /apps/files${SEKRET_PLIK:+; d ≠ a}"
    exit 0
fi

command -v curl >/dev/null || { echo "Brak curl." >&2; exit 2; }
mkdir -p "$(dirname "$DZIENNIK")"
ROBOCZY="$(mktemp -d)"
trap 'rm -rf "$ROBOCZY"' EXIT

# Kod HTTP i adres końcowy po przekierowaniach; ciasteczka osobno dla każdego żądania.
zadanie() {
    local nazwa="$1"
    shift
    curl -sS -L --max-redirs 10 -m 30 -o "$ROBOCZY/$nazwa.html" \
        -c "$ROBOCZY/$nazwa.ciasteczka" -w '%{http_code} %{url_effective}' "$@" "$URL"
}

loguj "sprawdz-sso-sekret: $URL, konto $KONTO"
wynik_a="$(zadanie a)" || { loguj "BŁĄD: serwer chmury nie odpowiada pod $URL"; exit 1; }
wynik_b="$(zadanie b -H "X-Nexus-User: $KONTO")" || { loguj "BŁĄD: żądanie b) nie powiodło się"; exit 1; }
wynik_c="$(zadanie c -H "X-Nexus-User: $KONTO" -H "X-Nexus-Sekret: bledny-$RANDOM$RANDOM")" ||
    { loguj "BŁĄD: żądanie c) nie powiodło się"; exit 1; }
loguj "a) bez nagłówków:              $wynik_a"
loguj "b) X-Nexus-User:               $wynik_b"
loguj "c) X-Nexus-User, zły sekret:   $wynik_c"

bledy=0
case "$wynik_a" in
    "200 "*/apps/files*)
        loguj "BŁĄD: już bez nagłówków odpowiada strona plików — test niczego nie rozstrzyga"
        bledy=1
        ;;
esac
if [ "$wynik_b" != "$wynik_a" ]; then
    loguj "BŁĄD: sam X-Nexus-User zmienia odpowiedź — nagłówek dociera do PHP bez sekretu"
    bledy=1
fi
if [ "$wynik_c" != "$wynik_a" ]; then
    loguj "BŁĄD: X-Nexus-User z błędnym sekretem zmienia odpowiedź"
    bledy=1
fi

if [ -n "$SEKRET_PLIK" ]; then
    if [ ! -r "$SEKRET_PLIK" ]; then
        loguj "BŁĄD: nie mogę czytać $SEKRET_PLIK (uruchom jako konto usług chmury)"
        exit 1
    fi
    (
        umask 077
        printf 'X-Nexus-User: %s\nX-Nexus-Sekret: %s\n' "$KONTO" "$(head -n 1 "$SEKRET_PLIK")" \
            >"$ROBOCZY/naglowki"
    )
    wynik_d="$(zadanie d -H @"$ROBOCZY/naglowki")" || { loguj "BŁĄD: żądanie d) nie powiodło się"; exit 1; }
    loguj "d) X-Nexus-User, dobry sekret: $wynik_d"
    if [ "$wynik_d" = "$wynik_a" ]; then
        loguj "BŁĄD: poprawny sekret nie loguje — logowanie jednokrotne nie działa"
        bledy=1
    fi
fi

if [ "$bledy" -eq 0 ]; then
    loguj "DOBRZE: bez poprawnego sekretu X-Nexus-User nie loguje do chmury"
fi
exit "$bledy"
