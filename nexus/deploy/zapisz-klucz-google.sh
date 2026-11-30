#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Zapisuje klucz API Google Cloud dla rozmowy głosowej (google-api-key w katalogu sekretów etapu produkcji,
# /etc/danaco/secrets/danaco-nexus-1.0/nexus/production).
#
# Klucz tworzy właściciel projektu w konsoli Google Cloud: Interfejsy API i usługi →
# Dane logowania → Utwórz dane logowania → Klucz interfejsu API. W projekcie muszą być
# włączone: Cloud Text-to-Speech API i Cloud Speech-to-Text API (klucz warto ograniczyć
# do tych dwóch interfejsów).
# Użycie:  sudo -u <konto usługi> deploy/zapisz-klucz-google.sh   (albo sudo deploy/zapisz-klucz-google.sh,
# gdy katalog sekretów etapu należy do roota)
# Klucz jest wczytywany bez echa i zapisywany z prawami 600 (właściciel: konto usługi).
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_VOICE_GOOGLE_KEY_FILE — plik klucza, ten sam, który czyta aplikacja. sudo czyści
# środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… deploy/zapisz-klucz-google.sh
set -euo pipefail

# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
PLIK="${NEXUS_VOICE_GOOGLE_KEY_FILE:-$(nexus_sekrety_etapu produkcja)/google-api-key}"
WZOR='^AIza[A-Za-z0-9_-]{35}$'

if ! nexus_konto_zapisu "$USLUGA_UZYTKOWNIK"; then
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
printf '%s\n' "$klucz" | nexus_zapisz_sekret "$PLIK" "$USLUGA_UZYTKOWNIK"
echo "Zapisano klucz w $PLIK. Sprawdzenie: deploy/nexus-cli.sh doctor"
