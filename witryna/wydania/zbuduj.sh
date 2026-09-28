#!/usr/bin/env bash
# Buduje wersję witryny: gotowy, niezmienny katalog wersje/<znacznik> z plikami statycznymi.
#
#   wydania/zbuduj.sh                     — świeży eksport treści portalu z aplikacji Nexus
#   wydania/zbuduj.sh --tresci plik.json  — eksport treści wskazany wprost
#   wydania/zbuduj.sh --migawka           — migawka z repozytorium (tresci/tresci-portalu.json)
#   wydania/zbuduj.sh --bez-bramki        — bez kontroli odnośników (tylko awaryjnie)
#
# Wersja zawiera:
#   strona/            pliki WWW (katalog główny serwera)
#   caddy/witryna.caddy  fragment konfiguracji Caddy: przekierowania 301, adresy bez .html, nagłówki
#   zrodla/            eksport treści portalu użyty w budowie
#   WYDANIE-*          commit, data, treści (suma SHA-256), zmiany niezatwierdzone
# Wypisuje znacznik wersji na standardowe wyjście (ostatni wiersz).

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"

TRESCI=""
MIGAWKA=0
BRAMKA=1
while [ $# -gt 0 ]; do
  case "$1" in
    --tresci) TRESCI="${2:-}"; shift 2 ;;
    --migawka) MIGAWKA=1; shift ;;
    --bez-bramki) BRAMKA=0; shift ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Nieznany argument: $1" >&2; exit 2 ;;
  esac
done

# Wersję czyta serwer WWW, a pisze wyłącznie konto wydań: bez prawa zapisu dla innych.
umask 022
PNPM="${PNPM:-/danaco/programy/bin/pnpm}"
CADDY="${CADDY:-/danaco/programy/bin/caddy}"
# Metadane pakietów półki web-biblioteki: instalacja bez sieci (pnpm-workspace.yaml).
export PNPM_CONFIG_CACHE_DIR="${PNPM_CONFIG_CACHE_DIR_WITRYNA:-/danaco/programy/zasoby/pnpm/cache}"
export ASTRO_TELEMETRY_DISABLED=1

mkdir -p "$WERSJE" "$KORZEN/.logs"
exec 9>"$KORZEN/.logs/.budowa.lock"
flock -n 9 || { echo "Inna budowa wersji już trwa — poczekaj na jej koniec." >&2; exit 1; }

cd "$KORZEN"
ZNACZNIK="$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD 2>/dev/null || echo brak)"
TYMCZASOWY="$WERSJE/$ZNACZNIK.tmp"
DZIENNIK="$KORZEN/.logs/wersja-$ZNACZNIK.log"
KROK="przygotowanie"
powiedz() { KROK="$*"; printf '%s\n' "$*" | tee -a "$DZIENNIK" >&2; }
na_bledzie() {
  local kod=$?
  printf 'przerwano na kroku: %s (kod %d); dziennik: %s\n' "$KROK" "$kod" "$DZIENNIK" >&2
  tail -n 15 "$DZIENNIK" >&2
  rm -rf "${TYMCZASOWY:?}"
}
trap na_bledzie ERR

mkdir -p "$TYMCZASOWY/zrodla" "$TYMCZASOWY/caddy"
powiedz "=== wersja $ZNACZNIK ==="

powiedz "--- treści portalu ---"
EKSPORT="$TYMCZASOWY/zrodla/tresci-portalu.json"
if [ -n "$TRESCI" ]; then
  install -m 0644 "$TRESCI" "$EKSPORT"
  ZRODLO_TRESCI="plik $TRESCI"
elif [ "$MIGAWKA" -eq 1 ]; then
  install -m 0644 "$KORZEN/tresci/tresci-portalu.json" "$EKSPORT"
  ZRODLO_TRESCI="migawka z repozytorium (tresci/tresci-portalu.json)"
else
  bash "$KORZEN/narzedzia/eksport-tresci.sh" "$EKSPORT" >>"$DZIENNIK" 2>&1
  ZRODLO_TRESCI="eksport z aplikacji Nexus (deploy/nexus-cli.sh eksport-tresci-portalu)"
fi

# Bramka cen (Z25 planu SEO): ceny i limity planów witryny = cennik aplikacji. CENNIK_API wskazuje
# inny cennik (np. przedsionek), CENNIK_PLIK — cennik zapisany wcześniej (budowa bez sieci).
powiedz "--- bramka cen ---"
node "$KORZEN/narzedzia/kontrola/cennik.mjs" ${CENNIK_PLIK:+"$CENNIK_PLIK"} 2>&1 | tee -a "$DZIENNIK" >&2

powiedz "--- zależności (bez sieci) ---"
"$PNPM" install --offline --frozen-lockfile >>"$DZIENNIK" 2>&1

powiedz "--- budowa Astro ---"
rm -rf "$KORZEN/dist"
TRESCI_PORTALU="$EKSPORT" node_modules/.bin/astro build >>"$DZIENNIK" 2>&1
cp -a "$KORZEN/dist" "$TYMCZASOWY/strona"

# Bramka SEO: wersja, w której adres z mapy witryny aplikacji nie ma celu (np. brak katalogu
# narzędzi), albo mapa ze stroną „noindex” czy cudzym kanonicznym nie powstaje (audyt SEO
# 28.09.2026, pkt 14 listy kontrolnej publikacji).
powiedz "--- bramka migracji adresów ---"
node "$KORZEN/narzedzia/kontrola/migracja.mjs" "$TYMCZASOWY/strona" 2>&1 | tee -a "$DZIENNIK" >&2

powiedz "--- konfiguracja Caddy ---"
node "$KORZEN/narzedzia/caddy.mjs" "$TYMCZASOWY/caddy/witryna.caddy" >>"$DZIENNIK" 2>&1
if [ -x "$CADDY" ]; then
  # Sama kontrola składni (caddy adapt): bez uruchamiania serwera i bez panelu administracyjnego.
  # Dwa użycia fragmentu: na poziomie bloku (podgląd) i w ostatnim handle obok ścieżek aplikacji
  # (domena po etapie 4).
  SPRAWDZ="$TYMCZASOWY/caddy/.sprawdz.Caddyfile"
  printf '{\n\tadmin off\n\tauto_https off\n}\nhttp://127.0.0.1:1 {\n\timport %s %s\n}\nhttp://127.0.0.1:2 {\n\thandle /api/* {\n\t\trespond 204\n\t}\n\thandle {\n\t\timport %s %s\n\t}\n}\n' \
    "$TYMCZASOWY/caddy/witryna.caddy" "$TYMCZASOWY/strona" "$TYMCZASOWY/caddy/witryna.caddy" "$TYMCZASOWY/strona" > "$SPRAWDZ"
  "$CADDY" adapt --config "$SPRAWDZ" --adapter caddyfile >/dev/null 2>>"$DZIENNIK"
  rm -f "$SPRAWDZ"
fi

if [ "$BRAMKA" -eq 1 ]; then
  powiedz "--- bramka: odnośniki, mapa witryny, przekierowania ---"
  node "$KORZEN/narzedzia/kontrola/odnosniki.mjs" "$TYMCZASOWY/strona" 2>&1 | tee -a "$DZIENNIK" >&2
fi

powiedz "--- opis wersji ---"
git rev-parse HEAD > "$TYMCZASOWY/WYDANIE-COMMIT"
date --iso-8601=seconds > "$TYMCZASOWY/WYDANIE-DATA"
{
  echo "zrodlo: $ZRODLO_TRESCI"
  echo "sha256: $(sha256sum "$EKSPORT" | cut -d' ' -f1)"
  node -e 'const d=require(process.argv[1]); console.log("pozycje: " + Object.entries(d.rodzaje).map(([k,v])=>k+" "+v.length).join(", "))' "$EKSPORT"
} > "$TYMCZASOWY/WYDANIE-TRESCI"
ZMIANY="$(git status --porcelain)"
if [ -n "$ZMIANY" ]; then
  printf '%s\n' "$ZMIANY" > "$TYMCZASOWY/WYDANIE-ZMIANY"
  powiedz "uwaga: drzewo robocze ma niezatwierdzone zmiany (WYDANIE-ZMIANY)"
fi

mv -T "$TYMCZASOWY" "$WERSJE/$ZNACZNIK"
trap - ERR
powiedz "wersja gotowa: $WERSJE/$ZNACZNIK ($(du -sh "$WERSJE/$ZNACZNIK/strona" | cut -f1))"
echo "$ZNACZNIK"
