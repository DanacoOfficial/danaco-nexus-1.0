#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Przegląd sekretów w katalogu programów (/danaco-nexus/danaco-programs) bez wypisywania wartości.
#
#   sudo platforma/kontrole/sekrety-programow.sh [katalog]
#
# 1) Pliki według wzorców jak w piaskownicy agenta: *.env poza go.env, .npmrc,
#    .git-credentials, gh.env, *secret*, *credentials*, *klucz*; bez *token*. Dla każdego: właściciel,
#    prawa i to, czy czyta go konto usług Nexusa (agent działa z tego konta).
# 2) Rozpoznanie tokenów zewnętrznych po przedrostku (GitHub, npm, Stripe, Google, AWS, Hugging Face,
#    klucze modeli) — wypisywany jest rodzaj, nigdy wartość.
# 3) gitleaks na tych plikach z wyjątkami atrap producentów (sekrety-programow.gitleaks.toml).
# Kod 0: brak rozpoznanych tokenów i zgłoszeń gitleaks poza wyjątkami; kod 1: jest co przejrzeć.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

PROGRAMY="${1:-/danaco-nexus/danaco-programs}"
KONTO="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus-agent}"
GITLEAKS="${NEXUS_GITLEAKS:-/danaco-nexus/danaco-programs/bin/gitleaks}"
KONFIGURACJA="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/sekrety-programow.gitleaks.toml"
if [ ! -d "$PROGRAMY" ]; then
  echo "sekrety-programow: nie ma katalogu $PROGRAMY" >&2
  exit 2
fi
if [ ! -x "$GITLEAKS" ] && ! command -v "$GITLEAKS" >/dev/null; then
  echo "sekrety-programow: brak gitleaks ($GITLEAKS)" >&2
  exit 2
fi
ROBOCZY="$(mktemp -d)"
trap 'rm -rf -- "$ROBOCZY"' EXIT
: >"$ROBOCZY/numery"

find "$PROGRAMY" -type f \( \( -name '*.env' ! -name 'go.env' \) -o -name '.npmrc' -o -name '.git-credentials' \
  -o -name 'gh.env' -o -iname '*secret*' -o -iname '*credentials*' -o -iname '*klucz*' \) ! -iname '*token*' \
  -print0 2>/dev/null | sort -z >"$ROBOCZY/lista"

WZORCE=(
  'token GitHub|(^|[^A-Za-z0-9_])(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}'
  'token npm|_authToken=.'
  'klucz Stripe live|(sk|rk)_live_[A-Za-z0-9]{10,}'
  'klucz Google API|AIza[A-Za-z0-9_-]{35}'
  'klucz AWS|AKIA[A-Z0-9]{16}'
  'token Hugging Face|hf_[A-Za-z0-9]{30,}'
  'klucz API modelu|sk-ant-[A-Za-z0-9_-]{20,}|sk-proj-[A-Za-z0-9_-]{20,}'
)
# Ścieżki atrap producentów — te same, które pomija gitleaks (wiersze '''…''' pliku wyjątków).
mapfile -t ATRAPY < <(sed -n "s/^[[:space:]]*'''\(.*\)''',\?[[:space:]]*$/\1/p" "$KONFIGURACJA")
atrapa() {
  local wzor
  for wzor in "${ATRAPY[@]}"; do
    [[ "$1" =~ $wzor ]] && return 0
  done
  return 1
}
wszystkich=0 czytelnych=0 rozpoznanych=0
mkdir "$ROBOCZY/dowiazania"
while IFS= read -r -d '' plik; do
  wszystkich=$((wszystkich + 1))
  ln -s -- "$plik" "$ROBOCZY/dowiazania/$wszystkich"
  printf '%s\t%s\n' "$wszystkich" "$plik" >>"$ROBOCZY/numery"
  if [ "$(id -u)" -eq 0 ] && runuser -u "$KONTO" -- test -r "$plik" 2>/dev/null; then
    czytelnych=$((czytelnych + 1))
  fi
  atrapa "$plik" && continue
  for wpis in "${WZORCE[@]}"; do
    if grep -q -E "${wpis#*|}" -- "$plik" 2>/dev/null; then
      rozpoznanych=$((rozpoznanych + 1))
      printf 'TOKEN\t%s\t%s\t%s %s\n' "${wpis%%|*}" "$plik" "$(stat -c %U "$plik")" "$(stat -c %a "$plik")"
    fi
  done
done <"$ROBOCZY/lista"
echo "plików według wzorców: $wszystkich; czytelnych dla $KONTO: $czytelnych; rozpoznanych tokenów: $rozpoznanych"

kod_gitleaks=0
"$GITLEAKS" dir "$ROBOCZY/dowiazania" --no-banner --redact --follow-symlinks --max-target-megabytes 5 \
  --config "$KONFIGURACJA" --report-format json --report-path "$ROBOCZY/gitleaks.json" >/dev/null 2>&1 \
  || kod_gitleaks=$?
# gitleaks: 0 — czysto, 1 — są zgłoszenia (raport); inny kod to awaria samego narzędzia.
if [ "$kod_gitleaks" -gt 1 ]; then
  echo "sekrety-programow: błąd narzędzia gitleaks (kod $kod_gitleaks)" >&2
  exit 2
fi
python3 - "$ROBOCZY/gitleaks.json" "$ROBOCZY/numery" <<'PY'
import json
import os
import sys

if not os.path.exists(sys.argv[1]):
    print("sekrety-programow: gitleaks nie zapisał raportu", file=sys.stderr)
    sys.exit(2)
zgloszenia = json.load(open(sys.argv[1], encoding="utf-8")) if os.path.getsize(sys.argv[1]) else []
numery = dict(w.rstrip("\n").split("\t", 1) for w in open(sys.argv[2], encoding="utf-8"))
pliki = {}
for z in zgloszenia:
    sciezka = z.get("SymlinkFile") or z["File"]
    plik = numery.get(os.path.basename(sciezka), sciezka)
    pliki.setdefault(plik, set()).add(z["RuleID"])
print(f"gitleaks poza wyjątkami: {len(zgloszenia)} zgłoszeń w {len(pliki)} plikach")
for plik, reguly in sorted(pliki.items()):
    print(f"GITLEAKS\t{', '.join(sorted(reguly))}\t{plik}")
PY
if [ "$rozpoznanych" -gt 0 ] || [ "$kod_gitleaks" -ne 0 ]; then
  exit 1
fi
