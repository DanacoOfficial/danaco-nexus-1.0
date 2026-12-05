#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Buduje wersję aplikacji: gotowy, niezmienny artefakt w <aplikacja>/wersje/<znacznik>.
#
#   deploy/server-release/build.sh <aplikacja> [--bez-kontroli] [--podglad] [--kod KATALOG] [--ref REF]
#
# Bez --kod budowa idzie w katalogu aplikacji (PREFIKS_REPOZYTORIUM) czystej kopii repozytorium na
# gałęzi źródłowej (GALAZ_ZRODLOWA z konfiguracji, zwykle origin/main; inny commit: --ref),
# zakładanej przez build-copy.sh i usuwanej po budowie. --kod buduje we wskazanym katalogu
# aplikacji (np. podgląd z drzewa roboczego: <repozytorium>/<PREFIKS_REPOZYTORIUM>). Ostatni wiersz
# wyjścia to znacznik wersji, np. 2026-10-06_1858_nr-12.
#
# Wersja powstaje wyłącznie ze stanu zatwierdzonego: drzewo bez zmian i bez plików nieśledzonych,
# commit na gałęzi źródłowej albo na gałęzi zdalnej, a kontrola nie może zmienić pliku śledzonego.
# --podglad buduje mimo to wersję do obejrzenia (WYDANIE-ZRODLO: podglad=tak); takiej wersji
# promote.sh nie wystawia. --bez-kontroli pomija testy (tylko awaryjnie; kontrola=pominieta).
#
# Część właściwa aplikacji (kontrola, budowa, skład artefaktu) to haki z pliku HAKI drzewa budowy
# (layout.sh). Wspólna część dokłada: blokadę budowy, nazwę wersji, WYDANIE-COMMIT, WYDANIE-ZRODLO
# (z kontrola=pelna|czesciowa|pominieta), WYDANIE-ZMIANY, WYDANIE-DATA, MANIFEST.sha256, utwardzenie
# (root, bez prawa zapisu; UTWARDZ=0 w konfiguracji albo WYDANIA_UTWARDZ=0 pomija) i twarde
# dowiązania plików wspólnych z poprzednimi wersjami. Dziennik: $DZIENNIKI/budowa/wydanie-<znacznik>.log.

# shellcheck source-path=SCRIPTDIR
# -E: pułapka ERR obejmuje też haki aplikacji (funkcje), żeby przerwanie mówiło, gdzie stanęło.
set -Eeuo pipefail

# shellcheck source=layout.sh
. "$(dirname "${BASH_SOURCE[0]}")/layout.sh"
case "${1:-}" in -h | --help)
  sed -n '3,22p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
  ;;
esac
wczytaj_aplikacje "${1:-}"
shift

BEZ_KONTROLI=""
PODGLAD=0
KORZEN_KODU=""
REF=""
while [ $# -gt 0 ]; do
  case "$1" in
    --bez-kontroli)
      BEZ_KONTROLI=--bez-kontroli
      shift
      ;;
    --podglad)
      PODGLAD=1
      shift
      ;;
    --kod)
      KORZEN_KODU="${2:?--kod wymaga katalogu}"
      shift 2
      ;;
    --ref)
      REF="${2:?--ref wymaga nazwy albo commita}"
      shift 2
      ;;
    -h | --help)
      sed -n '3,22p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Nieznany argument: $1 (znane: --bez-kontroli, --podglad, --kod, --ref)" >&2
      exit 2
      ;;
  esac
done
[ -z "$KORZEN_KODU" ] || [ -z "$REF" ] || {
  echo "--ref dotyczy kopii do budowy, nie --kod." >&2
  exit 2
}

# Wersję czytają usługi, a pisze wyłącznie konto budujące: bez prawa zapisu dla innych.
umask 022
mkdir -p "$WERSJE" "$KATALOG_BLOKAD"

# Jedna budowa aplikacji naraz: dwa przebiegi testów zakleszczają się na wspólnych zasobach,
# a numer wersji liczy się pod blokadą. KONTROLA_LOCK wskazuje inną blokadę, gdy poprzednia budowa
# wisi na testach i trzyma blokadę (nazwa bez ukośnika to plik w $KATALOG_BLOKAD).
BLOKADA="${KONTROLA_LOCK:-.kontrola.lock}"
case "$BLOKADA" in
  */*) ;;
  *) BLOKADA="$KATALOG_BLOKAD/$BLOKADA" ;;
esac
exec 9>"$BLOKADA"
if ! flock -n 9; then
  echo "Inna budowa $APLIKACJA już trwa — poczekaj na jej koniec." >&2
  echo "Jeżeli poprzednia budowa wisi, wskaż inną blokadę: KONTROLA_LOCK=... $0 $APLIKACJA" >&2
  exit 1
fi

# Kopia do budowy, usuwana na końcu (także po błędzie); jej ścieżkę podaje ostatni wiersz wyjścia.
KOPIA=""
if [ -z "$KORZEN_KODU" ]; then
  KOPIA="$(bash "$SKRYPTY/build-copy.sh" "$APLIKACJA" ${REF:+--ref "$REF"} | tail -n 1)"
  KORZEN_KODU="$KOPIA/$PREFIKS_REPOZYTORIUM"
fi
KORZEN_KODU="$(cd "$KORZEN_KODU" && pwd -P)"

# Nazwa wersji czytelna dla właściciela: data i godzina (czas polski) oraz kolejny numer wydania.
# Numer to największy numer w magazynie plus jeden (pod blokadą budowy); bieżąca wersja produkcji
# zostaje w magazynie zawsze, więc numer nie wraca do wartości już użytej na produkcji.
NUMER=$(($(find "$WERSJE" -mindepth 1 -maxdepth 1 -name '*_nr-*' -printf '%f\n' 2>/dev/null |
  sed -n 's/.*_nr-\([0-9]*\).*/\1/p' | sort -n | tail -n 1) + 1))
ZNACZNIK="$(TZ=Europe/Warsaw date +%Y-%m-%d_%H%M)_nr-$NUMER"
DOCELOWY="$WERSJE/$ZNACZNIK"
DZIENNIK="$(dziennik_etapu budowa)/wydanie-$ZNACZNIK.log"

KROK="przygotowanie"
# Każdy krok dopisuje do dziennika czas poprzedniego.
KROK_CZAS="" KROK_START=$SECONDS
powiedz() {
  KROK="$*"
  if [ "${1#--- }" != "$1" ]; then
    [ -z "$KROK_CZAS" ] || printf '  (%s: %d s)\n' "$KROK_CZAS" "$((SECONDS - KROK_START))" >>"$DZIENNIK"
    KROK_CZAS="$1" KROK_START=$SECONDS
  fi
  printf '%s\n' "$*" | tee -a "$DZIENNIK" >&2
}

# Przerwanie samo mówi, na którym kroku stanęło i gdzie jest dziennik. Tylko w głównej powłoce:
# z -E pułapka działa też w podpowłokach, których wyjście idzie do dziennika — `tail` dziennika
# do niego samego nie kończyłby się nigdy.
na_bledzie() {
  kod=$?
  [ "$BASHPID" = "$$" ] || return 0
  # Jedno zgłoszenie na budowę: błąd zapisu w samej obsłudze (np. zamknięty potok `tee`) nie może
  # jej wywołać ponownie — bez tego zgłoszenie powtarzało się w dzienniku bez końca.
  trap - ERR
  printf 'przerwano na kroku: %s (kod %d)\n' "$KROK" "$kod" >&2
  printf 'dziennik wydania: %s\n' "$DZIENNIK" >&2
  # Końcówkę dziennika czytamy w całości przed wypisaniem: gdy wywołujący kieruje stderr do tego
  # samego pliku (`build.sh … >>dziennik 2>&1`), `tail` czytałby własne wyjście bez końca
  # (07.10.2026: dziennik budowy Nexus Mail urósł tak do 277 GB).
  local ostatnie
  ostatnie="$(tail -n 15 "$DZIENNIK")"
  printf '%s\n' "$ostatnie" >&2
}
trap na_bledzie ERR

# Pliki i katalogi tymczasowe (TYMCZASOWE, dopisują też haki) oraz kopię do budowy sprząta jedna
# pułapka EXIT — także po błędzie i przerwaniu. Hak może dopisać własne sprzątanie w SPRZATANIE
# (polecenia uruchamiane przed usunięciem plików). $DOCELOWY.tmp nie należy do tej listy: po
# nieudanym utwardzeniu zostaje celowo (usuwa go operator przez sudo).
TYMCZASOWE=()
SPRZATANIE=()
sprzataj_tymczasowe() {
  local polecenie
  for polecenie in "${SPRZATANIE[@]}"; do eval "$polecenie" || true; done
  if [ ${#TYMCZASOWE[@]} -gt 0 ]; then rm -rf "${TYMCZASOWE[@]}"; fi
  if [ -n "$KOPIA" ]; then
    cd /
    bash "$SKRYPTY/build-copy.sh" "$APLIKACJA" --usun "$KOPIA" >/dev/null 2>&1 ||
      echo "UWAGA: kopia do budowy $KOPIA została — usuń ją: $SKRYPTY/build-copy.sh $APLIKACJA --usun $KOPIA" >&2
  fi
}
trap sprzataj_tymczasowe EXIT

cd "$KORZEN_KODU"
# Testy wydań w repozytorium aplikacji szukają wspólnych skryptów tutaj.
export WYDANIA_SKRYPTY="$SKRYPTY"
wczytaj_haki "$KORZEN_KODU" || [ -z "$HAKI" ] || echo "UWAGA: w drzewie budowy nie ma $HAKI — budowa bez haków aplikacji" >&2
sprawdz_parametry_aplikacji

ODCISK_START="$(odcisk_aplikacji)"

# Źródło wersji: z jakiego commita i czy ten commit jest na gałęzi źródłowej. Stan gałęzi zdalnej
# to lokalna kopia z ostatniego pobrania — dlatego obok odpowiedzi stoi jej skrót. Drzewo (tylko
# katalog aplikacji — z niego powstaje wersja) liczy się razem z plikami nieśledzonymi: nieśledzony
# moduł trafiłby do wersji. Commit jest tylko wtedy, gdy budowa stoi w katalogu aplikacji repozytorium.
zrodlo_wersji() {
  local commit zrodlowy na_galezi galezie drzewo podglad
  podglad="$([ "$PODGLAD" -eq 1 ] && echo tak || echo nie)"
  if [ "$(git rev-parse --show-prefix 2>/dev/null || echo brak)" != "$PREFIKS_REPOZYTORIUM/" ]; then
    printf 'commit=brak\ngalaz-zrodlowa=%s\ngalaz-zrodlowa-commit=brak\nna-galezi-zrodlowej=nieznane\ngalezie-zdalne=-\ndrzewo=nieznane\npodglad=%s\n' \
      "$GALAZ_ZRODLOWA" "$podglad"
    return
  fi
  commit="$(git rev-parse HEAD)"
  zrodlowy="$(git rev-parse --verify --quiet "$GALAZ_ZRODLOWA^{commit}" || echo brak)"
  if [ "$zrodlowy" = brak ]; then
    na_galezi=nieznane
  elif git merge-base --is-ancestor "$commit" "$zrodlowy"; then
    na_galezi=tak
  else
    na_galezi=nie
  fi
  # Bez dowiązań symbolicznych (origin/HEAD), bo powtarzają gałąź, na którą wskazują.
  galezie="$(git for-each-ref --contains "$commit" refs/remotes \
    --format='%(if)%(symref)%(then)%(else)%(refname:short)%(end)' 2>/dev/null | sed '/^$/d' | paste -sd, - || true)"
  if [ -n "$(git status --porcelain -- . 2>/dev/null)" ]; then drzewo=zmienione; else drzewo=czyste; fi
  printf 'commit=%s\ngalaz-zrodlowa=%s\ngalaz-zrodlowa-commit=%s\nna-galezi-zrodlowej=%s\ngalezie-zdalne=%s\ndrzewo=%s\npodglad=%s\n' \
    "$commit" "$GALAZ_ZRODLOWA" "$zrodlowy" "$na_galezi" "${galezie:--}" "$drzewo" "$podglad"
}
ZRODLO="$(zrodlo_wersji)"

powiedz "=== wydanie $APLIKACJA $ZNACZNIK ==="
printf '%s\n' "$ZRODLO" >>"$DZIENNIK"
if ! grep -qx 'na-galezi-zrodlowej=tak' <<<"$ZRODLO"; then
  powiedz "UWAGA: commit spoza $GALAZ_ZRODLOWA ($(sed -n 's/^na-galezi-zrodlowej=//p' <<<"$ZRODLO")) — na produkcję trafiają tylko wersje z gałęzi źródłowej"
fi

if [ "$PODGLAD" -eq 1 ]; then
  if ! grep -qx 'drzewo=czyste' <<<"$ZRODLO" || ! grep -qx 'na-galezi-zrodlowej=tak' <<<"$ZRODLO"; then
    powiedz "UWAGA: podgląd z niezatwierdzonego albo niewypchniętego stanu — tej wersji nie wystawia się (podglad=tak)"
  fi
else
  if grep -qx 'commit=brak' <<<"$ZRODLO"; then
    powiedz "ODMOWA: $KORZEN_KODU nie jest katalogiem aplikacji $PREFIKS_REPOZYTORIUM/ w repozytorium git — wersja musi mieć commit (podgląd: --podglad)"
    exit 1
  fi
  if ! grep -qx 'drzewo=czyste' <<<"$ZRODLO"; then
    powiedz "ODMOWA: drzewo robocze ma niezatwierdzone zmiany albo pliki nieśledzone — wersja tylko ze stanu zatwierdzonego (bez --kod budowa idzie w czystej kopii; podgląd: --podglad)"
    { git status --porcelain -- . | head -n 20 | tee -a "$DZIENNIK" >&2; } || true
    exit 1
  fi
  if ! grep -qx 'na-galezi-zrodlowej=tak' <<<"$ZRODLO" && grep -qx 'galezie-zdalne=-' <<<"$ZRODLO"; then
    powiedz "ODMOWA: commit $(git rev-parse --short HEAD) nie jest ani na $GALAZ_ZRODLOWA, ani na żadnej gałęzi zdalnej — zatwierdź i wypchnij go (podgląd: --podglad)"
    exit 1
  fi
fi

# Rodzaj kontroli ustawia hak budowy (pelna albo czesciowa); bez kontroli — pominieta.
RODZAJ_KONTROLI=czesciowa
zbuduj_aplikacji
if [ "$BEZ_KONTROLI" = --bez-kontroli ]; then RODZAJ_KONTROLI=pominieta; fi

# Kontrola nie może zmienić pliku śledzonego: wersja ma odpowiadać commitowi, z którego powstała.
if ! grep -qx 'commit=brak' <<<"$ZRODLO"; then
  ZMIENIONE="$(git status --porcelain --untracked-files=no -- . 2>/dev/null || true)"
  if [ -n "$ZMIENIONE" ]; then
    if [ "$PODGLAD" -eq 1 ]; then
      powiedz "UWAGA: po kontroli pliki śledzone różnią się od commita (podgląd — bez odmowy)"
    else
      powiedz "ODMOWA: kontrola zmieniła pliki śledzone — wersja nie odpowiadałaby commitowi"
    fi
    { printf '%s\n' "$ZMIENIONE" | head -n 20 | tee -a "$DZIENNIK" >&2; } || true
    if declare -F podpowiedz_zmian_aplikacji >/dev/null; then podpowiedz_zmian_aplikacji "$ZMIENIONE"; fi
    git diff --stat >>"$DZIENNIK" 2>&1 || true
    if [ "$PODGLAD" -eq 0 ]; then exit 1; fi
  fi
fi

powiedz "--- odcisk źródeł ---"
if [ "$ODCISK_START" != "$(odcisk_aplikacji)" ]; then
  powiedz "PRZERWANE: źródła zmieniły się w trakcie kontroli"
  {
    echo "Źródła zmieniły się między startem kontroli a budową artefaktu."
    echo "Testy przeszły na innym kodzie niż ten, który trafiłby do wersji."
  } | tee -a "$DZIENNIK" >&2
  exit 1
fi

powiedz "--- artefakt ---"
# Znacznik ma rozdzielczość minuty z numerem; ta sama nazwa znaczy wyścig z inną budową.
if [ -e "$DOCELOWY" ]; then
  powiedz "PRZERWANE: wersja $ZNACZNIK już istnieje — zbuduj ponownie"
  exit 1
fi
rm -rf "$DOCELOWY.tmp"
mkdir -p "$DOCELOWY.tmp"
artefakt_aplikacji "$DOCELOWY.tmp"

git rev-parse HEAD >"$DOCELOWY.tmp/WYDANIE-COMMIT" 2>/dev/null || echo brak >"$DOCELOWY.tmp/WYDANIE-COMMIT"
printf '%s\nkontrola=%s\n' "$ZRODLO" "$RODZAJ_KONTROLI" >"$DOCELOWY.tmp/WYDANIE-ZRODLO"
# Zawsze, także pusty: pusty plik mówi „drzewo czyste”, a brak pliku nie mówiłby nic.
if grep -qx 'commit=brak' <<<"$ZRODLO"; then
  : >"$DOCELOWY.tmp/WYDANIE-ZMIANY"
else
  git status --porcelain -- . >"$DOCELOWY.tmp/WYDANIE-ZMIANY" 2>/dev/null || : >"$DOCELOWY.tmp/WYDANIE-ZMIANY"
fi
date -Is >"$DOCELOWY.tmp/WYDANIE-DATA"

# Manifest sum: każdy plik wersji z sumą SHA-256, także WYDANIE-*. Sprawdza go promote.sh
# (sha256sum -c w katalogu wersji); sumę samego manifestu zapisują dzienniki budowy i promocji.
powiedz "--- manifest sum SHA-256 ---"
(cd "$DOCELOWY.tmp" && find . -type f ! -name MANIFEST.sha256 -print0 | LC_ALL=C sort -z |
  xargs -0 -r sha256sum) >"$DOCELOWY.tmp/MANIFEST.sha256"
powiedz "manifest: $(wc -l <"$DOCELOWY.tmp/MANIFEST.sha256") plików, sha256 manifestu $(sha256sum "$DOCELOWY.tmp/MANIFEST.sha256" | cut -d' ' -f1)"

# Utwardzenie: wersja należy do root i nikt nie ma prawa zapisu — usługa i konto budujące mogą ją
# tylko czytać. Przed przemianowaniem, więc wersja pojawia się od razu utwardzona. Wpisy ACL (także
# domyślne, dziedziczone z releases/<element>) znikają, bo maska ACL przywrócona później dałaby grupie
# prawo zapisu mimo chmod (D33).
if [ "$UTWARDZ" = 1 ] && [ "${WYDANIA_UTWARDZ:-1}" = 1 ]; then
  powiedz "--- utwardzenie wersji: właściciel root, bez ACL i prawa zapisu ---"
  if ! sudo -n chown -R root:root "$DOCELOWY.tmp" || ! sudo -n setfacl -R -b "$DOCELOWY.tmp" ||
    ! sudo -n chmod -R a-w "$DOCELOWY.tmp"; then
    powiedz "PRZERWANE: utwardzenie wersji nie wyszło (sudo) — $DOCELOWY.tmp zostaje; usuwa go: sudo rm -r $DOCELOWY.tmp (albo polecenie kosza z WYDANIA_KOSZ_RM)"
    exit 1
  fi
  ROOT=(sudo -n)
else
  ROOT=()
fi

powiedz "--- współdzielenie plików z poprzednimi wersjami ---"
# Pliki identyczne z plikami innych wersji (treść, właściciel, prawa) stają się twardymi
# dowiązaniami: każda wersja dalej jest kompletna i niezależna, a na dysku przybywają tylko pliki
# zmienione. Wersje są niezmienne, więc wspólny plik nie zmieni się w jednej z nich. Przy
# utwardzeniu dowiązania zakłada root: przy fs.protected_hardlinks=1 konto budujące nie dowiąże
# cudzego pliku. Niepowodzenie nie przerywa budowy: wersja jest wtedy pełną kopią.
mapfile -t INNE_WERSJE < <(find "$WERSJE" -mindepth 1 -maxdepth 1 -type d ! -name '.*' ! -name '*.tmp' 2>/dev/null)
if [ ${#INNE_WERSJE[@]} -gt 0 ]; then
  if ! WYNIK_DOWIAZAN="$("${ROOT[@]}" hardlink --keep-oldest --ignore-time "$DOCELOWY.tmp" "${INNE_WERSJE[@]}" 2>&1)"; then
    powiedz "UWAGA: współdzielenie plików nie wyszło — wersja jest pełną kopią"
  fi
  printf '%s\n' "$WYNIK_DOWIAZAN" >>"$DZIENNIK"
fi
mv "$DOCELOWY.tmp" "$DOCELOWY"

powiedz "gotowe: $DOCELOWY (kontrola=$RODZAJ_KONTROLI)"
printf '%s\n' "$ZNACZNIK"
