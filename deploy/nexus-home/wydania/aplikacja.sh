# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash disable=SC2153,SC2034
# Haki wydań Nexus Home dla wspólnych skryptów repozytorium głównego
# (repozytorium/wydania, konfiguracja deploy/server-release/nexus-home.conf, opis haków w wydania/README.md).
#
# Plik tylko definiuje funkcje: wczytują go build.sh i build-copy.sh z drzewa budowy oraz
# promote.sh, rollback.sh i smoke-test.sh z wersji, na której działają. Zmienne i funkcje wspólnych
# skryptów: KORZEN_KODU, KATALOG_APLIKACJI, WERSJE, BIEZACA, PRZEDSIONEK, DZIENNIK, BEZ_KONTROLI,
# TYMCZASOWE, SPRZATANIE, ETAP, DZIENNIK_PROMOCJI, powiedz, mow. Opis wdrożenia: deploy/wdrozenie.md.

# Programy kontroli i składu wersji. Kontrola pełna nie pomija kroku z braku programu: wersja z niepełną
# kontrolą nie mogłaby nosić znacznika kontrola=pelna.
sprawdz_parametry_aplikacji() {
  local brak=() program
  local potrzebne=(uv)
  if [ "$BEZ_KONTROLI" != --bez-kontroli ]; then
    potrzebne+=(danaco-quality-check shellcheck shfmt html-validate lychee pa11y caddy curl python3)
  fi
  for program in "${potrzebne[@]}"; do
    command -v "$program" >/dev/null 2>&1 || brak+=("$program")
  done
  [ -x "$KORZEN_KODU/.venv/bin/python" ] || brak+=("$KORZEN_KODU/.venv/bin/python (KOPIA_PODPIETE)")
  if [ ${#brak[@]} -gt 0 ]; then
    echo "Brak programów potrzebnych do budowy Nexus Home: ${brak[*]}" >&2
    exit 2
  fi
}

# Dostępność stron (WCAG 2 AA, silniki htmlcs i axe) na stronie serwowanej tak jak na serwerze:
# Caddy z try_files i nagłówkiem CSP, na wolnym porcie pętli zwrotnej. Strona konta bez zaplecza
# pokazuje stan błędu połączenia — to też stan, który musi być dostępny.
sprawdz_dostepnosc_strony() {
  local robocze port pid plik adres kod=0 proba
  robocze="$(mktemp -d)"
  TYMCZASOWE+=("$robocze")
  port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
  cat >"$robocze/Caddyfile" <<CADDY
{
	admin off
	auto_https off
	persist_config off
}
http://127.0.0.1:$port {
	bind 127.0.0.1
	root * $KORZEN_KODU/strona
	header Content-Security-Policy "default-src 'self'"
	try_files {path} {path}.html {path}/index.html
	file_server
}
CADDY
  XDG_CONFIG_HOME="$robocze" XDG_DATA_HOME="$robocze" \
    caddy run --config "$robocze/Caddyfile" --adapter caddyfile >"$robocze/caddy.log" 2>&1 &
  pid=$!
  SPRZATANIE+=("kill $pid 2>/dev/null")
  for proba in $(seq 1 50); do
    if curl -fsS -o /dev/null "http://127.0.0.1:$port/" 2>/dev/null; then break; fi
    if [ "$proba" -eq 50 ]; then
      cat "$robocze/caddy.log" >>"$DZIENNIK"
      kill "$pid" 2>/dev/null || true
      powiedz "BŁĄD: Caddy ze stroną nie odpowiada na 127.0.0.1:$port"
      return 1
    fi
    sleep 0.2
  done
  for plik in "$KORZEN_KODU"/strona/*.html "$KORZEN_KODU"/strona/*/*.html; do
    [ -f "$plik" ] || continue
    adres="${plik#"$KORZEN_KODU"/strona}"
    adres="${adres%.html}"
    [ "$adres" != /index ] || adres=/
    printf 'pa11y %s\n' "$adres" >>"$DZIENNIK"
    pa11y "http://127.0.0.1:$port$adres" --standard WCAG2AA --runner htmlcs --runner axe \
      >>"$DZIENNIK" 2>&1 || kod=1
  done
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  if [ "$kod" -ne 0 ]; then powiedz "BŁĄD: pa11y zgłosił naruszenia dostępności (dziennik: $DZIENNIK)"; fi
  return "$kod"
}

# Kontrola: zaplecze (danaco-quality-check w trybie pełnym), skrypty wdrożenia, strona (poprawność HTML,
# odnośniki, dostępność). Testy biegną w .venv drzewa głównego (KOPIA_PODPIETE), w którym pakiet
# nexus_home jest zainstalowany edytowalnie z drzewa głównego — czyli z gałęzi, na której akurat stoi.
# PYTHONPATH stawia przed nim pakiet z drzewa budowy, a krok niżej sprawdza, że testy widzą właśnie jego.
zbuduj_aplikacji() {
  if [ "$BEZ_KONTROLI" = --bez-kontroli ]; then return 0; fi
  local python="$KORZEN_KODU/.venv/bin/python" pakiet

  powiedz "--- pakiet nexus_home z drzewa budowy ---"
  pakiet="$(cd / && PYTHONPATH="$KORZEN_KODU/backend" "$python" -c \
    'import os, nexus_home; print(os.path.dirname(os.path.dirname(os.path.realpath(nexus_home.__file__))))')"
  if [ "$pakiet" != "$KORZEN_KODU/backend" ]; then
    powiedz "BŁĄD: testy widziałyby nexus_home z $pakiet zamiast z $KORZEN_KODU/backend"
    exit 1
  fi

  # Warianty PostgreSQL testów (migracje obu baz, przeniesienie danych, wyścigi płatności) biegną na stałym
  # klastrze testów (deploy/test-postgres.sh, decyzja D22); bez niego kontrola nie byłaby pełna.
  : "${NEXUS_HOME_TEST_POSTGRES_URL:=$("$KORZEN_KODU/deploy/test-postgres.sh" adres)}"
  export NEXUS_HOME_TEST_POSTGRES_URL
  powiedz "--- klaster testowy PostgreSQL ($NEXUS_HOME_TEST_POSTGRES_URL) ---"
  if ! (cd / && "$python" -c '
import asyncio, os
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

async def sprawdz():
    engine = create_async_engine(os.environ["NEXUS_HOME_TEST_POSTGRES_URL"])
    async with engine.connect() as polaczenie:
        await polaczenie.execute(text("SELECT 1"))
    await engine.dispose()

asyncio.run(sprawdz())') >>"$DZIENNIK" 2>&1; then
    powiedz "BŁĄD: klaster testowy PostgreSQL nie odpowiada (stan: deploy/test-postgres.sh stan)"
    exit 1
  fi

  powiedz "--- kontrola jakości zaplecza (danaco-quality-check backend --full) ---"
  QUALITY_CHECK_PYTHON="$python" PYTHONPATH="$KORZEN_KODU/backend" danaco-quality-check "$KORZEN_KODU/backend" --full >>"$DZIENNIK" 2>&1

  powiedz "--- skrypty wdrożenia (shellcheck, shfmt) ---"
  find deploy -name '*.sh' -print0 | xargs -0 -r shellcheck -x >>"$DZIENNIK" 2>&1
  find deploy -name '*.sh' -print0 | xargs -0 -r shfmt -i 2 -ci -d >>"$DZIENNIK" 2>&1

  powiedz "--- strona: poprawność HTML (html-validate) ---"
  html-validate strona >>"$DZIENNIK" 2>&1

  # Adres /konto to plik konto.html, a obok leży katalog konto/ (podstrony panelu): Caddy wybiera plik
  # (try_files {path} {path}.html), lychee — katalog, więc kierujemy go na plik tak jak robi to Caddy.
  powiedz "--- strona: odnośniki lokalne i kotwice (lychee --offline) ---"
  lychee --no-progress --offline --root-dir "$KORZEN_KODU/strona" --include-fragments \
    --fallback-extensions html --index-files index.html \
    --remap "^(file://$KORZEN_KODU/strona/konto)(#.*)?\$ \$1.html\$2" \
    'strona/**/*.html' >>"$DZIENNIK" 2>&1

  powiedz "--- strona: dostępność WCAG 2 AA (pa11y, htmlcs i axe) ---"
  sprawdz_dostepnosc_strony

  RODZAJ_KONTROLI=pelna
}

# Skład wersji w katalogu $1: kod zaplecza z blokadą zależności, strona, skrypty wdrożenia
# i dokumentacja oraz własne środowisko Pythona z blokady. Usługa uruchamia .venv/bin/uvicorn
# wersji, a Caddy serwuje strona/ wersji — cofnięcie wraca do kodu, zależności i strony naraz.
artefakt_aplikacji() {
  local wersja="$1" uv pakiet
  uv="$(command -v uv)"
  tar -cf - \
    --exclude='__pycache__' --exclude='*.pyc' --exclude='*.egg-info' --exclude='*.env' \
    README.md backend/nexus_home backend/pyproject.toml backend/uv.lock strona deploy dokumentacja |
    tar -xf - -C "$wersja"

  powiedz "--- środowisko Pythona wersji (z blokady backend/uv.lock) ---"
  # --relocatable, bo katalog powstaje jako <znacznik>.tmp; wersje zależności z zatwierdzonej
  # blokady z sumami skrótu, a sam pakiet osobno i bez zależności (skrótu nie ma). Pakiet buduje się
  # z kopii, bo setuptools zostawia w źródle build/ i *.egg-info.
  pakiet="$(mktemp -d)"
  TYMCZASOWE+=("$pakiet" "$pakiet.wymagania")
  cp -a "$wersja/backend/." "$pakiet/"
  {
    (cd backend && "$uv" lock --check >&2 &&
      "$uv" export --frozen --no-dev --no-emit-project --format requirements-txt) >"$pakiet.wymagania"
    "$uv" venv --relocatable --python "$KORZEN_KODU/.venv/bin/python" "$wersja/.venv"
    "$uv" pip install --python "$wersja/.venv/bin/python" --compile-bytecode \
      --require-hashes -r "$pakiet.wymagania"
    "$uv" pip install --python "$wersja/.venv/bin/python" --compile-bytecode --no-deps "$pakiet"
    "$uv" pip check --python "$wersja/.venv/bin/python"
  } >>"$DZIENNIK" 2>&1
  rm -rf "$pakiet" "$pakiet.wymagania"
  if [ ! -x "$wersja/.venv/bin/uvicorn" ] || [ ! -x "$wersja/.venv/bin/nexus-home-cli" ]; then
    powiedz "BŁĄD: w środowisku wersji brak uvicorn albo nexus-home-cli"
    exit 1
  fi
}

# Etap musi być zainstalowany (deploy/install-stage.sh): konfiguracja etapu, sekrety 0600,
# a wersja musi mieć środowisko z poleceniem usługi.
kontrole_etapu_aplikacji() {
  local konfiguracja prawa
  konfiguracja="$(sekrety_etapu "$ETAP")"
  if [ ! -f "$konfiguracja/nexus-home.env" ]; then
    mow "ODMOWA: etap $ETAP Nexus Home nie jest zainstalowany (brak $konfiguracja/nexus-home.env) — $WERSJE/$1/deploy/install-stage.sh $ETAP"
    exit 1
  fi
  if [ -f "$konfiguracja/secrets.env" ]; then
    prawa="$(stat -c '%a' "$konfiguracja/secrets.env")"
    if [ "$prawa" != 600 ]; then
      mow "ODMOWA: $konfiguracja/secrets.env ma prawa $prawa, a musi mieć 600"
      exit 1
    fi
  fi
  if [ ! -x "$WERSJE/$1/.venv/bin/uvicorn" ]; then
    mow "ODMOWA: wersja $1 nie ma .venv/bin/uvicorn — zbuduj ją ponownie"
    exit 1
  fi
  # Staging: migracja bazy kodem nowej wersji przed przestawieniem dowiązania i restartem jednostki
  # (proces usługi tylko sprawdza rewizję schematu). Produkcję migruje przed_przelaczeniem_aplikacji.
  if [ "$ETAP" = przedsionek ]; then
    migruj_schemat_aplikacji przedsionek "$1"
  fi
}

# Migracja Alembic (nexus-home-cli schemat --migruj) kodem wersji ZNACZNIK na etapie ETAP; błąd zostawia
# etap na dotychczasowej wersji. NEXUS_HOME_WYDANIE_SCHEMAT=0 pomija krok (baza zmigrowana ręcznie).
migruj_schemat_aplikacji() {
  local etap="$1" wersja="$WERSJE/$2"
  if [ "${NEXUS_HOME_WYDANIE_SCHEMAT:-1}" = 0 ]; then
    mow "schemat bazy: pominięty (NEXUS_HOME_WYDANIE_SCHEMAT=0)"
    return 0
  fi
  mow "--- schemat bazy $etap (nexus-home-cli schemat --migruj kodem wersji $2) ---"
  local aplikacja=()
  [ -z "$KATALOG_APLIKACJI" ] || aplikacja=(--aplikacja "$KATALOG_APLIKACJI")
  if ! NEXUS_HOME_PROJEKT_DIR="$KATALOG_PROJEKTU" bash "$wersja/deploy/nexus-home-cli.sh" "$etap" \
    "${aplikacja[@]}" --wersja "$wersja" schemat --migruj >>"$DZIENNIK_PROMOCJI" 2>&1; then
    mow "ODMOWA: migracja schematu $etap nie powiodła się — etap zostaje na dotychczasowej wersji (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
}

# Schemat bazy produkcji kodem nowej wersji, zanim ta wersja obsłuży ruch produkcji.
przed_przelaczeniem_aplikacji() {
  migruj_schemat_aplikacji produkcja "$1"
}

# Test dymny Nexus Home po aktywnych jednostkach. Zdrowie zaplecza: GET /api/konto/stan (czeka do
# DYM_LIMIT_S; proces wstaje dopiero po połączeniu z bazą i uzgodnieniu schematu), odkrywanie OIDC
# z wystawcą z konfiguracji etapu, JWKS z co najmniej jednym kluczem, strona główna wersji (plik,
# a z NEXUS_HOME_SMOKE_SITE_URL — przez serwer Caddy), a gdy jest plik konta testowego — logowanie
# i GET /api/konto/ja. Żaden krok nie zmienia danych poza sesją konta testowego.
#
# NEXUS_HOME_SMOKE_URL zmienia adres zaplecza (domyślnie http://127.0.0.1:8920 produkcja, :8921
# przedsionek). Konto testowe: smoke-account.env w plikach *.env etapu (NEXUS_HOME_SMOKE_ACCOUNT) z wierszami
# NEXUS_SMOKE_LOGIN=<adres e-mail konta> i NEXUS_SMOKE_PASSWORD=…, prawa 600; brak pliku na produkcji to błąd,
# w przedsionku ostrzeżenie (NEXUS_HOME_SMOKE_ACCOUNT_REQUIRED=1|0 zmienia to dla etapu).
dym_aplikacji() {
  local etap="$1" adres konfiguracja konto konto_wymagane wskazanie wystawca roboczy kod bledy=0 koniec
  local login haslo ciastka
  case "$etap" in
    produkcja)
      adres="${NEXUS_HOME_SMOKE_URL:-http://127.0.0.1:8920}"
      konto_wymagane="${NEXUS_HOME_SMOKE_ACCOUNT_REQUIRED:-1}"
      wskazanie="$BIEZACA"
      ;;
    *)
      adres="${NEXUS_HOME_SMOKE_URL:-http://127.0.0.1:8921}"
      konto_wymagane="${NEXUS_HOME_SMOKE_ACCOUNT_REQUIRED:-0}"
      wskazanie="$PRZEDSIONEK"
      ;;
  esac
  konfiguracja="$(sekrety_etapu "$etap")"
  konto="${NEXUS_HOME_SMOKE_ACCOUNT:-$konfiguracja/smoke-account.env}"
  roboczy="$(mktemp -d)"
  chmod 700 "$roboczy"
  # Kod HTTP odpowiedzi; treść w $roboczy/odpowiedz. Dodatkowe argumenty idą do curl.
  zapytaj() {
    local cel="$1"
    shift
    curl -sS --max-time 10 -o "$roboczy/odpowiedz" -w '%{http_code}' "$@" "$cel" 2>/dev/null || true
  }
  zle() {
    echo "dym: $*"
    bledy=$((bledy + 1))
  }

  koniec=$((SECONDS + ${DYM_LIMIT_S:-60}))
  while :; do
    kod="$(zapytaj "$adres/api/konto/stan")"
    if [ "$kod" = 200 ] && jq -e 'has("registration_open")' "$roboczy/odpowiedz" >/dev/null 2>&1; then break; fi
    if [ "$SECONDS" -ge "$koniec" ]; then break; fi
    sleep 2
  done
  if [ "$kod" = 200 ] && jq -e 'has("registration_open")' "$roboczy/odpowiedz" >/dev/null 2>&1; then
    echo "dym: $adres/api/konto/stan — 200"
  else
    zle "$adres/api/konto/stan — ${kod:-brak odpowiedzi} (oczekiwane 200 i registration_open)"
  fi

  wystawca="$(sed -n "s/^NEXUS_HOME_OIDC_WYSTAWCA=//p" "$konfiguracja/nexus-home.env" 2>/dev/null | tail -n 1 | tr -d "'\"")"
  if [ -z "$wystawca" ]; then
    wystawca="$(sed -n "s/^NEXUS_HOME_PUBLIC_URL=//p" "$konfiguracja/nexus-home.env" 2>/dev/null | tail -n 1 | tr -d "'\"")"
  fi
  wystawca="${wystawca%/}"
  kod="$(zapytaj "$adres/.well-known/openid-configuration")"
  if [ "$kod" = 200 ] && jq -e --arg w "$wystawca" '.issuer != "" and ($w == "" or .issuer == $w)' \
    "$roboczy/odpowiedz" >/dev/null 2>&1; then
    echo "dym: odkrywanie OIDC — 200, wystawca $(jq -r .issuer "$roboczy/odpowiedz")"
  else
    zle "odkrywanie OIDC — ${kod:-brak odpowiedzi} (oczekiwane 200 i wystawca ${wystawca:-z konfiguracji})"
  fi

  kod="$(zapytaj "$adres/.well-known/jwks.json")"
  if [ "$kod" = 200 ] && jq -e '.keys | length > 0' "$roboczy/odpowiedz" >/dev/null 2>&1; then
    echo "dym: JWKS — 200, klucze: $(jq -r '[.keys[].kid] | join(", ")' "$roboczy/odpowiedz")"
  else
    zle "JWKS — ${kod:-brak odpowiedzi} (oczekiwane 200 i co najmniej jeden klucz; klucze: nexus-home-cli.sh $etap oidc-klucze przenies|pokaz)"
  fi

  if [ -n "${NEXUS_HOME_SMOKE_SITE_URL:-}" ]; then
    kod="$(zapytaj "${NEXUS_HOME_SMOKE_SITE_URL%/}/")"
    if [ "$kod" = 200 ] && grep -qi '<html' "$roboczy/odpowiedz" 2>/dev/null; then
      echo "dym: strona główna ${NEXUS_HOME_SMOKE_SITE_URL%/}/ — 200, HTML"
    else
      zle "strona główna ${NEXUS_HOME_SMOKE_SITE_URL%/}/ — ${kod:-brak odpowiedzi} (oczekiwane 200 i HTML)"
    fi
  elif grep -qi '<html' "$wskazanie/strona/index.html" 2>/dev/null; then
    echo "dym: strona główna wersji — $wskazanie/strona/index.html (adres przez serwer Caddy nieustawiony: NEXUS_HOME_SMOKE_SITE_URL)"
  else
    zle "brak strony głównej w wersji ($wskazanie/strona/index.html)"
  fi

  if [ ! -e "$konto" ]; then
    if [ "$konto_wymagane" = 1 ]; then
      zle "brak pliku konta testowego ($konto) — logowanie i /api/konto/ja niesprawdzone"
    else
      echo "dym: UWAGA — brak pliku konta testowego ($konto); logowanie pominięte"
    fi
  elif [ "$(stat -c '%a' "$konto")" != 600 ]; then
    zle "plik konta $konto ma prawa $(stat -c '%a' "$konto"), a musi mieć 600 — nie używam go"
  else
    login="$(sed -n 's/^NEXUS_SMOKE_LOGIN=//p' "$konto" | tail -n 1)"
    haslo="$(sed -n 's/^NEXUS_SMOKE_PASSWORD=//p' "$konto" | tail -n 1)"
    # Ciało żądania ze zmiennych środowiska (nie z argumentów jq ani curl — te widać w ps).
    NEXUS_SMOKE_LOGIN="$login" NEXUS_SMOKE_PASSWORD="$haslo" \
      jq -n '{email: env.NEXUS_SMOKE_LOGIN, password: env.NEXUS_SMOKE_PASSWORD}' >"$roboczy/logowanie.json"
    haslo=""
    kod="$(zapytaj "$adres/api/konto/logowanie" -X POST -H 'content-type: application/json' \
      -H 'x-nexus-request: 1' --data-binary @"$roboczy/logowanie.json" -D "$roboczy/naglowki")"
    rm -f "$roboczy/logowanie.json"
    # Ciasteczko nagłówkiem z pliku: curl nie odeśle ciasteczka Secure na http://127.0.0.1,
    # a wartość sesji nie może trafić do argumentów procesu.
    ciastka="$(sed -n 's/^[Ss]et-[Cc]ookie: *\([^;]*\).*/\1/p' "$roboczy/naglowki" 2>/dev/null | paste -sd';' - || true)"
    printf 'Cookie: %s\n' "$ciastka" >"$roboczy/ciasteczko"
    ciastka=""
    if [ "$kod" = 200 ]; then
      kod="$(zapytaj "$adres/api/konto/ja" -H @"$roboczy/ciasteczko")"
      if [ "$kod" = 200 ]; then
        echo "dym: logowanie konta testowego i /api/konto/ja — 200"
      else
        zle "po zalogowaniu /api/konto/ja — ${kod:-brak odpowiedzi} (oczekiwane 200)"
      fi
      zapytaj "$adres/api/konto/wylogowanie" -X POST -H 'x-nexus-request: 1' -H @"$roboczy/ciasteczko" >/dev/null
    else
      zle "logowanie konta testowego — ${kod:-brak odpowiedzi} (oczekiwane 200)"
    fi
  fi
  rm -rf "$roboczy"
  [ "$bledy" -eq 0 ]
}
