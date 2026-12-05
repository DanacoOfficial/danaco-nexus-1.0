# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# shellcheck shell=bash disable=SC2153,SC2034
# Haki wydań programu kont (deploy/server-release/nexus-accounts.conf repozytorium głównego; opis haków w wydania/README.md).
# Kod pochodzi z tego repozytorium (pakiet backend/nexus_accounts), więc kontrola, budowa i skład wersji są
# jak w Nexus Home (aplikacja.sh); własne są: instalacja etapu, migracja bazy nexus_accounts i test dymny.
# Opis wdrożenia: deploy/program-kont.md.

# shellcheck source=deploy/wydania/aplikacja.sh
. "$(dirname "${BASH_SOURCE[0]}")/aplikacja.sh"

# Etap musi mieć konfigurację programu kont (nexus-accounts.env, secrets.env z prawami 600), a wersja
# środowisko z poleceniem usługi; staging migruje bazę kodem nowej wersji przed przełączeniem.
kontrole_etapu_aplikacji() {
  local konfiguracja prawa
  konfiguracja="$(sekrety_etapu "$ETAP")"
  if [ ! -f "$konfiguracja/nexus-accounts.env" ]; then
    mow "ODMOWA: etap $ETAP programu kont nie jest zainstalowany (brak $konfiguracja/nexus-accounts.env) — deploy/program-kont.md"
    exit 1
  fi
  if [ -f "$konfiguracja/secrets.env" ]; then
    prawa="$(stat -c '%a' "$konfiguracja/secrets.env")"
    if [ "$prawa" != 600 ]; then
      mow "ODMOWA: $konfiguracja/secrets.env ma prawa $prawa, a musi mieć 600"
      exit 1
    fi
  fi
  if [ ! -x "$WERSJE/$1/.venv/bin/nexus-accounts-cli" ]; then
    mow "ODMOWA: wersja $1 nie ma .venv/bin/nexus-accounts-cli — zbuduj ją ponownie"
    exit 1
  fi
  if [ "$ETAP" = przedsionek ]; then
    migruj_schemat_aplikacji przedsionek "$1"
  fi
}

# Migracja Alembic bazy programu kont (nexus-accounts-cli schemat --migruj) kodem wersji $2 na etapie $1;
# błąd zostawia etap na dotychczasowej wersji. NEXUS_ACCOUNTS_WYDANIE_SCHEMAT=0 pomija krok.
migruj_schemat_aplikacji() {
  local etap="$1" wersja="$WERSJE/$2" srodowisko=production
  [ "$etap" = produkcja ] || srodowisko=staging
  if [ "${NEXUS_ACCOUNTS_WYDANIE_SCHEMAT:-1}" = 0 ]; then
    mow "schemat bazy programu kont: pominięty (NEXUS_ACCOUNTS_WYDANIE_SCHEMAT=0)"
    return 0
  fi
  mow "--- schemat bazy programu kont $etap (nexus-accounts-cli schemat --migruj kodem wersji $2) ---"
  if ! NEXUS_HOME_PROJEKT_DIR="$KATALOG_PROJEKTU" bash "$wersja/deploy/nexus-accounts-cli.sh" "$srodowisko" \
    --wersja "$wersja" schemat --migruj >>"$DZIENNIK_PROMOCJI" 2>&1; then
    mow "ODMOWA: migracja schematu programu kont $etap nie powiodła się — etap zostaje na dotychczasowej wersji (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
}

przed_przelaczeniem_aplikacji() {
  migruj_schemat_aplikacji produkcja "$1"
}

# Test dymny programu kont: GET /api/konto/stan (czeka do DYM_LIMIT_S), odkrywanie OIDC i JWKS z co
# najmniej jednym kluczem. NEXUS_ACCOUNTS_SMOKE_URL zmienia adres (domyślnie 127.0.0.1:8922, staging :8923).
dym_aplikacji() {
  local etap="$1" adres kod bledy=0 koniec odpowiedz
  if [ "$etap" = produkcja ]; then
    adres="${NEXUS_ACCOUNTS_SMOKE_URL:-http://127.0.0.1:8922}"
  else
    adres="${NEXUS_ACCOUNTS_SMOKE_URL:-http://127.0.0.1:8923}"
  fi
  odpowiedz="$(mktemp)"
  koniec=$((SECONDS + ${DYM_LIMIT_S:-60}))
  while :; do
    kod="$(curl -sS --max-time 10 -o "$odpowiedz" -w '%{http_code}' "$adres/api/konto/stan" 2>/dev/null || true)"
    if [ "$kod" = 200 ] || [ "$SECONDS" -ge "$koniec" ]; then break; fi
    sleep 2
  done
  if [ "$kod" = 200 ]; then
    echo "dym: $adres/api/konto/stan — 200"
  else
    echo "dym: $adres/api/konto/stan — ${kod:-brak odpowiedzi}"
    bledy=1
  fi
  kod="$(curl -sS --max-time 10 -o "$odpowiedz" -w '%{http_code}' "$adres/.well-known/openid-configuration" 2>/dev/null || true)"
  if [ "$kod" = 200 ] && grep -q '"issuer"' "$odpowiedz"; then
    echo "dym: odkrywanie OIDC — 200"
  else
    echo "dym: odkrywanie OIDC — ${kod:-brak odpowiedzi}"
    bledy=1
  fi
  kod="$(curl -sS --max-time 10 -o "$odpowiedz" -w '%{http_code}' "$adres/.well-known/jwks.json" 2>/dev/null || true)"
  if [ "$kod" = 200 ] && grep -q '"kid"' "$odpowiedz"; then
    echo "dym: JWKS — 200"
  else
    echo "dym: JWKS — ${kod:-brak odpowiedzi} (klucze: deploy/nexus-accounts-cli.sh)"
    bledy=1
  fi
  rm -f -- "$odpowiedz"
  return "$bledy"
}
