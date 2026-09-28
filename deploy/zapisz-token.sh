#!/usr/bin/env bash
# Zapisuje token OAuth Claude Code CLI w profilu projektu (dane/claude-profil/oauth-token).
#
# Token tworzy właściciel konta poleceniem:  claude setup-token
# Następnie:  sudo -u <konto usługi> deploy/zapisz-token.sh
# Token można wkleić w całości, także zawinięty w kilka linii (tak wyświetla go
# setup-token); wklejanie kończy pusta linia (Enter). Znaki nie są wyświetlane.
# Zapisywany jest wyłącznie poprawny token (sk-ant-oat01-…) z prawami 600.
# Parametry instalacji (opcjonalne; domyślnie obecny serwer): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_CLAUDE_PROFILE_DIR — profil CLI, ten sam, który czyta aplikacja. sudo czyści
# środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-token.sh
set -euo pipefail

PROJEKT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-serwis}"
PROFIL="${NEXUS_CLAUDE_PROFILE_DIR:-$PROJEKT/dane/claude-profil}"
WZOR='^sk-ant-oat01-[A-Za-z0-9_-]{60,}$'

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
mkdir -p "$PROFIL"
printf '%s\n' "$token" > "$PROFIL/oauth-token.nowy"
mv -f "$PROFIL/oauth-token.nowy" "$PROFIL/oauth-token"
echo "Zapisano token (${#token} znaków) w $PROFIL/oauth-token. Sprawdzenie: deploy/nexus-cli.sh doctor --online"
