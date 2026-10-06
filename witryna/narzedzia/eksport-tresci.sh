#!/usr/bin/env bash
# Pobiera z aplikacji Nexus opublikowane treści portalu (blog, wiedza, dokumentacja, strony) do pliku JSON.
#
#   narzedzia/eksport-tresci.sh [plik.json]      — domyślnie tresci/tresci-portalu.json
#
# Eksport wykonuje aplikacja (deploy/nexus-cli.sh eksport-tresci-portalu) na koncie usługi i wersji
# produkcji — polecenie tylko czyta bazę. Witryna nie łączy się z bazą ani z API aplikacji w czasie
# działania: treści trafiają do niej wyłącznie tym plikiem, przy budowie.
#
# Parametry instalacji (domyślnie układ ns341156):
#   NEXUS_REPOZYTORIUM   repozytorium aplikacji z deploy/nexus-cli.sh
#   NEXUS_APLIKACJA_DIR  katalog aplikacji (produkcja/biezaca, produkcja/konfiguracja, produkcja/dane)
#   NEXUS_USLUGA_UZYTKOWNIK  konto usługi aplikacji
set -euo pipefail

KORZEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CEL="${1:-$KORZEN/tresci/tresci-portalu.json}"
REPO="${NEXUS_REPOZYTORIUM:-/danaco-projects/danaco-nexus-1.0/nexus/kod}"
APLIKACJA="${NEXUS_APLIKACJA_DIR:-/danaco-projects/danaco-nexus-1.0/nexus}"

[ -x "$REPO/deploy/nexus-cli.sh" ] || { echo "Nie ma $REPO/deploy/nexus-cli.sh (NEXUS_REPOZYTORIUM)." >&2; exit 1; }

TYMCZASOWY="$(mktemp "${CEL}.XXXXXX")"
trap 'rm -f "$TYMCZASOWY"' EXIT

# Wynik idzie na standardowe wyjście, więc plik zapisuje to konto, a nie konto usługi.
( cd "$REPO" && \
  NEXUS_USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}" \
  NEXUS_PRODUKCJA_WERSJA="$APLIKACJA/produkcja/biezaca" \
  NEXUS_PRODUKCJA_KONFIGURACJA="$APLIKACJA/produkcja/konfiguracja/nexus.env:$APLIKACJA/produkcja/konfiguracja/produkcja.env" \
  NEXUS_PRODUKCJA_DOM="$APLIKACJA/produkcja/dane" \
  deploy/nexus-cli.sh eksport-tresci-portalu ) > "$TYMCZASOWY"

# Kontrola kształtu przed podmianą pliku: wersja formatu i rodzaje treści.
node -e '
  const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  if (d.wersja !== 1) throw new Error("Nieznana wersja eksportu: " + d.wersja);
  for (const r of ["blog", "wiedza", "dokumentacja", "strona"]) if (!Array.isArray(d.rodzaje?.[r])) throw new Error("Brak rodzaju " + r);
  console.log(Object.entries(d.rodzaje).map(([k, v]) => k + " " + v.length).join(", "));
' "$TYMCZASOWY"
chmod 0644 "$TYMCZASOWY"
mv "$TYMCZASOWY" "$CEL"
trap - EXIT
echo "Eksport treści portalu: $CEL"
