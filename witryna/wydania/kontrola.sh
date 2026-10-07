#!/usr/bin/env bash
# Kontrola wersji witryny: vnu, podglądy PNG, axe, kontrast, przewijanie w poziomie, pa11y i Lighthouse
# na lokalnym podglądzie (127.0.0.1).
#
#   wydania/kontrola.sh [znacznik]        — domyślnie najnowsza wersja
#   KONTROLA_PORT=8962 wydania/kontrola.sh …
#
# Wyniki: $WITRYNA_KONTROLA_DIR/<znacznik>/, domyślnie $TMPDIR/witryna-kontrola (podglady/, axe.json,
# kontrast.json, przelew.json, pa11y/, lighthouse/, podsumowanie.txt). Bramka budowy wersji (vnu, axe,
# język) leży w wersji: wersje/<znacznik>/kontrola.
# Wersja zostaje nietknięta. Chrome i Playwright pracują bez okna (bez DISPLAY); ciężkie kroki idą
# przez wspólną blokadę serwera i z najniższym priorytetem.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
ZNACZNIK="${1:-$(lista_wersji | tail -1)}"
czy_wersja "$ZNACZNIK" || { echo "Nie ma kompletnej wersji $ZNACZNIK." >&2; exit 1; }
PORT="${KONTROLA_PORT:-8962}"
ADRES="http://127.0.0.1:$PORT"
WYNIKI="$KONTROLA/$ZNACZNIK"
BLOKADA_CIEZKA="${CIEZKI_PROCES_LOCK:-/danaco/uzytkownik/admin/tmp/ciezki-proces.lock}"
NODE_BIN="${NODE_BIN:-/danaco/programy/kod/node/bin}"
export TMPDIR="${TMPDIR:-/danaco/uzytkownik/admin/tmp}"
export CHROME_PATH="${CHROME_PATH:-$(readlink -f /danaco/programy/bin/chrome)}"
unset DISPLAY WAYLAND_DISPLAY
ciezki() { flock "$BLOKADA_CIEZKA" nice -n 19 "$@"; }

mkdir -p "$WYNIKI/pa11y" "$WYNIKI/lighthouse"
PODGLAD_TLO=1 bash "$KORZEN/wydania/podglad.sh" "$ZNACZNIK" "$PORT" >/dev/null
trap 'bash "$KORZEN/wydania/podglad.sh" zatrzymaj "$PORT" >/dev/null 2>&1 || true' EXIT
for _ in 1 2 3 4 5 6 7 8 9 10; do curl -fs -o /dev/null "$ADRES/" && break; sleep 0.5; done

echo "--- walidacja HTML (Nu Html Checker) ---" >&2
( cd "$WERSJE/$ZNACZNIK/strona" && find . -name '*.html' -print0 | sort -z | xargs -0 flock "$BLOKADA_CIEZKA" nice -n 19 "${VNU:-/danaco/programy/bin/vnu}" --errors-only --format text ) > "$WYNIKI/vnu.txt" 2>&1 || true
tail -1 "$WYNIKI/vnu.txt" >&2

echo "--- podglądy PNG ---" >&2
ciezki node "$KORZEN/narzedzia/kontrola/podglady.mjs" "$ADRES" "$WYNIKI/podglady" >/dev/null

echo "--- axe ---" >&2
ciezki node "$KORZEN/narzedzia/kontrola/axe.mjs" "$ADRES" "$WYNIKI/axe.json" > "$WYNIKI/axe.txt" || true
tail -1 "$WYNIKI/axe.txt" >&2

echo "--- kontrast tekstu nad zorzą i poświatą (pomiar na pikselach) ---" >&2
ciezki node "$KORZEN/narzedzia/kontrola/kontrast.mjs" "$ADRES" "$WYNIKI/kontrast.json" > "$WYNIKI/kontrast.txt" || true
tail -1 "$WYNIKI/kontrast.txt" >&2

echo "--- przewijanie w poziomie (320, 360 i 390 px) ---" >&2
ciezki node "$KORZEN/narzedzia/kontrola/przelew.mjs" "$ADRES" "$WYNIKI/przelew.json" > "$WYNIKI/przelew.txt" || true
tail -1 "$WYNIKI/przelew.txt" >&2

echo "--- pa11y (HTML CodeSniffer + axe, WCAG2AA) ---" >&2
STRONY_PA11Y="/ /nexus /cennik /kontakt /portal/blog /portal/blog/plany-nexusa /portal/wiedza /portal/dokumentacja/pierwsze-uruchomienie /prywatnosc /regulamin /cookies"
: > "$WYNIKI/pa11y.txt"
for motyw in ciemny jasny; do
  for sciezka in $STRONY_PA11Y; do
    nazwa="$(echo "${sciezka#/}" | tr '/' '_')"; nazwa="${nazwa:-glowna}"
    parametry="?kadry"; [ "$motyw" = jasny ] && parametry="?kadry&jasny"
    ciezki "$NODE_BIN/pa11y" --standard WCAG2AA --runner htmlcs --runner axe --level-cap-when-needs-review warning \
      --include-warnings --reporter json --wait 800 "$ADRES$sciezka$parametry" > "$WYNIKI/pa11y/$nazwa--$motyw.json" 2>/dev/null || true
    # shellcheck disable=SC2016  # kod JavaScript, nie rozwinięcie powłoki
    node -e '
      const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8") || "[]");
      const bledy = d.filter((x) => x.type === "error").length, ostrz = d.filter((x) => x.type === "warning").length;
      console.log(`${process.argv[2].padEnd(7)} ${process.argv[3].padEnd(44)} błędy: ${bledy}  ostrzeżenia: ${ostrz}`);
    ' "$WYNIKI/pa11y/$nazwa--$motyw.json" "$motyw" "$sciezka" >> "$WYNIKI/pa11y.txt"
  done
done
awk '{b+=$4; o+=$6} END {print "pa11y: błędy " b ", ostrzeżenia " o}' "$WYNIKI/pa11y.txt" >&2

echo "--- Lighthouse ---" >&2
lighthouse_raz() {
  local sciezka="$1" profil="$2" nr="$3" nazwa
  nazwa="$(echo "${sciezka#/}" | tr '/' '_')"; nazwa="${nazwa:-glowna}"
  local dodatkowe=()
  [ "$profil" = komputer ] && dodatkowe=(--preset=desktop)
  ciezki "$NODE_BIN/lighthouse" "$ADRES$sciezka" "${dodatkowe[@]}" --quiet --output json \
    --output-path "$WYNIKI/lighthouse/$nazwa--$profil--$nr.json" \
    --only-categories=performance,accessibility,best-practices,seo \
    --chrome-flags="--headless=new --no-sandbox --disable-gpu" >/dev/null 2>&1 || echo "lighthouse: nieudany przebieg $sciezka $profil $nr" >&2
}
for sciezka in / /nexus; do
  for nr in 1 2 3; do lighthouse_raz "$sciezka" telefon "$nr"; done
  lighthouse_raz "$sciezka" komputer 1
done
for sciezka in /cennik /kontakt /portal/blog/plany-nexusa /portal/dokumentacja/pierwsze-uruchomienie /regulamin; do
  lighthouse_raz "$sciezka" telefon 1
  lighthouse_raz "$sciezka" komputer 1
done
node "$KORZEN/narzedzia/kontrola/lighthouse.mjs" "$WYNIKI/lighthouse" "$WYNIKI/lighthouse.json" > "$WYNIKI/lighthouse.txt"
cat "$WYNIKI/lighthouse.txt" >&2

{
  echo "Kontrola wersji $ZNACZNIK — $(date --iso-8601=seconds)"
  echo
  echo "vnu: $(tail -1 "$WYNIKI/vnu.txt")"
  tail -1 "$WYNIKI/axe.txt"
  tail -1 "$WYNIKI/kontrast.txt"
  tail -1 "$WYNIKI/przelew.txt"
  awk '{b+=$4; o+=$6} END {print "pa11y: błędy " b ", ostrzeżenia " o}' "$WYNIKI/pa11y.txt"
  echo
  cat "$WYNIKI/lighthouse.txt"
} > "$WYNIKI/podsumowanie.txt"
echo "wyniki: $WYNIKI" >&2
