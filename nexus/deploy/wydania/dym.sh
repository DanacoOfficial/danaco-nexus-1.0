#!/usr/bin/env bash
# Test dymny etapu po przeładowaniu: czy wersja naprawdę działa, zanim promocja się skończy (Z47).
#
#   deploy/wydania/dym.sh przedsionek|produkcja
#
# Do DYM_LIMIT_S sekund (domyślnie 60) czeka, aż obie jednostki etapu będą aktywne, a
# GET /api/health odpowie 200 ze statusem „ok”. Potem strona główna (200 i HTML) oraz — gdy jest
# plik konta testowego — logowanie i GET /api/auth/me. Żaden krok nie uruchamia zadania agenta:
# test nie zużywa kredytów ani limitu silnika.
#
# Konto testowe: plik NEXUS_DYM_KONTO (domyślnie <etap>/konfiguracja/dym-konto.env w
# NEXUS_APLIKACJA_DIR) z wierszami NEXUS_DYM_LOGIN=… i NEXUS_DYM_HASLO=…, prawa 600 (inaczej
# odmowa — hasło nie może być czytelne dla innych). Brak pliku na produkcji to błąd testu (bez logowania
# test przepuszcza wersję z zepsutym logowaniem, sesjami albo bazą); w przedsionku — ostrzeżenie.
# NEXUS_DYM_KONTO_WYMAGANE=1|0 zmienia to dla etapu.
# Hasło nie trafia do argumentów procesów ani do dziennika; ciasteczko sesji też nie.
#
# NEXUS_DYM_ADRES zmienia adres etapu (domyślnie http://127.0.0.1:8930 produkcja, :8950 przedsionek).
# Wynik: wiersze „dym: …” na standardowe wyjście; kod 0 — działa, 1 — nie działa, 2 — zły argument.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"

ETAP="${1:-}"
case "$ETAP" in
  produkcja)
    ADRES="${NEXUS_DYM_ADRES:-http://127.0.0.1:8930}"
    JEDNOSTKI=(danaco-nexus-api.service danaco-nexus-worker.service)
    ;;
  przedsionek)
    ADRES="${NEXUS_DYM_ADRES:-http://127.0.0.1:8950}"
    JEDNOSTKI=(danaco-nexus-przedsionek.service danaco-nexus-worker-przedsionek.service)
    ;;
  *) echo "Podaj etap: przedsionek albo produkcja." >&2; exit 2 ;;
esac
KONTO="${NEXUS_DYM_KONTO:-${APLIKACJA:+$APLIKACJA/$ETAP/konfiguracja/dym-konto.env}}"
LIMIT="${DYM_LIMIT_S:-60}"

ROBOCZY="$(mktemp -d)"
trap 'rm -rf "$ROBOCZY"' EXIT
chmod 700 "$ROBOCZY"

# Kod HTTP odpowiedzi; treść w $ROBOCZY/odpowiedz. Dodatkowe argumenty idą do curl.
zapytaj() {
  local adres="$1"
  shift
  curl -sS --max-time 10 -o "$ROBOCZY/odpowiedz" -w '%{http_code}' "$@" "$adres" 2>/dev/null || true
}

BLEDY=0
zle() { echo "dym: $*"; BLEDY=$((BLEDY + 1)); }

# 1. Jednostki i punkt zdrowia — do skutku albo do limitu czasu.
KONIEC=$((SECONDS + LIMIT))
while :; do
  NIEAKTYWNE=()
  for jednostka in "${JEDNOSTKI[@]}"; do
    systemctl is-active --quiet "$jednostka" || NIEAKTYWNE+=("$jednostka")
  done
  KOD_ZDROWIA="$(zapytaj "$ADRES/api/health")"
  if [ ${#NIEAKTYWNE[@]} -eq 0 ] && [ "$KOD_ZDROWIA" = 200 ] \
      && grep -q '"status": *"ok"' "$ROBOCZY/odpowiedz" 2>/dev/null; then
    break
  fi
  if [ "$SECONDS" -ge "$KONIEC" ]; then
    break
  fi
  sleep 2
done
if [ ${#NIEAKTYWNE[@]} -gt 0 ]; then
  zle "jednostki nieaktywne po ${LIMIT} s: ${NIEAKTYWNE[*]}"
else
  echo "dym: jednostki aktywne: ${JEDNOSTKI[*]}"
fi
if [ "$KOD_ZDROWIA" = 200 ] && grep -q '"status": *"ok"' "$ROBOCZY/odpowiedz" 2>/dev/null; then
  echo "dym: $ADRES/api/health — 200, status ok"
else
  zle "$ADRES/api/health — ${KOD_ZDROWIA:-brak odpowiedzi} (oczekiwane 200 i status ok)"
fi

# 2. Strona główna: HTML, nie błąd serwera ani pusta odpowiedź.
KOD="$(zapytaj "$ADRES/")"
if [ "$KOD" = 200 ] && grep -qi '<html' "$ROBOCZY/odpowiedz" 2>/dev/null; then
  echo "dym: $ADRES/ — 200, HTML"
else
  zle "$ADRES/ — ${KOD:-brak odpowiedzi} (oczekiwane 200 i HTML)"
fi

# 3. Logowanie konta testowego i sesja (bez zadań agenta).
case "$ETAP" in
  produkcja) KONTO_WYMAGANE="${NEXUS_DYM_KONTO_WYMAGANE:-1}" ;;
  *) KONTO_WYMAGANE="${NEXUS_DYM_KONTO_WYMAGANE:-0}" ;;
esac
if [ -z "$KONTO" ] || [ ! -e "$KONTO" ]; then
  if [ "$KONTO_WYMAGANE" = 1 ]; then
    zle "brak pliku konta testowego (${KONTO:-NEXUS_DYM_KONTO}) — logowanie i /api/auth/me niesprawdzone"
  else
    echo "dym: UWAGA — brak pliku konta testowego (${KONTO:-NEXUS_DYM_KONTO}); logowanie pominięte"
  fi
elif [ "$(stat -c '%a' "$KONTO")" != 600 ]; then
  zle "plik konta $KONTO ma prawa $(stat -c '%a' "$KONTO"), a musi mieć 600 — nie używam go"
else
  LOGIN="$(sed -n 's/^NEXUS_DYM_LOGIN=//p' "$KONTO" | tail -n 1)"
  HASLO="$(sed -n 's/^NEXUS_DYM_HASLO=//p' "$KONTO" | tail -n 1)"
  # Ciało żądania ze zmiennych środowiska (nie z argumentów jq ani curl — te widać w ps).
  NEXUS_DYM_LOGIN="$LOGIN" NEXUS_DYM_HASLO="$HASLO" \
    jq -n '{username: env.NEXUS_DYM_LOGIN, password: env.NEXUS_DYM_HASLO}' > "$ROBOCZY/logowanie.json"
  unset HASLO
  KOD="$(zapytaj "$ADRES/api/auth/login" -X POST -H 'content-type: application/json' \
    -H 'x-nexus-request: 1' --data-binary @"$ROBOCZY/logowanie.json" -D "$ROBOCZY/naglowki")"
  rm -f "$ROBOCZY/logowanie.json"
  # Ciasteczko przekazujemy nagłówkiem z pliku: silnik ciasteczek curl nie odeśle ciasteczka
  # z atrybutem Secure na http://127.0.0.1, a wartość sesji nie może trafić do argumentów.
  CIASTKA="$(sed -n 's/^[Ss]et-[Cc]ookie: *\([^;]*\).*/\1/p' "$ROBOCZY/naglowki" 2>/dev/null | paste -sd';' - || true)"
  printf 'Cookie: %s\n' "$CIASTKA" > "$ROBOCZY/ciasteczko"
  unset CIASTKA
  if [ "$KOD" = 200 ]; then
    KOD_SESJI="$(zapytaj "$ADRES/api/auth/me" -H @"$ROBOCZY/ciasteczko")"
    if [ "$KOD_SESJI" = 200 ]; then
      echo "dym: logowanie konta testowego i /api/auth/me — 200"
    else
      zle "po zalogowaniu /api/auth/me — ${KOD_SESJI:-brak odpowiedzi} (oczekiwane 200)"
    fi
    zapytaj "$ADRES/api/auth/logout" -X POST -H 'x-nexus-request: 1' -H @"$ROBOCZY/ciasteczko" >/dev/null
  else
    zle "logowanie konta testowego — ${KOD:-brak odpowiedzi} (oczekiwane 200)"
  fi
fi

if [ "$BLEDY" -gt 0 ]; then
  echo "dym: $ETAP NIE DZIAŁA ($BLEDY)"
  exit 1
fi
echo "dym: $ETAP działa"
