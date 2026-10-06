#!/usr/bin/env bash
# Podgląd wersji witryny na 127.0.0.1 — osobnym procesem Caddy z konfiguracją wersji (przekierowania,
# adresy bez .html, 404), bez panelu administracyjnego i bez HTTPS. Nie dotyka usługi danaco-caddy.
#
#   wydania/podglad.sh [znacznik|przedsionek|produkcja] [port]   — domyślnie najnowsza wersja, port 8961
#   PODGLAD_TLO=1 wydania/podglad.sh …                           — w tle; PID w $TMPDIR/witryna-podglad-<port>/caddy.pid
#   wydania/podglad.sh zatrzymaj [port]                         — zatrzymuje podgląd uruchomiony w tle
#
# Formularz kontaktowy w podglądzie nie ma API (/api/portal/kontakt daje 404) — to oczekiwane.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
CO="${1:-}"
PORT="${2:-8961}"
CADDY="${CADDY:-/danaco/programy/bin/caddy}"

KATALOG="${TMPDIR:-/tmp}/witryna-podglad-$PORT"
if [ "$CO" = zatrzymaj ]; then
  [ -f "$KATALOG/caddy.pid" ] || { echo "Nie ma podglądu w tle na porcie $PORT." >&2; exit 1; }
  kill "$(cat "$KATALOG/caddy.pid")" 2>/dev/null || true
  rm -f "$KATALOG/caddy.pid"
  echo "podgląd na porcie $PORT zatrzymany" >&2
  exit 0
fi

case "$CO" in
  "") ZNACZNIK="$(lista_wersji | tail -1)" ;;
  przedsionek) ZNACZNIK="$(znacznik_z "$PRZEDSIONEK")" ;;
  produkcja) ZNACZNIK="$(znacznik_z "$BIEZACA")" ;;
  *) ZNACZNIK="$CO" ;;
esac
if [ -z "$ZNACZNIK" ] || ! czy_wersja "$ZNACZNIK"; then echo "Nie ma kompletnej wersji ${ZNACZNIK:-(brak)}." >&2; exit 1; fi
case "$PORT" in ''|*[!0-9]*) echo "Port musi być liczbą." >&2; exit 2 ;; esac

mkdir -p "$KATALOG"
cat > "$KATALOG/Caddyfile" <<KONIEC
{
	admin off
	auto_https off
	persist_config off
	storage file_system $KATALOG/dane
}
http://127.0.0.1:$PORT {
	import $WERSJE/$ZNACZNIK/caddy/witryna.caddy $WERSJE/$ZNACZNIK/strona
}
KONIEC
export XDG_DATA_HOME="$KATALOG/dane" XDG_CONFIG_HOME="$KATALOG/konfiguracja"
echo "podgląd: $ZNACZNIK → http://127.0.0.1:$PORT/" >&2
if [ "${PODGLAD_TLO:-0}" = "1" ]; then
  [ ! -f "$KATALOG/caddy.pid" ] || kill "$(cat "$KATALOG/caddy.pid")" 2>/dev/null || true
  nohup "$CADDY" run --config "$KATALOG/Caddyfile" --adapter caddyfile >"$KATALOG/caddy.log" 2>&1 &
  echo $! > "$KATALOG/caddy.pid"
  cat "$KATALOG/caddy.pid"
else
  exec "$CADDY" run --config "$KATALOG/Caddyfile" --adapter caddyfile
fi
