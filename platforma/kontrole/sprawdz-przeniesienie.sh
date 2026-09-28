#!/usr/bin/env bash
# Kontrola kompletności przeniesienia danych Danaco Nexus na ns341156 (plan przeprowadzki: W2c
# pkt 6, Weryfikacja W4). Uruchamia koordynator na STARYM serwerze, gdzie leży klucz przeprowadzki,
# w oknie G3: po dosyłce danych, przenies-baze.sh i przenies-chmure.sh, przed startem usług
# aplikacji na nowym serwerze.
#
#   deploy/serwer/sprawdz-przeniesienie.sh --sprawdz   plan: pokazuje polecenia, niczego nie uruchamia
#   deploy/serwer/sprawdz-przeniesienie.sh             kontrola: kod 0 — bez różnic, 1 — różnice albo
#                                                      kontrola niepełna, 2 — złe wywołanie
#
# Porównuje stary serwer z nowym:
#   1. treść par katalogów z mapowanie-danych.tsv (tego samego pliku, według którego kopiuje
#      przenies-dane.sh): rsync --dry-run --checksum --itemize-changes --delete z wykluczeniami
#      pary (pola pomin i rozne); każda wypisana pozycja to plik brakujący, inny albo nadmiarowy
#      po nowej stronie;
#   2. liczby wierszy tabel z tabele-przeniesienia.tsv: psql przez gniazdo klastra, jako jego
#      właściciel po każdej stronie (sudo -u), w jednej transakcji READ ONLY;
#   3. liczby plików w parach „pliki” (dane kont w uzytkownicy/): rsync --list-only z tymi samymi
#      wykluczeniami po obu stronach — łapie też pliki nadmiarowe po nowej stronie.
# Skrypt tylko czyta, więc można go powtarzać bez skutków.
#
# Warunki (skrypt ich nie zmienia — sprawdza i podpowiada):
#   - stary serwer: usługi aplikacji zatrzymane, działa sam klaster (po fizycznej kopii klastra
#     trzeba go uruchomić ponownie: danaco-nexus-postgres.service, bez API i procesu roboczego);
#   - nowy serwer: działa klaster po przenies-baze.sh, usługi aplikacji jeszcze nie — proces
#     roboczy zaraz po starcie sprząta konta próbne i sesje, API zapisuje katalog planów, Qdrant
#     przepisuje swoje pliki; różnice po starcie nie muszą oznaczać braków (skrypt ostrzega);
#   - sudo bez hasła po obu stronach (lokalnie wystarczy wcześniejsze sudo -v), klucz
#     przeprowadzki i klucz hosta ns341156 w pliku znanych hostów.
#
# Parametry (domyślne według planu):
#   --host ADRES              10.10.0.2 (ns341156 w sieci vRack)
#   --konto NAZWA             admin (konto SSH na nowym serwerze)
#   --klucz PLIK              /danaco/uzytkownik/admin/.ssh/admin
#   --znane-hosty PLIK        /danaco/uzytkownik/admin/.ssh/known_hosts
#   --stary-korzen KATALOG    /danaco/projekty/danaco-nexus
#   --nowy-korzen KATALOG     /danaco/nexus/aplikacja (cele mapowania są względem niego)
#   --stare-gniazdo KATALOG   <stary-korzen>/dane/run                --stary-port N  5433
#   --nowe-gniazdo KATALOG    <nowy-korzen>/produkcja/dane/run       --nowy-port N   5433
#   --stary-wlasciciel KONTO  danaco-serwis               --nowy-wlasciciel KONTO  danaco-nexus
#   --baza NAZWA              nexus
#   --pg-bin KATALOG          /danaco/programy/postgresql-18/usr/lib/postgresql/18/bin (stary serwer)
#   --pg-lib KATALOG          /danaco/programy/postgresql-18/usr/lib/x86_64-linux-gnu
#   --pg-bin-celu KATALOG     /danaco/uslugi/postgresql/usr/lib/postgresql/18/bin (nowy serwer:
#                             usługi Nexusa w /danaco/uslugi, poza katalogiem programów)
#   --pg-lib-celu KATALOG     /danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu
#   --mapowanie PLIK          deploy/serwer/mapowanie-danych.tsv
#   --tabele PLIK             deploy/serwer/tabele-przeniesienia.tsv
#   --uslugi "JEDNOSTKI"      usługi, które w czasie kontroli mają stać po obu stronach
#   --dziennik PLIK           .tmp/przeprowadzka/dzienniki/sprawdz-przeniesienie-<czas UTC>.log

set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ZNACZNIK="$(date -u +%Y%m%dT%H%M%SZ)"

HOST=10.10.0.2
KONTO="admin"
KLUCZ=/danaco/uzytkownik/admin/.ssh/admin
ZNANE_HOSTY=/danaco/uzytkownik/admin/.ssh/known_hosts
STARY=/danaco/projekty/danaco-nexus
NOWY=/danaco/nexus/aplikacja
STARE_GNIAZDO=""
NOWE_GNIAZDO=""
STARY_PORT=5433
NOWY_PORT=5433
STARY_WLASCICIEL=danaco-serwis
NOWY_WLASCICIEL=danaco-nexus
BAZA=nexus
PG_BIN=/danaco/programy/postgresql-18/usr/lib/postgresql/18/bin
PG_LIB=/danaco/programy/postgresql-18/usr/lib/x86_64-linux-gnu
PG_BIN_CELU=/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin
PG_LIB_CELU=/danaco/uslugi/postgresql/usr/lib/x86_64-linux-gnu
MAPOWANIE="$REPO/deploy/serwer/mapowanie-danych.tsv"
TABELE="$REPO/deploy/serwer/tabele-przeniesienia.tsv"
USLUGI="danaco-nexus-api.service danaco-nexus-worker.service danaco-nexus-przedsionek.service"
USLUGI+=" danaco-nexus-worker-przedsionek.service danaco-nexus-qdrant.service danaco-nexus-chmura.service"
USLUGI+=" danaco-nexus-chmura-cron.timer"
DZIENNIK=""
SPRAWDZ=0
# Tyle pozycji różnic pary trafia na ekran; pełna lista idzie do pliku obok dziennika.
POKAZ=30

ROZNICE=0
BLEDY=0
POMINIETE=0
TMP=""
TEE_PID=""

zle() { echo "BŁĄD: $*" >&2; echo "Pomoc: $0 --help" >&2; exit 2; }
pomoc() { awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; }

ok()        { printf '   OK         %s\n' "$*"; }
roznica()   { ROZNICE=$((ROZNICE + 1)); printf '   RÓŻNICA    %s\n' "$*"; }
blad()      { BLEDY=$((BLEDY + 1)); printf '   BŁĄD       %s\n' "$*"; }
pominiete() { POMINIETE=$((POMINIETE + 1)); printf '   POMINIĘTE  %s\n' "$*"; }
uwaga()     { printf '   UWAGA      %s\n' "$*"; }
wciecie()   { sed 's/^/              /'; }

przerwij() {
  blad "$*"
  echo
  echo "== Wynik: kontrola przerwana przed porównaniem — kod 1"
  exit 1
}

# shellcheck disable=SC2329  # wołana przez trap EXIT
sprzataj() {
  local kod=$?
  if [ -n "$TMP" ]; then rm -rf -- "$TMP" 2>/dev/null || true; fi
  if [ -n "$TEE_PID" ]; then
    exec >&- 2>&-
    wait "$TEE_PID" 2>/dev/null || true
  fi
  exit "$kod"
}

# Polecenie do pokazania w planie: bez cudzysłowów, gdy nie są potrzebne.
cytuj() {
  local a wynik=""
  for a in "$@"; do
    if [[ "$a" =~ ^[A-Za-z0-9_./:=@%+,-]+$ ]]; then
      wynik+=" $a"
    elif [[ "$a" != *"'"* ]]; then
      wynik+=" '$a'"
    else
      wynik+=" $(printf '%q' "$a")"
    fi
  done
  printf '%s' "${wynik# }"
}
pokaz() { printf '     $ %s\n' "$(cytuj "$@")"; }
pokaz_zdalnie() { printf '     $ [%s] %s\n' "$CEL_ZDALNY" "$(cytuj "$@")"; }

# Polecenie na nowym serwerze; argumenty przechodzą przez powłokę zdalną, stąd %q.
zdalnie() { "${SSH_CMD[@]}" "$CEL_ZDALNY" "$(printf '%q ' "$@")"; }

wykluczenia() {  # $1 = pole „pomin” z mapowania → tablica WYKL
  WYKL=()
  [ "$1" = - ] && return 0
  local wzorce w
  IFS=, read -r -a wzorce <<< "$1"
  for w in "${wzorce[@]}"; do WYKL+=("--exclude=$w"); done
}

polecenia_pary() {  # $1 = źródło, $2 = cel (względne), wykluczenia w WYKL
  # --delete przy --dry-run niczego nie usuwa, a wypisuje pliki nadmiarowe po nowej stronie
  # („*deleting”); wykluczonych nie rusza ani nie wypisuje.
  P_ROZNICE=(sudo -n rsync --dry-run --checksum --itemize-changes --delete "${RSYNC_OPCJE[@]}" "${WYKL[@]}"
    -e "$SSH_E" "--rsync-path=$ZDALNY_RSYNC" "$STARY/$1/" "$CEL_ZDALNY:$NOWY/$2/")
  P_LISTA_STARA=(sudo -n rsync --list-only "${RSYNC_OPCJE[@]}" "${WYKL[@]}" "$STARY/$1/")
  P_LISTA_NOWA=(rsync --list-only "${RSYNC_OPCJE[@]}" "${WYKL[@]}"
    -e "$SSH_E" "--rsync-path=$ZDALNY_RSYNC" "$CEL_ZDALNY:$NOWY/$2/")
}

# Liczba zwykłych plików w wykazie rsync --list-only (wiersze zaczynające się od „-”).
policz() { awk '/^-/ { n++ } END { print n + 0 }'; }

liczba_plikow_starych() {  # $1 = źródło; wypisuje liczbę, kod ≠ 0 przy błędzie rsync
  sudo -n test -d "$STARY/$1" || { echo 0; return 0; }
  "${P_LISTA_STARA[@]}" 2>>"$TMP/bledy" | policz
}

liczba_plikow_nowych() {  # $1 = cel
  local rc=0
  zdalnie sudo -n test -d "$NOWY/$1" 2>>"$TMP/bledy" || rc=$?
  if [ "$rc" -eq 1 ]; then echo 0; return 0; fi
  [ "$rc" -eq 0 ] || return "$rc"
  "${P_LISTA_NOWA[@]}" 2>>"$TMP/bledy" | policz
}

brak_zrodla() {  # $1 = opis pary, $2 = cel; źródła nie ma na starym serwerze
  local rc=0 zawartosc=""
  zdalnie sudo -n test -d "$NOWY/$2" 2>"$TMP/bledy" || rc=$?
  if [ "$rc" -eq 1 ]; then ok "$1 — katalogu nie ma po obu stronach"; return 0; fi
  if [ "$rc" -ne 0 ]; then blad "$1 — nie da się sprawdzić celu (ssh: kod $rc)"; return 0; fi
  if ! zawartosc="$(zdalnie sudo -n find "$NOWY/$2" -mindepth 1 -print -quit 2>"$TMP/bledy")"; then
    blad "$1 — nie da się odczytać celu: $(tail -n 1 "$TMP/bledy")"
  elif [ -z "$zawartosc" ]; then
    ok "$1 — źródła nie ma, cel pusty"
  else
    roznica "$1 — źródła nie ma, a cel nie jest pusty"
  fi
}

porownaj_tresc() {  # $1 = numer pary, $2 = opis pary; polecenie w P_ROZNICE
  local rc=0 ile pelna
  if ! sudo -n test -d "$STARY/${M_ZRODLO[$1]}"; then
    brak_zrodla "$2" "${M_CEL[$1]}"
    return 0
  fi
  "${P_ROZNICE[@]}" >"$TMP/roznice" 2>"$TMP/bledy" || rc=$?
  if [ "$rc" -ne 0 ]; then
    blad "$2 — rsync zakończył się kodem $rc"
    tail -n 5 "$TMP/bledy" | wciecie
    return 0
  fi
  ile="$(wc -l < "$TMP/roznice")"
  if [ "$ile" -eq 0 ]; then ok "$2"; return 0; fi
  roznica "$2 — pozycji: $ile"
  head -n "$POKAZ" "$TMP/roznice" | wciecie
  if [ "$ile" -gt "$POKAZ" ]; then
    pelna="${DZIENNIK%.log}.roznice-$(($1 + 1)).txt"
    cp "$TMP/roznice" "$pelna"
    echo "              … pełna lista: $pelna"
  fi
}

wczytaj_liczby() {  # $1 = nazwa tablicy asocjacyjnej; wejście: wiersze „tabela|liczba”
  local -n _liczby="$1"
  local w
  while IFS= read -r w; do
    [ -n "$w" ] || continue
    [[ "$w" =~ ^([a-z_][a-z0-9_]*)\|([0-9]+)$ ]] || return 1
    _liczby["${BASH_REMATCH[1]}"]="${BASH_REMATCH[2]}"
  done
}

porownaj_liczby() {  # $1 = wynik psql na starym serwerze, $2 = na nowym
  local -A stare=() nowe=()
  local t s n
  if ! wczytaj_liczby stare <<< "$1"; then blad "nieoczekiwana odpowiedź psql na starym serwerze"; return 0; fi
  if ! wczytaj_liczby nowe <<< "$2"; then blad "nieoczekiwana odpowiedź psql na nowym serwerze"; return 0; fi
  if [ "${#stare[@]}" -eq 0 ] || [ "${#nowe[@]}" -eq 0 ]; then
    blad "w bazie $BAZA nie ma żadnej tabeli z wykazu (stary: ${#stare[@]}, nowy: ${#nowe[@]}) — zła baza?"
    return 0
  fi
  for t in "${TABELE_LICZ[@]}"; do
    s="${stare[$t]-}"
    n="${nowe[$t]-}"
    if [ -z "$s" ] && [ -z "$n" ]; then
      uwaga "$t — tabeli nie ma po żadnej stronie"
    elif [ -z "$s" ]; then
      roznica "$t — tabeli nie ma na starym serwerze (nowy: $n)"
    elif [ -z "$n" ]; then
      roznica "$t — tabeli nie ma na nowym serwerze (stary: $s)"
    elif [ "$s" = "$n" ]; then
      ok "$(printf '%-28s %s = %s' "$t" "$s" "$n")"
    else
      roznica "$(printf '%-28s %s ≠ %s (stary ≠ nowy)' "$t" "$s" "$n")"
    fi
  done
}

uslugi_stoja() {  # $1 = stary|nowy; ostrzega, gdy usługi aplikacji działają
  local stany dzialajace=() i
  local -a stan
  if [ "$1" = stary ]; then
    stany="$(systemctl is-active "${USLUGI_LISTA[@]}" 2>/dev/null || true)"
  else
    stany="$(zdalnie systemctl is-active "${USLUGI_LISTA[@]}" 2>/dev/null || true)"
  fi
  mapfile -t stan <<< "$stany"
  for i in "${!USLUGI_LISTA[@]}"; do
    case "${stan[$i]:-}" in
      active|activating|reloading|deactivating) dzialajace+=("${USLUGI_LISTA[$i]}") ;;
    esac
  done
  [ "${#dzialajace[@]}" -gt 0 ] || return 0
  if [ "$1" = stary ]; then
    uwaga "na starym serwerze działają: ${dzialajace[*]} — dane źródłowe mogą się zmieniać w trakcie kontroli"
  else
    uwaga "na nowym serwerze działają: ${dzialajace[*]} — proces roboczy sprząta konta próbne i sesje, Qdrant przepisuje pliki; różnice mogą nie oznaczać braków (kontrola ma iść przed startem usług aplikacji)"
  fi
}

warunki() {
  echo
  echo "-- Warunki wstępne"
  if [ "$SPRAWDZ" -eq 1 ]; then
    pokaz sudo -n true
    pokaz sudo -n test -r "$KLUCZ"
    pokaz_zdalnie sudo -n true
    pokaz systemctl is-active "${USLUGI_LISTA[@]}"
    pokaz_zdalnie systemctl is-active "${USLUGI_LISTA[@]}"
    echo "     połączenie z nowym serwerem: $SSH_E $CEL_ZDALNY"
    return 0
  fi
  sudo -n true 2>/dev/null || przerwij "lokalne sudo pyta o hasło — uruchom najpierw: sudo -v"
  sudo -n test -d "$STARY/dane" || przerwij "nie ma $STARY/dane — to nie stary serwer albo zły --stary-korzen"
  sudo -n test -r "$KLUCZ" || przerwij "nie ma klucza przeprowadzki $KLUCZ (--klucz)"
  sudo -n test -r "$ZNANE_HOSTY" || przerwij "nie ma pliku znanych hostów $ZNANE_HOSTY (--znane-hosty)"
  if ! zdalnie sudo -n true 2>"$TMP/bledy"; then
    przerwij "brak dostępu do $CEL_ZDALNY z sudo bez hasła: $(tail -n 1 "$TMP/bledy")" \
      "— przy 'Host key verification failed' dopisz klucz hosta do $ZNANE_HOSTY po porównaniu odcisku"
  fi
  zdalnie sudo -n test -d "$NOWY" || przerwij "na $HOST nie ma $NOWY (--nowy-korzen)"
  ok "sudo po obu stronach, połączenie z $CEL_ZDALNY"
  uslugi_stoja stary
  uslugi_stoja nowy
}

sekcja_tresci() {
  local i para
  echo
  echo "-- 1. Treść katalogów (rsync --dry-run --checksum --itemize-changes, stary → nowy)"
  for i in "${!M_ZRODLO[@]}"; do
    para="${M_ZRODLO[$i]} → ${M_CEL[$i]}"
    if [ "${M_KONTROLA[$i]}" = brak ]; then
      pominiete "$para — ${M_OPIS[$i]:-bez kontroli}"
      continue
    fi
    wykluczenia "${M_POMIN[$i]}"
    polecenia_pary "${M_ZRODLO[$i]}" "${M_CEL[$i]}"
    if [ "$SPRAWDZ" -eq 1 ]; then
      echo "   $para"
      pokaz "${P_ROZNICE[@]}"
    else
      porownaj_tresc "$i" "$para"
    fi
  done
}

sekcja_bazy() {
  local lista="" t sql wynik_s="" wynik_n="" dziala=1
  for t in "${TABELE_LICZ[@]}"; do lista+="${lista:+, }'$t'"; done
  sql="BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY;
SELECT format('SELECT %L || ''|'' || count(*) FROM public.%I', t, t)
  FROM unnest(ARRAY[$lista]::text[]) AS t
 WHERE to_regclass(format('public.%I', t)) IS NOT NULL
 ORDER BY t
\\gexec
COMMIT;"
  local gotowy_s=(sudo -n -u "$STARY_WLASCICIEL" env "LD_LIBRARY_PATH=$PG_LIB" "$PG_BIN/pg_isready" -q
    -h "$STARE_GNIAZDO" -p "$STARY_PORT" -d "$BAZA")
  local gotowy_n=(sudo -n -u "$NOWY_WLASCICIEL" env "LD_LIBRARY_PATH=$PG_LIB_CELU" "$PG_BIN_CELU/pg_isready" -q
    -h "$NOWE_GNIAZDO" -p "$NOWY_PORT" -d "$BAZA")
  local psql_s=(sudo -n -u "$STARY_WLASCICIEL" env "LD_LIBRARY_PATH=$PG_LIB" "$PG_BIN/psql"
    -X -q -t -A -v ON_ERROR_STOP=1 -h "$STARE_GNIAZDO" -p "$STARY_PORT" -d "$BAZA")
  local psql_n=(sudo -n -u "$NOWY_WLASCICIEL" env "LD_LIBRARY_PATH=$PG_LIB_CELU" "$PG_BIN_CELU/psql"
    -X -q -t -A -v ON_ERROR_STOP=1 -h "$NOWE_GNIAZDO" -p "$NOWY_PORT" -d "$BAZA")

  echo
  echo "-- 2. Liczby wierszy w bazie $BAZA (tabel: ${#TABELE_LICZ[@]}, wykaz: $(basename "$TABELE"))"
  if [ "$SPRAWDZ" -eq 1 ]; then
    echo "   stary serwer:"
    pokaz "${gotowy_s[@]}"
    pokaz "${psql_s[@]}"
    echo "   nowy serwer:"
    pokaz_zdalnie "${gotowy_n[@]}"
    pokaz_zdalnie "${psql_n[@]}"
    echo "   zapytanie (na wejściu psql po obu stronach):"
    printf '%s\n' "$sql" | wciecie
    return 0
  fi
  if ! "${gotowy_s[@]}" 2>/dev/null; then
    blad "stary klaster nie przyjmuje połączeń ($STARE_GNIAZDO, port $STARY_PORT) — po kopii klastra" \
      "uruchom sam klaster: sudo systemctl start danaco-nexus-postgres.service (API i proces roboczy stoją)"
    dziala=0
  elif ! wynik_s="$("${psql_s[@]}" <<< "$sql" 2>"$TMP/bledy")"; then
    blad "psql na starym serwerze: $(tail -n 2 "$TMP/bledy")"
    dziala=0
  fi
  if ! zdalnie "${gotowy_n[@]}" 2>/dev/null; then
    blad "klaster na $HOST nie przyjmuje połączeń ($NOWE_GNIAZDO, port $NOWY_PORT) — po przenies-baze.sh" \
      "ma działać sam klaster, bez usług aplikacji"
    dziala=0
  elif ! wynik_n="$(zdalnie "${psql_n[@]}" <<< "$sql" 2>"$TMP/bledy")"; then
    blad "psql na nowym serwerze: $(tail -n 2 "$TMP/bledy")"
    dziala=0
  fi
  [ "$dziala" -eq 1 ] || return 0
  porownaj_liczby "$wynik_s" "$wynik_n"
}

sekcja_plikow() {
  local i para s n suma_s=0 suma_n=0 pary=0
  echo
  echo "-- 3. Liczby plików w parach 'pliki' (rsync --list-only, te same wykluczenia po obu stronach)"
  for i in "${!M_ZRODLO[@]}"; do
    [ "${M_KONTROLA[$i]}" = pliki ] || continue
    para="${M_ZRODLO[$i]} → ${M_CEL[$i]}"
    wykluczenia "${M_POMIN[$i]}"
    polecenia_pary "${M_ZRODLO[$i]}" "${M_CEL[$i]}"
    if [ "$SPRAWDZ" -eq 1 ]; then
      echo "   $para"
      pokaz "${P_LISTA_STARA[@]}"
      pokaz "${P_LISTA_NOWA[@]}"
      continue
    fi
    : > "$TMP/bledy"
    if ! s="$(liczba_plikow_starych "${M_ZRODLO[$i]}")"; then
      blad "$para — nie da się policzyć plików na starym serwerze: $(tail -n 1 "$TMP/bledy")"
      continue
    fi
    if ! n="$(liczba_plikow_nowych "${M_CEL[$i]}")"; then
      blad "$para — nie da się policzyć plików na nowym serwerze: $(tail -n 1 "$TMP/bledy")"
      continue
    fi
    pary=$((pary + 1))
    suma_s=$((suma_s + s))
    suma_n=$((suma_n + n))
    if [ "$s" = "$n" ]; then ok "$para: $s = $n"; else roznica "$para: $s ≠ $n (stary ≠ nowy)"; fi
  done
  if [ "$SPRAWDZ" -eq 0 ] && [ "$pary" -gt 0 ]; then
    echo "              razem w policzonych parach: stary $suma_s, nowy $suma_n"
  fi
}

# --- wywołanie ---

while [ $# -gt 0 ]; do
  opcja="$1"
  case "$opcja" in
    --sprawdz) SPRAWDZ=1; shift; continue ;;
    -h|--help) pomoc; exit 0 ;;
    --*) [ $# -ge 2 ] && [ -n "$2" ] || zle "$opcja wymaga wartości albo jest nieznana." ;;
    *) zle "nieznany argument: $opcja" ;;
  esac
  wartosc="$2"
  shift 2
  case "$opcja" in
    --host) HOST="$wartosc" ;;
    --konto) KONTO="$wartosc" ;;
    --klucz) KLUCZ="$wartosc" ;;
    --znane-hosty) ZNANE_HOSTY="$wartosc" ;;
    --stary-korzen) STARY="${wartosc%/}" ;;
    --nowy-korzen) NOWY="${wartosc%/}" ;;
    --stare-gniazdo) STARE_GNIAZDO="$wartosc" ;;
    --nowe-gniazdo) NOWE_GNIAZDO="$wartosc" ;;
    --stary-port) STARY_PORT="$wartosc" ;;
    --nowy-port) NOWY_PORT="$wartosc" ;;
    --stary-wlasciciel) STARY_WLASCICIEL="$wartosc" ;;
    --nowy-wlasciciel) NOWY_WLASCICIEL="$wartosc" ;;
    --baza) BAZA="$wartosc" ;;
    --pg-bin) PG_BIN="$wartosc" ;;
    --pg-lib) PG_LIB="$wartosc" ;;
    --pg-bin-celu) PG_BIN_CELU="$wartosc" ;;
    --pg-lib-celu) PG_LIB_CELU="$wartosc" ;;
    --mapowanie) MAPOWANIE="$wartosc" ;;
    --tabele) TABELE="$wartosc" ;;
    --uslugi) USLUGI="$wartosc" ;;
    --dziennik) DZIENNIK="$wartosc" ;;
    *) zle "nieznany argument: $opcja" ;;
  esac
done

[ -n "$STARE_GNIAZDO" ] || STARE_GNIAZDO="$STARY/dane/run"
[ -n "$NOWE_GNIAZDO" ] || NOWE_GNIAZDO="$NOWY/produkcja/dane/run"
[ -n "$DZIENNIK" ] || DZIENNIK="$REPO/.tmp/przeprowadzka/dzienniki/sprawdz-przeniesienie-$ZNACZNIK.log"

# Ścieżki trafiają do poleceń zdalnych i do opcji -e rsync, więc tylko bezpieczne znaki.
sciezka() {
  [[ "$2" =~ ^/[A-Za-z0-9._+/-]*$ ]] || zle "$1: potrzebna ścieżka bezwzględna ze znaków A-Z a-z 0-9 . _ + - / ($2)"
}
sciezka --klucz "$KLUCZ"
sciezka --znane-hosty "$ZNANE_HOSTY"
sciezka --stary-korzen "$STARY"
sciezka --nowy-korzen "$NOWY"
sciezka --stare-gniazdo "$STARE_GNIAZDO"
sciezka --nowe-gniazdo "$NOWE_GNIAZDO"
sciezka --pg-bin "$PG_BIN"
sciezka --pg-lib "$PG_LIB"
sciezka --pg-bin-celu "$PG_BIN_CELU"
sciezka --pg-lib-celu "$PG_LIB_CELU"
[[ "$HOST" =~ ^[A-Za-z0-9.:-]+$ ]] || zle "--host: niedozwolone znaki ($HOST)"
for nazwa in "$KONTO" "$STARY_WLASCICIEL" "$NOWY_WLASCICIEL"; do
  [[ "$nazwa" =~ ^[a-z_][a-z0-9_-]*$ ]] || zle "niedozwolona nazwa konta: $nazwa"
done
[[ "$BAZA" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || zle "--baza: niedozwolona nazwa bazy ($BAZA)"
[[ "$STARY_PORT" =~ ^[0-9]+$ && "$NOWY_PORT" =~ ^[0-9]+$ ]] || zle "port musi być liczbą"
read -r -a USLUGI_LISTA <<< "$USLUGI"
for jednostka in "${USLUGI_LISTA[@]}"; do
  [[ "$jednostka" =~ ^[A-Za-z0-9@._-]+$ ]] || zle "--uslugi: niedozwolona nazwa jednostki $jednostka"
done
[ -r "$MAPOWANIE" ] || zle "nie ma pliku mapowania $MAPOWANIE (--mapowanie)"
[ -r "$TABELE" ] || zle "nie ma wykazu tabel $TABELE (--tabele)"

M_ZRODLO=()
M_CEL=()
M_KONTROLA=()
M_POMIN=()
M_OPIS=()
WZGLEDNA='^[A-Za-z0-9._+-]+(/[A-Za-z0-9._+-]+)*$'
WZORZEC='^[A-Za-z0-9._+*?/-]+$'
nr=0
while IFS= read -r wiersz || [ -n "$wiersz" ]; do
  nr=$((nr + 1))
  wiersz="${wiersz%$'\r'}"
  case "$wiersz" in '' | '#'*) continue ;; esac
  IFS=$'\t' read -r zrodlo cel kontrola pomin rozne opis _ <<< "$wiersz"
  gdzie="${MAPOWANIE##*/}:$nr"
  [ -n "${opis:-}" ] || zle "$gdzie: za mało pól (zrodlo, cel, kontrola, pomin, rozne, opis — rozdzielone tabulatorem)"
  # Pozycje zostające na starym serwerze (cel „-”) nie mają czego porównywać.
  [ "$cel" != - ] || continue
  for s in "$zrodlo" "$cel"; do
    [[ "$s" =~ $WZGLEDNA && "/$s/" != */../* && "/$s/" != */./* ]] || zle "$gdzie: zła ścieżka względna '$s'"
  done
  case "$kontrola" in
    pliki | tresc | brak) ;;
    *) zle "$gdzie: kontrola '$kontrola' (dozwolone: pliki, tresc, brak)" ;;
  esac
  # Porównanie pomija i to, co nie jechało (pomin), i to, co na nowym serwerze zmieniają
  # kolejne kroki (rozne), np. config.php Nextcloud po przenies-chmure.sh.
  wykl=""
  for pole in "$pomin" "$rozne"; do
    [ "$pole" != - ] || continue
    IFS=, read -r -a wzorce <<< "$pole"
    for w in "${wzorce[@]}"; do
      [[ "$w" =~ $WZORZEC ]] || zle "$gdzie: zły wzorzec wykluczenia '$w'"
    done
    wykl+="${wykl:+,}$pole"
  done
  M_ZRODLO+=("$zrodlo")
  M_CEL+=("$cel")
  M_KONTROLA+=("$kontrola")
  M_POMIN+=("${wykl:--}")
  M_OPIS+=("${opis:-}")
done < "$MAPOWANIE"
[ "${#M_ZRODLO[@]}" -gt 0 ] || zle "mapowanie $MAPOWANIE nie ma żadnej pary"

TABELE_LICZ=()
nr=0
while IFS= read -r wiersz || [ -n "$wiersz" ]; do
  nr=$((nr + 1))
  wiersz="${wiersz%$'\r'}"
  case "$wiersz" in '' | '#'*) continue ;; esac
  IFS=$'\t' read -r tabela kontrola _ <<< "$wiersz"
  gdzie="${TABELE##*/}:$nr"
  [[ "$tabela" =~ ^[a-z_][a-z0-9_]*$ ]] || zle "$gdzie: zła nazwa tabeli '$tabela'"
  case "${kontrola:-}" in
    liczba) TABELE_LICZ+=("$tabela") ;;
    pomin) ;;
    *) zle "$gdzie: kontrola '${kontrola:-}' (dozwolone: liczba, pomin)" ;;
  esac
done < "$TABELE"
[ "${#TABELE_LICZ[@]}" -gt 0 ] || zle "wykaz $TABELE nie ma tabel do policzenia"

CEL_ZDALNY="$KONTO@$HOST"
SSH_E="ssh -i $KLUCZ -F /dev/null -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes"
SSH_E+=" -o UserKnownHostsFile=$ZNANE_HOSTY -o ConnectTimeout=15 -o ServerAliveInterval=30"
read -r -a SSH_CMD <<< "$SSH_E"
ZDALNY_RSYNC="sudo -n rsync"
# Bez -t, -p, -o, -g: właściciele i prawa są na nowym serwerze nadane od nowa, porównujemy treść.
RSYNC_OPCJE=(--recursive --links --info=nonreg0)

mkdir -p "$(dirname "$DZIENNIK")"
exec > >(tee -a "$DZIENNIK") 2>&1
TEE_PID=$!
trap sprzataj EXIT

echo "== Kontrola przeniesienia danych Danaco Nexus ($ZNACZNIK)"
if [ "$SPRAWDZ" -eq 1 ]; then
  echo "   tryb:      plan (--sprawdz) — niczego nie uruchamia"
else
  echo "   tryb:      kontrola (tylko odczyt)"
fi
echo "   stary:     $STARY (serwer $(hostname -s 2>/dev/null || echo '?'))"
echo "   nowy:      $CEL_ZDALNY:$NOWY"
echo "   baza:      $BAZA — stary: $STARY_WLASCICIEL, $STARE_GNIAZDO:$STARY_PORT;" \
  "nowy: $NOWY_WLASCICIEL, $NOWE_GNIAZDO:$NOWY_PORT"
echo "   wykazy:    $MAPOWANIE, $TABELE"
echo "   dziennik:  $DZIENNIK"

if [ "$SPRAWDZ" -eq 0 ]; then
  TMP="$(mktemp -d)"
fi

warunki
sekcja_tresci
sekcja_bazy
sekcja_plikow

echo
if [ "$SPRAWDZ" -eq 1 ]; then
  echo "== Plan gotowy — nic nie zostało uruchomione (kod 0)"
  exit 0
fi
echo "== Wynik: różnice $ROZNICE, kontrole niewykonane $BLEDY, pary bez kontroli $POMINIETE"
if [ "$ROZNICE" -eq 0 ] && [ "$BLEDY" -eq 0 ]; then
  echo "   BEZ RÓŻNIC — kod 0"
  exit 0
fi
echo "   SĄ RÓŻNICE albo kontrola jest niepełna — kod 1 (szczegóły wyżej i w $DZIENNIK)"
exit 1
