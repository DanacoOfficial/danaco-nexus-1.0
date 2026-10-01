#!/usr/bin/env bash
# Zmiany serwera z toru zaległości Nexus One (01.10.2026), których nie da się przenieść jako pliki pakietu: osobne
# instalacje PostgreSQL, Qdranta, Valkeya, FrankenPHP i Caddy dla agenta w /danaco/programy/serwery (bez dowiązań do
# /danaco/uslugi, których piaskownica run_program nie widzi, a Nexus ukrywał je jako usługi) oraz nakładki bin/ w miejscu
# dowiązań. Usługi (danaco-nexus-postgres, -qdrant, -valkey, -chmura, danaco-caddy) zostają w /danaco/uslugi bez zmian.
# Idempotentny: sudo bash zmiany-poza-plikami-r6.sh
#
#   serwery/<składnik>    katalog (root:root, bez zapisu dla grupy i innych) w miejscu dowiązania do /danaco/uslugi/<składnik>;
#                         zawartość kopiowana z instalacji usługi (te same wersje), po sprawdzeniu sum SHA-256 plików
#                         z serwery-sumy.sha256 w źródle i pełnym porównaniu źródło-kopia (suma każdego pliku, cel każdego
#                         dowiązania). Kopia powstaje obok (.<składnik>.nowy), a dowiązanie zamienia się na nią dopiero po
#                         pomyślnym sprawdzeniu; po zamianie nie zostaje żadna kopia zapasowa. README.md i WERSJA katalogu
#                         pochodzą z pakietu (programy/serwery/<składnik>/); nakladka.sh i srodowisko.sh usługi PostgreSQL
#                         nie są kopiowane (zastępują je nakładki bin/ z pakietu).
#   bin/<polecenie>       nakładki z pakietu (programy/bin/) w miejscu dowiązań: root:programy-zapis 0775 i ACL jak bin/irb.
#                         bin/claude zostaje dowiązaniem do /danaco/uslugi/claude (zasada właściciela: bez innych kopii).
# Po skrypcie: sudo bash wgraj.sh --sucho (wszystko „zgodny”), potem python3 /danaco/programy/katalog/zbuduj_indeks.py.
# Zmienne: DANACO_KORZEN (domyślnie /danaco; korzeń z programy/ i uslugi/), DANACO_SUMY (plik sum, domyślnie
# serwery-sumy.sha256 obok skryptu) – do prób na kopii.
set -euo pipefail

Z=$(cd "$(dirname "$0")" && pwd)
KORZEN=${DANACO_KORZEN:-/danaco}
P=$KORZEN/programy
U=$KORZEN/uslugi
SUMY=${DANACO_SUMY:-$Z/serwery-sumy.sha256}
RM=/usr/bin/rm
[ -x "$RM" ] || RM=rm
if [ "$(id -u)" -ne 0 ] && [ ! -w "$P/serwery" ]; then
  echo "Uruchom jako root: sudo bash $0" >&2
  exit 1
fi

SKLADNIKI=(postgresql qdrant valkey frankenphp caddy)
NAKLADKI=(
  clusterdb createdb createuser dropdb dropuser initdb oid2name pg_amcheck pg_archivecleanup pg_basebackup pg_checksums
  pg_combinebackup pg_config pg_controldata pg_createsubscriber pg_ctl pg_dump pg_dumpall pg_isready pg_receivewal
  pg_recvlogical pg_resetwal pg_restore pg_rewind pg_test_fsync pg_test_timing pg_upgrade pg_verifybackup pg_waldump
  pg_walsummary pgbench postgres psql reindexdb vacuumdb vacuumlo
  qdrant valkey-benchmark valkey-cli valkey-server frankenphp caddy
)
# Niedokończona kopia (błąd, przerwanie) nie zostaje obok dowiązania.
NOWY=""
trap '[ -z "$NOWY" ] || "$RM" -rf -- "$NOWY"' EXIT

# Pliki, które w kopii pochodzą z pakietu albo nie są kopiowane, więc nie biorą udziału w porównaniu ze źródłem.
WYJATKI=(! -path ./README.md ! -path ./WERSJA ! -path ./nakladka.sh ! -path ./srodowisko.sh)

manifest() { # $1 = katalog; sumy plików i cele dowiązań, posortowane
  (
    cd "$1"
    find . -type f "${WYJATKI[@]}" -print0 | sort -z | xargs -0 -r sha256sum
    find . -type l -printf 'dowiazanie %p -> %l\n' | sort
  )
}

zainstaluj_serwer() { # $1 = składnik
  local n=$1 zrodlo="$U/$1" cel="$P/serwery/$1" nowy="$P/serwery/.$1.nowy"
  if [ -d "$cel" ] && [ ! -L "$cel" ]; then
    echo "$n: $cel jest już katalogiem"
    return
  fi
  [ -d "$zrodlo" ] || { echo "BŁĄD: brak instalacji usługi $zrodlo" >&2; exit 1; }
  [ -f "$Z/programy/serwery/$n/README.md" ] && [ -f "$Z/programy/serwery/$n/WERSJA" ] \
    || { echo "BŁĄD: pakiet nie ma programy/serwery/$n/{README.md,WERSJA}" >&2; exit 1; }
  local pinned
  pinned=$(grep -v '^#' "$SUMY" | awk -v n="$n/" 'index($2, n) == 1')
  [ -n "$pinned" ] || { echo "BŁĄD: brak przypiętych sum dla $n w $SUMY" >&2; exit 1; }
  (cd "$U" && printf '%s\n' "$pinned" | sha256sum -c --quiet -) \
    || { echo "BŁĄD: źródło $zrodlo ma inną wersję niż przypięta w $SUMY – nic nie zmieniono" >&2; exit 1; }
  NOWY=$nowy
  "$RM" -rf -- "$nowy"
  cp -a "$zrodlo" "$nowy"
  "$RM" -f -- "$nowy/nakladka.sh" "$nowy/srodowisko.sh"
  install -m 0644 "$Z/programy/serwery/$n/README.md" "$nowy/README.md"
  install -m 0644 "$Z/programy/serwery/$n/WERSJA" "$nowy/WERSJA"
  if [ "$(id -u)" -eq 0 ]; then
    chown -R root:root "$nowy"
  fi
  chmod -R go-w "$nowy"
  chmod 0755 "$nowy"
  if ! diff <(manifest "$zrodlo") <(manifest "$nowy") > /dev/null; then
    "$RM" -rf -- "$nowy"
    echo "BŁĄD: kopia $n różni się od źródła – nic nie zmieniono" >&2
    exit 1
  fi
  # Dowiązanie schodzi na bok, kopia wchodzi na jego miejsce; dowiązanie znika dopiero po udanej zamianie.
  mv -T "$cel" "$cel.dowiazanie"
  if ! mv -T "$nowy" "$cel"; then
    mv -T "$cel.dowiazanie" "$cel"
    "$RM" -rf -- "$nowy"
    echo "BŁĄD: zamiana $cel nie powiodła się, dowiązanie przywrócone" >&2
    exit 1
  fi
  NOWY=""
  unlink "$cel.dowiazanie"
  echo "$n: zainstalowany w $cel ($(manifest "$cel" | wc -l) pozycji zgodnych ze źródłem)"
}

for n in "${SKLADNIKI[@]}"; do
  zainstaluj_serwer "$n"
done

# Nakładki bin/: po zamianie katalogów, bo wskazują na kopie w serwery/. Plik powstaje obok i wchodzi rename(2),
# które zastępuje dowiązanie, a nie jego cel.
WLASCICIEL=()
if [ "$(id -u)" -eq 0 ]; then WLASCICIEL=(-o root -g programy-zapis); fi
WZORZEC=$P/bin/irb
ZALOZONE=0
for n in "${NAKLADKI[@]}"; do
  zrodlo=$Z/programy/bin/$n
  cel=$P/bin/$n
  [ -f "$zrodlo" ] || { echo "BŁĄD: pakiet nie ma programy/bin/$n" >&2; exit 1; }
  if [ ! -L "$cel" ] && [ -f "$cel" ] && cmp -s "$zrodlo" "$cel"; then
    continue
  fi
  install -m 0775 "${WLASCICIEL[@]}" "$zrodlo" "$cel.nowy"
  if [ -e "$WZORZEC" ] && command -v getfacl > /dev/null && command -v setfacl > /dev/null; then
    getfacl -p "$WZORZEC" | setfacl --set-file=- "$cel.nowy"
  fi
  mv -T "$cel.nowy" "$cel"
  ZALOZONE=$((ZALOZONE + 1))
done
echo "nakładki bin/: założone $ZALOZONE z ${#NAKLADKI[@]} (pozostałe bez zmian)"
