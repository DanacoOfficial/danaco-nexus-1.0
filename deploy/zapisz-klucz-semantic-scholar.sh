#!/usr/bin/env bash
# Zapisuje klucz API Semantic Scholar dla modułu Research (konfiguracja/semantic-scholar-key produkcji).
#
# Klucz jest opcjonalny: bez niego wyszukiwanie prac działa, ale Semantic Scholar ma wtedy
# wspólny, niski limit zapytań (częste odpowiedzi „limit zapytań”). Klucz przyznaje
# Semantic Scholar po wypełnieniu formularza: https://www.semanticscholar.org/product/api
# Użycie:  sudo -u <konto usługi> deploy/zapisz-klucz-semantic-scholar.sh
# Klucz jest wczytywany bez echa i zapisywany z prawami 600 (tylko konto usługi).
# Parametry instalacji (opcjonalne; domyślnie produkcja ns341156): NEXUS_USLUGA_UZYTKOWNIK — konto
# usługi, NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE — plik klucza, ten sam, który czyta aplikacja.
# sudo czyści środowisko, więc podaje się je przez env:  sudo -u <konto> env NEXUS_…=… <skrypt>
set -euo pipefail

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
PLIK="${NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE:-/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/semantic-scholar-key}"
WZOR='^[A-Za-z0-9]{20,64}$'

if [ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]; then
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
umask 077
printf '%s\n' "$klucz" > "$PLIK.nowy"
mv -f "$PLIK.nowy" "$PLIK"
echo "Zapisano klucz w $PLIK. Narzędzia scholar_search i scholar_paper użyją go przy kolejnym zadaniu."
