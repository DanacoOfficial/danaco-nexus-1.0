#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Przesuwa wersję aplikacji o etap: magazyn wersji → przedsionek → produkcja.
#
#   wydania/wypchnij.sh <aplikacja> staging [znacznik]              — najnowsza albo wskazana wersja
#   wydania/wypchnij.sh <aplikacja> production [znacznik] [--pilne] — to, co stoi w stagingu,
#                                                                     albo wskazana wersja
# Dawne nazwy etapów przedsionek (staging) i produkcja (production) są nadal przyjmowane.
#
# Przedsionek służy wyłącznie testowi end-to-end; po udanym teście wersja od razu idzie na produkcję,
# bez okresu oczekiwania. Promocja na produkcję przesuwa dotychczasową wersję do przywracanie/1,
# starsze o jedno miejsce dalej (ILE_PUNKTOW, domyślnie 20), a cofnięcie robi cofnij.sh.
#
# Warunki i kroki:
#   - odmowa wersji z podglad=tak (zbuduj.sh --podglad) i wersji niezgodnej z MANIFEST.sha256;
#   - na produkcję tylko commit z gałęzi źródłowej (GALAZ_ZRODLOWA), kontrola=pelna w WYDANIE-ZRODLO
#     i zielone testy E2E platformy tej wersji w przedsionku; te warunki omija --pilne, zapisane w dzienniku;
#   - kontrole aplikacji (hak kontrole_etapu_aplikacji wersji) i, przy SPRAWDZ_PLATFORME=1,
#     porównanie jednostek systemd i konfiguracji Caddy z repozytorium/platforma (ostrzeżenie);
#   - przed przełączeniem produkcji hak przed_przelaczeniem_aplikacji (np. schemat bazy);
#   - cały przebieg trzyma jedną blokadę zmian etapów (zablokuj_etapy, wspólną z cofnij.sh);
#   - po przeładowaniu jednostek hak po_przelaczeniu_aplikacji wersji (np. przeładowanie serwera Caddy)
#     i test dymny (dym.sh); na produkcji porażka któregokolwiek cofa wersję (cofnij.sh 1), wysyła
#     powiadomienie i kończy się kodem 1;
#   - w przedsionku po teście dymnym testy E2E platformy (e2e.sh przedsionek, inne polecenie: WYDANIA_E2E);
#     zielone zapisują znacznik wersji w $DZIENNIKI/staging/e2e-zielone, czerwone kończą się kodem 1;
#   - po udanej produkcji: tag <PREFIKS_TAGU><znacznik> (domyślnie wydanie-<aplikacja>-<znacznik>)
#     na commicie wersji w repozytorium (monorepo; push tagu, gdy gałąź źródłowa jest zdalna). Kod
#     wersji już jest w repozytorium — wersja powstaje z jego commita, więc nic się nie scala.
# Dziennik: $DZIENNIKI/<etap>/promocje.log.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
case "${1:-}" in -h | --help)
  sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
if ! normalize_stage "${2:-}"; then
  if [ -z "${2:-}" ]; then
    echo "Podaj etap: staging albo production (dawne nazwy: przedsionek albo produkcja)." >&2
  else
    echo "Nieznany etap: $2 (staging albo production; dawne nazwy: przedsionek albo produkcja)." >&2
  fi
  exit 2
fi
shift 2
ZNACZNIK=""
PILNE=0
for argument in "$@"; do
  case "$argument" in
    --pilne) PILNE=1 ;;
    -*)
      echo "Nieznana opcja: $argument (znana: --pilne)" >&2
      exit 2
      ;;
    *)
      [ -z "$ZNACZNIK" ] || {
        echo "Podaj jeden znacznik wersji, nie kilka." >&2
        exit 2
      }
      ZNACZNIK="$argument"
      ;;
  esac
done

DZIENNIK_PROMOCJI="$(dziennik_etapu "$ETAP")/promocje.log"
# Wiersz dziennika promocji: czas, etap, treść. Na ekran idzie to samo.
mow() {
  printf '%s\n' "$*" >&2
  printf '%s [%s] %s\n' "$(date -Is)" "$ETAP" "$*" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
}
zlecil() { printf '%s' "${SUDO_USER:-$(id -un)}"; }

pole_zrodla() { sed -n "s/^$2=//p" "$WERSJE/$1/WYDANIE-ZRODLO" 2>/dev/null | head -n 1; }
commit_wersji() {
  local commit
  commit="$(head -n 1 "$WERSJE/$1/WYDANIE-COMMIT" 2>/dev/null || true)"
  if [ -n "$commit" ] && [ "$commit" != brak ]; then printf '%s\n' "$commit"; fi
}

odmow_podgladu() {
  if [ "$(pole_zrodla "$1" podglad)" = tak ]; then
    mow "ODMOWA: $1 to podgląd (podglad=tak w WYDANIE-ZRODLO) — nie trafia do przedsionka ani na produkcję"
    exit 1
  fi
}

# Wersja nie zmieniła się od budowy: sumy z MANIFEST.sha256, suma samego manifestu w dzienniku.
sprawdz_manifest() {
  local wersja="$WERSJE/$1"
  if [ ! -f "$wersja/MANIFEST.sha256" ]; then
    mow "UWAGA: $1 nie ma MANIFEST.sha256 — integralności nie sprawdzono"
    return 0
  fi
  if ! (cd "$wersja" && sha256sum --quiet --strict -c MANIFEST.sha256) >>"$DZIENNIK_PROMOCJI" 2>&1; then
    mow "ODMOWA: pliki wersji $1 różnią się od MANIFEST.sha256 — wersja zmieniła się po budowie (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
  mow "manifest $1: zgodny, sha256 manifestu $(sha256sum "$wersja/MANIFEST.sha256" | cut -d' ' -f1)"
}

# Na produkcję tylko commit z gałęzi źródłowej; stan zdalnej gałęzi odświeżony, jeśli się da.
sprawdz_galaz_zrodlowa() {
  local commit zdalne
  commit="$(commit_wersji "$1")"
  zdalne="$(zdalne_galezi_zrodlowej)"
  if [ -n "$zdalne" ]; then
    git_jako_wlasciciel "$KOD" fetch --quiet "$zdalne" 2>/dev/null ||
      mow "UWAGA: git fetch $zdalne nie powiódł się — sprawdzam wobec ostatniego pobranego $GALAZ_ZRODLOWA"
  fi
  if [ -n "$commit" ] && git_jako_wlasciciel "$KOD" merge-base --is-ancestor "$commit" "$GALAZ_ZRODLOWA" 2>/dev/null; then
    mow "wersja $1: commit ${commit:0:12} jest na $GALAZ_ZRODLOWA"
    return 0
  fi
  if [ "$PILNE" -eq 1 ]; then
    mow "PILNE: $1 (commit ${commit:-nieznany}) spoza $GALAZ_ZRODLOWA — promocja w trybie pilnym, zlecił $(zlecil)"
    return 0
  fi
  mow "ODMOWA: commit ${commit:-nieznany} wersji $1 nie jest na $GALAZ_ZRODLOWA — na produkcję trafiają tylko commity z gałęzi źródłowej (tryb pilny: --pilne)"
  exit 1
}

# Na produkcję tylko wersja po pełnej kontroli, nie po wyborze testów zmienionych ani --bez-kontroli.
# Wersje zbudowane przed 17.10.2026 mają to pole pod dawną nazwą (katalog releases/ się nie zmienia).
sprawdz_kontrole() {
  local kontrola
  kontrola="$(pole_zrodla "$1" kontrola || true)"
  [ -n "$kontrola" ] || kontrola="$(pole_zrodla "$1" bramka || true)"
  if [ "$kontrola" = pelna ]; then
    mow "kontrola: wersja $1 przeszła pełną kontrolę"
    return 0
  fi
  if [ "$PILNE" -eq 1 ]; then
    mow "PILNE: $1 bez pełnej kontroli (kontrola=${kontrola:-brak}) — promocja w trybie pilnym, zlecił $(zlecil)"
    return 0
  fi
  mow "ODMOWA: wersja $1 nie przeszła pełnej kontroli (kontrola=${kontrola:-brak}) — zbuduj ją z pełną kontrolą (tryb pilny: --pilne)"
  exit 1
}

# Testy E2E platformy na przedsionku: logowanie konta testowego Home do aplikacji (e2e.sh). Zielony
# wynik zapisuje znacznik wersji — tylko ta wersja przechodzi potem na produkcję bez --pilne.
PLIK_E2E_ZIELONE="$(dziennik_etapu przedsionek)/e2e-zielone"
testy_e2e() {
  local wynik kod=0
  local -a polecenie=(bash "$SKRYPTY/e2e.sh")
  if [ -n "${WYDANIA_E2E:-}" ]; then read -ra polecenie <<<"$WYDANIA_E2E"; fi
  wynik="$("${polecenie[@]}" przedsionek 2>&1)" || kod=$?
  printf '%s\n' "$wynik" >&2
  printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [przedsionek] e2e: /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
  if [ "$kod" -ne 0 ]; then
    mow "BŁĄD: testy E2E platformy na przedsionku nie przeszły (kod $kod) — $1 nie nadaje się do promocji"
    return 1
  fi
  printf '%s\n' "$1" >"$PLIK_E2E_ZIELONE"
  mow "testy E2E platformy na przedsionku: zielone dla $1"
}

# Na produkcję tylko wersja, dla której testy E2E w przedsionku były zielone (ostatni zielony przebieg).
sprawdz_e2e() {
  local zielona=""
  if [ -f "$PLIK_E2E_ZIELONE" ]; then zielona="$(head -n 1 "$PLIK_E2E_ZIELONE")"; fi
  if [ -n "$zielona" ] && [ "$zielona" = "$1" ]; then
    mow "testy E2E: wersja $1 przeszła je w przedsionku"
    return 0
  fi
  if [ "$PILNE" -eq 1 ]; then
    mow "PILNE: $1 bez zielonych testów E2E w przedsionku — promocja w trybie pilnym, zlecił $(zlecil)"
    return 0
  fi
  mow "ODMOWA: wersja $1 nie ma zielonych testów E2E w przedsionku (ostatnio zielona: ${zielona:-żadna}) — najpierw $SKRYPTY/wypchnij.sh $APLIKACJA przedsionek $1 (tryb pilny: --pilne)"
  exit 1
}

# Jednostki systemd i serwer Caddy nie są częścią wersji: źródłem jest platforma repozytorium głównego,
# na serwer trafiają przez repozytorium konfiguracji serwera i danaco-config-deploy. Rozjazd to ostrzeżenie.
porownaj_platforme() {
  [ "${SPRAWDZ_PLATFORME:-0}" = 1 ] || return 0
  local platforma="$REPOZYTORIUM_GLOWNE/platforma" katalog wynik rozne plik nazwa
  local renderer="$platforma/jednostki/renderuj.py"
  local wartosci="$platforma/kontrole/wartosci-${WYDANIA_SERWER:-ns341156}.env"
  katalog="${WYDANIA_JEDNOSTKI_SYSTEMD:-/etc/systemd/system}"
  if [ ! -f "$renderer" ] || [ ! -f "$wartosci" ]; then
    mow "jednostki systemd: brak $renderer albo $wartosci — porównanie pominięte"
  elif wynik="$(python3 "$renderer" --wartosci "$wartosci" --do "$katalog" --sprawdz 2>&1)"; then
    mow "jednostki systemd: zgodne z repozytorium/platforma/jednostki"
  else
    printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [$ETAP] /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
    rozne="$(printf '%s\n' "$wynik" | sed -n 's/^\(RÓŻNICA\|BRAK\|Błąd:\) *//p' | paste -sd' ' -)"
    mow "UWAGA: jednostki systemd w $katalog różnią się od repozytorium/platforma/jednostki: $rozne — szczegóły: $DZIENNIK_PROMOCJI"
  fi
  katalog="${WYDANIA_CADDY_WITRYNY:-/danaco-nexus/danaco-config/danaco-server-config/services/caddy/nexus/sites}"
  rozne=()
  for plik in "$platforma"/caddy/*.caddy; do
    [ -f "$plik" ] || continue
    nazwa="$(basename "$plik")"
    [ -e "$katalog/$nazwa" ] || continue
    if [ ! -r "$katalog/$nazwa" ]; then
      mow "UWAGA: nie mogę przeczytać $katalog/$nazwa — konfiguracji serwera Caddy nie porównano"
      continue
    fi
    cmp -s "$plik" "$katalog/$nazwa" || rozne+=("$nazwa")
  done
  if [ ${#rozne[@]} -gt 0 ]; then
    mow "UWAGA: konfiguracja serwera Caddy w repozytorium/platforma/caddy różni się od $katalog: ${rozne[*]}"
  fi
}

# Jednostki systemd to kopie wyrenderowanych szablonów, a nie dowiązania: wersja ich nie zmienia.
przeladuj() {
  [ $# -gt 0 ] || return 0
  systemctl daemon-reload 2>/dev/null || sudo systemctl daemon-reload
  local plik bledy=0
  for jednostka in "$@"; do
    # Instancja szablonu (np. danaco-nexus-one@staging.service) ma plik szablonu danaco-nexus-one@.service:
    # list-unit-files nie wypisuje instancji.
    plik="$jednostka"
    case "$jednostka" in *@?*.*) plik="${jednostka%%@*}@.${jednostka##*.}" ;; esac
    # Brak jednostki nie jest błędem wypchnięcia, ale musi być widoczny.
    if [ -z "$(systemctl list-unit-files --no-legend "$plik" 2>/dev/null)" ]; then
      mow "pominięto: nie ma jednostki $jednostka"
      continue
    fi
    # Porażka jednej jednostki nie przerywa restartu pozostałych; wynik zbiorczy decyduje wołający
    # (na produkcji: automatyczne cofnięcie, zamiast wyjścia z set -e na nowej wersji bez cofnięcia).
    systemctl restart "$jednostka" 2>/dev/null || sudo systemctl restart "$jednostka" || {
      mow "BŁĄD: restart $jednostka nie powiódł się"
      bledy=1
    }
  done
  return "$bledy"
}

# Hak aplikacji po przełączeniu etapu; jego komunikaty idą na ekran i do dziennika promocji.
po_przelaczeniu() {
  local wynik kod=0
  wynik="$(po_przelaczeniu_aplikacji "$1" 2>&1)" || kod=$?
  if [ -n "$wynik" ]; then
    printf '%s\n' "$wynik" >&2
    printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [$ETAP] /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
  fi
  return "$kod"
}

test_dymny() {
  local wynik kod=0
  wynik="$(bash "$SKRYPTY/dym.sh" "$APLIKACJA" "$1" 2>&1)" || kod=$?
  printf '%s\n' "$wynik" >&2
  printf '%s\n' "$wynik" | sed "s/^/$(date -Is) [$1] /" >>"$DZIENNIK_PROMOCJI" 2>/dev/null || true
  return "$kod"
}

# Powiadomienie tą samą drogą co awarie usług: sendmail do aliasu root.
powiadom() {
  local adresat="${DANACO_POWIADOM_DO:-root}"
  if ! command -v sendmail >/dev/null 2>&1; then
    mow "UWAGA: brak sendmail — powiadomienie tylko w dzienniku promocji"
    return 0
  fi
  if printf 'To: %s\nSubject: [%s] %s\nContent-Type: text/plain; charset=UTF-8\n\n%s\n' \
    "$adresat" "$(hostname)" "$1" "$2" | sendmail -t 2>/dev/null; then
    mow "powiadomienie wysłane do $adresat: $1"
  else
    mow "UWAGA: powiadomienie nie wyszło (sendmail): $1"
  fi
}

oznacz_wydanie() {
  local commit="$1" nazwa="$PREFIKS_TAGU$2" zdalne
  if [ -z "$commit" ]; then
    mow "tag: commit wersji nieznany — bez tagu $nazwa"
    return 0
  fi
  if ! git_jako_wlasciciel "$KOD" tag -a "$nazwa" "$commit" -m "Wydanie $APLIKACJA $2 na produkcji ($(date -Is))" 2>/dev/null; then
    mow "UWAGA: tag $nazwa nie powstał (już jest albo brak repozytorium)"
    return 0
  fi
  zdalne="$(zdalne_galezi_zrodlowej)"
  [ -n "$zdalne" ] || {
    mow "tag $nazwa w $KOD"
    return 0
  }
  if git_jako_wlasciciel "$KOD" push --quiet "$zdalne" "refs/tags/$nazwa" 2>/dev/null; then
    mow "tag $nazwa wypchnięty do $zdalne"
  else
    mow "UWAGA: tag $nazwa bez wypchnięcia — git -C $KOD push $zdalne $nazwa"
  fi
}

case "$ETAP" in
  przedsionek)
    # Przed wyborem wersji: równoległa promocja czyta wersję z dowiązania przedsionka.
    zablokuj_etapy
    if [ -z "$ZNACZNIK" ]; then
      # Katalog <znacznik>.tmp zostaje po przerwanej budowie — to nie jest wersja.
      ZNACZNIK="$(lista_wersji | grep -v '\.tmp$' | tail -1 || true)"
    fi
    if [ -z "$ZNACZNIK" ] || [ ! -d "$WERSJE/$ZNACZNIK" ]; then
      echo "Nie ma wersji $ZNACZNIK." >&2
      exit 1
    fi
    [ -d "${PRZEDSIONEK%/*}" ] || {
      echo "Nie ma katalogu ${PRZEDSIONEK%/*} (zakłada go instalacja)." >&2
      exit 1
    }
    wczytaj_haki_wersji "$ZNACZNIK"
    odmow_podgladu "$ZNACZNIK"
    sprawdz_manifest "$ZNACZNIK"
    kontrole_etapu_aplikacji "$ZNACZNIK"
    porownaj_platforme
    przestaw "$PRZEDSIONEK" "$WERSJE/$ZNACZNIK"
    przeladuj "${STAGING_UNITS[@]}"
    if ! po_przelaczeniu "$ZNACZNIK"; then
      mow "BŁĄD: krok po przełączeniu przedsionka (hak po_przelaczeniu_aplikacji) nie przeszedł — $ZNACZNIK nie nadaje się do promocji"
      exit 1
    fi
    # Przedsionek nie cofa się sam: zepsutą wersję trzeba móc obejrzeć (dzienniki jednostek).
    if ! test_dymny przedsionek; then
      mow "BŁĄD: test dymny przedsionka nie przeszedł — $ZNACZNIK nie nadaje się do promocji"
      exit 1
    fi
    testy_e2e "$ZNACZNIK" || exit 1
    mow "przedsionek: $ZNACZNIK${STAGING_URL:+ → $STAGING_URL} (testy E2E zielone, dalej: $SKRYPTY/wypchnij.sh $APLIKACJA production)"
    ;;
  produkcja)
    zablokuj_etapy
    if [ -z "$ZNACZNIK" ]; then
      ZNACZNIK="$(znacznik_z "$PRZEDSIONEK")"
      [ -n "$ZNACZNIK" ] || {
        echo "Przedsionek jest pusty — najpierw wypchnij tam wersję." >&2
        exit 1
      }
    fi
    [ -d "$WERSJE/$ZNACZNIK" ] || {
      echo "Nie ma wersji $ZNACZNIK." >&2
      exit 1
    }
    [ -d "${BIEZACA%/*}" ] || {
      echo "Nie ma katalogu ${BIEZACA%/*} (zakłada go instalacja)." >&2
      exit 1
    }
    wczytaj_haki_wersji "$ZNACZNIK"
    odmow_podgladu "$ZNACZNIK"
    sprawdz_manifest "$ZNACZNIK"
    sprawdz_galaz_zrodlowa "$ZNACZNIK"
    sprawdz_kontrole "$ZNACZNIK"
    sprawdz_e2e "$ZNACZNIK"
    kontrole_etapu_aplikacji "$ZNACZNIK"
    porownaj_platforme
    przed_przelaczeniem_aplikacji "$ZNACZNIK"
    COMMIT="$(commit_wersji "$ZNACZNIK")"
    # Najpierw lista, potem bieżąca: przerwanie w połowie zostawia najwyżej wersję wpisaną dwa razy,
    # a nie wersję, na którą nic nie wskazuje — taką usunęłoby sprzątanie. Promowana wersja znika
    # z listy, jeśli na niej była (lista to wersje sprzed bieżącej).
    mapfile -t LISTA < <({
      znacznik_z "$BIEZACA"
      punkty_przywracania 1
    } | grep -vxF -e "$ZNACZNIK" | bez_powtorzen)
    zapisz_punkty_przywracania "${LISTA[@]}"
    przestaw "$BIEZACA" "$WERSJE/$ZNACZNIK"
    COFNIECIE="$(znacznik_z "$PRZYWRACANIE/1")"
    NIEUDANE=""
    if ! przeladuj "${PRODUCTION_UNITS[@]}"; then
      NIEUDANE="restart jednostek produkcji"
    elif ! po_przelaczeniu "$ZNACZNIK"; then
      NIEUDANE="krok po przełączeniu produkcji (hak po_przelaczeniu_aplikacji)"
    elif ! test_dymny produkcja; then
      NIEUDANE="test dymny produkcji"
    fi
    if [ -n "$NIEUDANE" ]; then
      if [ -n "$COFNIECIE" ]; then
        mow "BŁĄD: $NIEUDANE nie przeszedł — automatyczne cofnięcie $ZNACZNIK → $COFNIECIE"
        bash "$SKRYPTY/cofnij.sh" "$APLIKACJA" 1 >&2 || mow "BŁĄD: cofnięcie nie powiodło się — sprawdź produkcję ręcznie"
        test_dymny produkcja || mow "BŁĄD: po cofnięciu produkcja też nie przechodzi testu dymnego"
        powiadom "$APLIKACJA produkcja: wydanie $ZNACZNIK cofnięte do $COFNIECIE" \
          "Wydanie $ZNACZNIK: $NIEUDANE nie przeszedł; produkcja wróciła do $COFNIECIE. Dziennik: $DZIENNIK_PROMOCJI"
      else
        mow "BŁĄD: $NIEUDANE nie przeszedł, a nie ma punktu przywracania"
        powiadom "$APLIKACJA produkcja: wydanie $ZNACZNIK nie działa" \
          "Wydanie $ZNACZNIK: $NIEUDANE nie przeszedł i nie ma wersji do cofnięcia. Dziennik: $DZIENNIK_PROMOCJI"
      fi
      exit 1
    fi
    oznacz_wydanie "$COMMIT" "$ZNACZNIK"
    mow "produkcja: $ZNACZNIK${PRODUCTION_URL:+ → $PRODUCTION_URL} (przywracanie/1: ${COFNIECIE:-brak})"
    ;;
esac
