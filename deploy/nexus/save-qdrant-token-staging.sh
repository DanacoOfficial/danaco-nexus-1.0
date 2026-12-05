#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Token Qdranta przedsionka ograniczony do jego kolekcji: JWT HS256 podpisany kluczem API
# produkcji, z dostępem „rw” wyłącznie do kolekcji przedsionka — na kolekcji produkcji Qdrant odpowiada
# 403. Wymaga Qdranta z jwt_rbac (QDRANT_JWT_RBAC=true w repozytorium/platforma/kontrole/wartosci-<serwer>.env).
#
#   sudo deploy/save-qdrant-token-staging.sh
#
# Token „rw” do kolekcji nie pozwala jej założyć (Qdrant 1.19: 403), dlatego skrypt najpierw zakłada
# brakujące kolekcje przedsionka kluczem administratora — z parametrami kolekcji produkcji (wektor
# NEXUS_QDRANT_WYMIAR, cosinus, indeks pola file_id), tak jak zakłada je aplikacja.
# Token trafia do <sekrety etapu przedsionka>/qdrant-api-key (600, właściciel: konto przedsionka — właściciel
# pliku nexus.env w tym katalogu albo NEXUS_PRZEDSIONEK_UZYTKOWNIK), zapis atomowy; wartości klucza i tokenu
# nie są nigdzie wypisywane. Po wymianie klucza produkcji
# (deploy/zapisz-klucz-qdrant.sh --nowy) token trzeba wystawić ponownie tym skryptem.
# Parametry: NEXUS_SEKRETY_PRODUKCJI, NEXUS_SEKRETY_PRZEDSIONKA (katalogi sekretów etapów, domyślnie
# /etc/danaco/secrets/danaco-nexus-1.0/nexus/{production,staging}), NEXUS_PRZEDSIONEK_UZYTKOWNIK,
# NEXUS_QDRANT_URL [http://127.0.0.1:6335],
# NEXUS_QDRANT_KOLEKCJE [nexus_przedsionek nexus_przedsionek_demo], NEXUS_QDRANT_WYMIAR [384].
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077

# shellcheck source=deploy/uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
# Dawne nazwy parametrów (NEXUS_KONFIGURACJA, NEXUS_PRZEDSIONEK_KONFIGURACJA) działają jako zamienniki.
KONFIGURACJA="${NEXUS_SEKRETY_PRODUKCJI:-${NEXUS_KONFIGURACJA:-$(nexus_sekrety_etapu produkcja)}}"
PRZEDSIONEK="${NEXUS_SEKRETY_PRZEDSIONKA:-${NEXUS_PRZEDSIONEK_KONFIGURACJA:-$(nexus_sekrety_etapu przedsionek)}}"
URL="${NEXUS_QDRANT_URL:-http://127.0.0.1:6335}"
read -r -a KOLEKCJE <<<"${NEXUS_QDRANT_KOLEKCJE:-nexus_przedsionek nexus_przedsionek_demo}"
WYMIAR="${NEXUS_QDRANT_WYMIAR:-384}"
KLUCZ="$KONFIGURACJA/qdrant-api-key"
CEL="$PRZEDSIONEK/qdrant-api-key"

[ -s "$KLUCZ" ] || { echo "Brak klucza API Qdranta produkcji: $KLUCZ (deploy/zapisz-klucz-qdrant.sh)" >&2; exit 1; }
[ -d "$PRZEDSIONEK" ] || { echo "Brak katalogu sekretów przedsionka: $PRZEDSIONEK" >&2; exit 1; }
ROBOCZY="$(mktemp -d)"
trap 'rm -rf -- "$ROBOCZY"' EXIT
printf 'api-key: %s\n' "$(tr -d '[:space:]' <"$KLUCZ")" >"$ROBOCZY/naglowki"
qdrant() { curl -fsS -H "@$ROBOCZY/naglowki" -H 'Content-Type: application/json' "$@"; }

for kolekcja in "${KOLEKCJE[@]}"; do
  if [ "$(qdrant "$URL/collections/$kolekcja/exists" | jq -r '.result.exists')" = true ]; then
    echo "kolekcja $kolekcja: jest"
    continue
  fi
  qdrant -X PUT -d "{\"vectors\":{\"size\":$WYMIAR,\"distance\":\"Cosine\"}}" "$URL/collections/$kolekcja" >/dev/null
  qdrant -X PUT -d '{"field_name":"file_id","field_schema":"keyword"}' "$URL/collections/$kolekcja/index" >/dev/null
  echo "kolekcja $kolekcja: założona ($WYMIAR, cosinus, indeks file_id)"
done

python3 - "$KLUCZ" "$ROBOCZY/token" "${KOLEKCJE[@]}" <<'PY'
import base64
import hashlib
import hmac
import json
import sys

klucz = open(sys.argv[1], encoding="utf-8").read().strip().encode()
kolekcje = sys.argv[3:]


def b64(dane: bytes) -> bytes:
    return base64.urlsafe_b64encode(dane).rstrip(b"=")


naglowek = b64(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
tresc = b64(
    json.dumps({"access": [{"collection": k, "access": "rw"} for k in kolekcje]}, separators=(",", ":")).encode()
)
podpis = b64(hmac.new(klucz, naglowek + b"." + tresc, hashlib.sha256).digest())
with open(sys.argv[2], "w", encoding="utf-8") as plik:
    plik.write((naglowek + b"." + tresc + b"." + podpis).decode() + "\n")
PY

# Właściciel tokenu to konto przedsionka, nie właściciel katalogu (katalog sekretów bywa własnością roota).
if [ -n "${NEXUS_PRZEDSIONEK_UZYTKOWNIK:-}" ]; then
  wlasciciel="$NEXUS_PRZEDSIONEK_UZYTKOWNIK"
  grupa="$(id -gn "$wlasciciel")"
elif [ -e "$PRZEDSIONEK/nexus.env" ]; then
  wlasciciel="$(stat -c %U "$PRZEDSIONEK/nexus.env")"
  grupa="$(stat -c %G "$PRZEDSIONEK/nexus.env")"
else
  wlasciciel="$(stat -c %U "$PRZEDSIONEK")"
  grupa="$(stat -c %G "$PRZEDSIONEK")"
fi
if [ "$wlasciciel" = root ]; then
  echo "Właściciel $PRZEDSIONEK/nexus.env to root — podaj konto przedsionka w NEXUS_PRZEDSIONEK_UZYTKOWNIK." >&2
  exit 1
fi
if [ "$(id -u)" -eq 0 ]; then
  install -m 600 -o "$wlasciciel" -g "$grupa" "$ROBOCZY/token" "$CEL.nowy"
else
  install -m 600 "$ROBOCZY/token" "$CEL.nowy"
fi
mv -f "$CEL.nowy" "$CEL"
echo "Zapisano token przedsionka ($CEL, właściciel $wlasciciel): rw do ${KOLEKCJE[*]}."
echo "Obowiązuje od razu; przedsionek czyta go przy starcie — restart danaco-nexus-staging i worker-przedsionek."
