#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Zapisuje klucz API Semantic Scholar dla modułu Research (semantic-scholar-key w katalogu sekretów etapu
# produkcji, /etc/danaco/secrets/danaco-nexus-1.0/nexus/production).
#
# Klucz jest opcjonalny: bez niego wyszukiwanie prac działa, ale Semantic Scholar ma wtedy
# wspólny, niski limit zapytań (częste odpowiedzi „limit zapytań”). Klucz przyznaje
# Semantic Scholar po wypełnieniu formularza: https://www.semanticscholar.org/product/api
# Użycie:  sudo -u <konto usługi> deploy/zapisz-klucz-semantic-scholar.sh   (albo przez sudo jako root,
# gdy katalog sekretów etapu należy do roota)
# Klucz jest wczytywany bez echa i zapisywany z prawami 600 (właściciel: konto usługi).
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE — plik klucza, ten sam, który czyta aplikacja.
# sudo czyści środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… <skrypt>
set -euo pipefail

# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
PLIK="${NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE:-$(nexus_sekrety_etapu produkcja)/semantic-scholar-key}"
WZOR='^[A-Za-z0-9]{20,64}$'

if ! nexus_konto_zapisu "$USLUGA_UZYTKOWNIK"; then
    echo "Uruchom jako $USLUGA_UZYTKOWNIK: sudo -u $USLUGA_UZYTKOWNIK $0" >&2
    exit 1
fi

read -r -s -p "Klucz API Semantic Scholar: " klucz
echo
klucz="$(printf '%s' "$klucz" | tr -d '[:space:]')"
if ! [[ "$klucz" =~ $WZOR ]]; then
    echo "To nie wygląda na klucz API Semantic Scholar (litery i cyfry, 20–64 znaki). Nic nie zapisano." >&2
    exit 1
fi
printf '%s\n' "$klucz" | nexus_zapisz_sekret "$PLIK" "$USLUGA_UZYTKOWNIK"
echo "Zapisano klucz w $PLIK. Narzędzia scholar_search i scholar_paper użyją go przy kolejnym zadaniu."
