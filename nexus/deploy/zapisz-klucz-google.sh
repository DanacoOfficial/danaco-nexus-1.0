#!/usr/bin/env bash
# Zapisuje klucz API Google Cloud dla rozmowy głosowej (konfiguracja/google-api-key produkcji).
#
# Klucz tworzy właściciel projektu w konsoli Google Cloud: Interfejsy API i usługi →
# Dane logowania → Utwórz dane logowania → Klucz interfejsu API. W projekcie muszą być
# włączone: Cloud Text-to-Speech API i Cloud Speech-to-Text API (klucz warto ograniczyć
# do tych dwóch interfejsów).
# Użycie:  sudo -u <konto usługi> deploy/zapisz-klucz-google.sh
# Klucz jest wczytywany bez echa i zapisywany z prawami 600 (tylko konto usługi).
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_VOICE_GOOGLE_KEY_FILE — plik klucza, ten sam, który czyta aplikacja. sudo czyści
# środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-klucz-google.sh
set -euo pipefail

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
PLIK="${NEXUS_VOICE_GOOGLE_KEY_FILE:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/google-api-key}"
WZOR='^AIza[A-Za-z0-9_-]{35}$'

if [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
    echo "Uruchom jako $USLUGA_UZYTKOWNIK: sudo -u $USLUGA_UZYTKOWNIK $0" >&2
    exit 1
fi

read -r -s -p "Klucz API Google Cloud (AIza…): " klucz
echo
klucz="$(printf '%s' "$klucz" | tr -d '[:space:]')"
if ! [[ "$klucz" =~ $WZOR ]]; then
    echo "To nie wygląda na klucz API Google (oczekiwano: AIza… – 39 znaków). Nic nie zapisano." >&2
    exit 1
fi
umask 077
printf '%s\n' "$klucz" > "$PLIK.nowy"
mv -f "$PLIK.nowy" "$PLIK"
echo "Zapisano klucz w $PLIK. Sprawdzenie: deploy/nexus-cli.sh doctor"
