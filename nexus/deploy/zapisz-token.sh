#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Zapisuje token OAuth Claude Code CLI w profilu projektu.
#
# Token tworzy właściciel konta poleceniem:  claude setup-token
# Następnie:  sudo -u <konto usługi> deploy/zapisz-token.sh [--konto NAZWA]
# Z --konto token trafia do <profil>/oauth-tokeny/NAZWA (np. account-1): agent pracuje na kolejnych
# kontach z tego katalogu i przechodzi na następne po limicie (backend/nexus/agent/konta.py).
# Bez --konto — do <profil>/oauth-token, używanego tylko wtedy, gdy katalogu kont nie ma.
# Token można wkleić w całości, także zawinięty w kilka linii (tak wyświetla go
# setup-token); wklejanie kończy pusta linia (Enter). Znaki nie są wyświetlane.
# Zapisywany jest wyłącznie poprawny token (sk-ant-oat01-…) z prawami 600.
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_CLAUDE_PROFILE_DIR — profil CLI, ten sam, który czyta aplikacja. sudo czyści
# środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-token.sh
set -euo pipefail

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus-agent}"
PROFIL="${NEXUS_CLAUDE_PROFILE_DIR:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/claude-profil}"
WZOR='^sk-ant-oat01-[A-Za-z0-9_-]{60,}$'
KONTO=""
while [ $# -gt 0 ]; do
    case "$1" in
        --konto) KONTO="${2:-}"; shift 2 || { echo "Po --konto podaj nazwę konta." >&2; exit 1; } ;;
        --konto=*) KONTO="${1#--konto=}"; shift ;;
        *) echo "Nieznany parametr: $1 (dozwolony: --konto NAZWA)" >&2; exit 1 ;;
    esac
done
if [ -n "$KONTO" ] && ! [[ "$KONTO" =~ ^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$ ]]; then
    echo "Nazwa konta: litery, cyfry, - i _ (np. account-1)." >&2
    exit 1
fi
if [ -n "$KONTO" ]; then
    CEL="$PROFIL/oauth-tokeny/$KONTO"
else
    CEL="$PROFIL/oauth-token"
fi

if [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
    echo "Uruchom jako $USLUGA_UZYTKOWNIK: sudo -u $USLUGA_UZYTKOWNIK $0" >&2
    exit 1
fi

echo "Wklej token OAuth (wynik claude setup-token), a potem naciśnij Enter jeszcze raz:"
wklejone=""
while IFS= read -r -s linia; do
    [ -z "${linia//[[:space:]]/}" ] && [ -n "$wklejone" ] && break
    wklejone+="$linia"
done
echo
# Usunięcie odstępów z zawijania linii i znaczników wklejania terminala.
token="$(printf '%s' "$wklejone" | tr -d '[:space:]' | sed -e 's/\x1b\[20[01]~//g')"
if ! [[ "$token" =~ $WZOR ]]; then
    echo "To nie jest token Claude Code (oczekiwano: sk-ant-oat01-…, otrzymano ${#token} znaków). Nic nie zapisano." >&2
    exit 1
fi
umask 077
mkdir -p "$(dirname "$CEL")"
# Plik tymczasowy zaczyna się kropką: wybór kont (konta.py) pomija takie nazwy.
TYMCZASOWY="$(dirname "$CEL")/.$(basename "$CEL").nowy"
printf '%s\n' "$token" > "$TYMCZASOWY"
mv -f "$TYMCZASOWY" "$CEL"
echo "Zapisano token (${#token} znaków) w $CEL. Sprawdzenie: deploy/nexus-cli.sh doctor --online"
