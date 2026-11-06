# shellcheck shell=bash
# Konfiguracja aplikacji i układ jej wydań. Wczytują go wszystkie skrypty wydania/*.sh, które
# dostają nazwę aplikacji jako pierwszy argument (wczytaj_aplikacje).
#
# Konfiguracja: wydania/<aplikacja>.conf (inny katalog: WYDANIA_KONFIGURACJA): KATALOG_PROJEKTU
# i ELEMENT (domyślnie nazwa aplikacji). Kod wszystkich aplikacji leży w jednym repozytorium (monorepo):
#   KOD = REPOZYTORIUM_GLOWNE (domyślnie repozytorium tych skryptów), aplikacja w podkatalogu
#   <KOD>/<PREFIKS_REPOZYTORIUM> (domyślnie nazwa aplikacji); kopia do budowy to worktree całego
#   repozytorium, a drzewo budowy aplikacji (KORZEN_KODU) — jej podkatalog. Układ projektu:
#   <KATALOG_PROJEKTU>/releases/<ELEMENT>/<znacznik>           niezmienne wersje, nazwa RRRR-MM-DD_GGMM_nr-N
#   <KATALOG_PROJEKTU>/releases/<ELEMENT>/rollback/1…20        → wersje sprzed bieżącej, 1 = ostatnia
#   <KATALOG_PROJEKTU>/releases/<ELEMENT>/rollback/bazowa      → wersja wybrana przez właściciela, poza listą
#   <KATALOG_PROJEKTU>/environments/staging/<ELEMENT>/current      → wersja stagingu (czytają jednostki systemd)
#   <KATALOG_PROJEKTU>/environments/production/<ELEMENT>/current   → wersja production (czytają jednostki systemd)
#   etapy mają obok current katalogi config/ i data/; pliki *.env etapu leżą w KATALOG_SEKRETOW/<ELEMENT>/<etap>.
# Dopóki projekt nie ma releases/<ELEMENT>, obowiązuje poprzedni układ <KATALOG_PROJEKTU>/<ELEMENT>/{wersje,
# przedsionek/wersja,produkcja/biezaca,przywracanie} z konfiguracja/ i dane/ etapów.
# Dowiązania są względne i przestawia się je atomowo (nowe obok, potem mv -T), więc usługa nie trafi
# na chwilę, w której dowiązania nie ma.

SKRYPTY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Etap z argumentu $1: nazwy kanoniczne staging i production albo dawne przedsionek i produkcja.
# Ustawia ETAP (wartość wewnętrzna przedsionek|produkcja, którą porównują haki wydanych wersji
# w oknie rollbacku) oraz ETAP_EN (staging|production). Kod 1 dla nieznanej nazwy.
# shellcheck disable=SC2034
normalize_stage() {
  case "${1:-}" in
    staging | przedsionek)
      ETAP=przedsionek
      ETAP_EN=staging
      ;;
    production | produkcja)
      ETAP=produkcja
      ETAP_EN=production
      ;;
    *) return 1 ;;
  esac
}

# Wczytuje konfigurację aplikacji $1 i ustawia zmienne układu.
# shellcheck disable=SC2034
wczytaj_aplikacje() {
  APLIKACJA="${1:-}"
  case "$APLIKACJA" in
    '' | -*)
      echo "Podaj aplikację jako pierwszy argument (konfiguracje: $(find "${WYDANIA_KONFIGURACJA:-$SKRYPTY}" -maxdepth 1 -name '*.conf' -printf '%f\n' 2>/dev/null | sed 's/\.conf$//' | sort | paste -sd' ' -))." >&2
      exit 2
      ;;
    *[!a-z0-9-]*)
      echo "Nazwa aplikacji to małe litery, cyfry i myślniki: $APLIKACJA" >&2
      exit 2
      ;;
  esac
  KONFIGURACJA="${WYDANIA_KONFIGURACJA:-$SKRYPTY}/$APLIKACJA.conf"
  [ -f "$KONFIGURACJA" ] || {
    echo "Nie ma konfiguracji wydań $KONFIGURACJA." >&2
    exit 2
  }

  KATALOG_PROJEKTU="" ELEMENT="" KATALOG_APLIKACJI="" KOD="" GALAZ_ZRODLOWA="origin/main" HAKI="" UTWARDZ=1 ILE_PUNKTOW=20
  KATALOG_SEKRETOW="/etc/danaco/secrets/danaco-nexus-1.0"
  STAGING_UNITS=() PRODUCTION_UNITS=() KOPIA_PODPIETE=()
  STAGING_URL="" PRODUCTION_URL="" SPRAWDZ_PLATFORME=0
  JEDNOSTKI_PRZEDSIONKA=() JEDNOSTKI_PRODUKCJI=() ADRES_PRZEDSIONKA="" ADRES_PRODUKCJI=""
  REPOZYTORIUM_GLOWNE="$(dirname "$SKRYPTY")" PREFIKS_REPOZYTORIUM="$APLIKACJA"
  # Tagi wszystkich aplikacji leżą w jednym repozytorium, więc nazwa aplikacji jest częścią tagu.
  PREFIKS_TAGU="wydanie-$APLIKACJA-"
  # shellcheck source=/dev/null
  . "$KONFIGURACJA"
  # Konfiguracje sprzed angielskich nazw etapów ustawiają jeszcze dawne zmienne.
  [ "${#STAGING_UNITS[@]}" -gt 0 ] || STAGING_UNITS=("${JEDNOSTKI_PRZEDSIONKA[@]}")
  [ "${#PRODUCTION_UNITS[@]}" -gt 0 ] || PRODUCTION_UNITS=("${JEDNOSTKI_PRODUKCJI[@]}")
  STAGING_URL="${STAGING_URL:-$ADRES_PRZEDSIONKA}"
  PRODUCTION_URL="${PRODUCTION_URL:-$ADRES_PRODUKCJI}"
  KOD="${KOD:-$REPOZYTORIUM_GLOWNE}"
  PREFIKS_REPOZYTORIUM="${PREFIKS_REPOZYTORIUM%/}"
  case "$PREFIKS_REPOZYTORIUM" in
    '' | /* | *..*)
      echo "PREFIKS_REPOZYTORIUM w $KONFIGURACJA to podkatalog aplikacji w repozytorium (ścieżka względna): ${PREFIKS_REPOZYTORIUM:-pusty}." >&2
      exit 2
      ;;
  esac

  # Konfiguracja w poprzedniej postaci (KATALOG_APLIKACJI=<projekt>/<element>) wyznacza projekt i element.
  if [ -z "$KATALOG_PROJEKTU" ] && [ -n "$KATALOG_APLIKACJI" ]; then
    KATALOG_APLIKACJI="${KATALOG_APLIKACJI%/}"
    KATALOG_PROJEKTU="$(dirname "$KATALOG_APLIKACJI")"
    ELEMENT="${ELEMENT:-$(basename "$KATALOG_APLIKACJI")}"
  fi
  KATALOG_PROJEKTU="${KATALOG_PROJEKTU%/}"
  ELEMENT="${ELEMENT:-$APLIKACJA}"
  case "$KATALOG_PROJEKTU" in
    /*) ;;
    *)
      echo "KATALOG_PROJEKTU w $KONFIGURACJA musi być ścieżką bezwzględną." >&2
      exit 2
      ;;
  esac
  if [ -d "$KATALOG_PROJEKTU/releases/$ELEMENT" ]; then
    UKLAD_PROJEKTU=1
    KATALOG_APLIKACJI=""
    WERSJE="$KATALOG_PROJEKTU/releases/$ELEMENT"
    PRZYWRACANIE="$WERSJE/rollback"
  else
    UKLAD_PROJEKTU=0
    KATALOG_APLIKACJI="$KATALOG_PROJEKTU/$ELEMENT"
    [ -d "$KATALOG_APLIKACJI" ] || {
      echo "Nie ma katalogu aplikacji: ani $KATALOG_PROJEKTU/releases/$ELEMENT, ani $KATALOG_APLIKACJI." >&2
      exit 1
    }
    WERSJE="$KATALOG_APLIKACJI/wersje"
    PRZYWRACANIE="$KATALOG_APLIKACJI/przywracanie"
  fi
  PRZEDSIONEK="$(katalog_etapu przedsionek)/$(nazwa_dowiazania przedsionek)"
  BIEZACA="$(katalog_etapu produkcja)/$(nazwa_dowiazania produkcja)"
  BAZOWA="$PRZYWRACANIE/bazowa"
  # Blokada kontroli i dane przyrostowych testów: w katalogu aplikacji drzewa głównego repozytorium,
  # bo kopia do budowy znika po budowie, a dwie budowy naraz (z kopii i z drzewa) muszą się wykluczać.
  # Każda aplikacja ma własną blokadę — budowy różnych aplikacji idą równolegle.
  KATALOG_BLOKAD="$KOD/$PREFIKS_REPOZYTORIUM/.logs"
  DZIENNIKI="${DZIENNIKI_WYDAN:-/danaco-nexus/danaco-services/logs/danaco-nexus-1.0}/$APLIKACJA"
}

# Katalog etapu $1 (produkcja albo przedsionek) w układzie aplikacji.
katalog_etapu() {
  if [ "$UKLAD_PROJEKTU" = 1 ]; then
    case "$1" in
      produkcja) printf '%s\n' "$KATALOG_PROJEKTU/environments/production/$ELEMENT" ;;
      przedsionek) printf '%s\n' "$KATALOG_PROJEKTU/environments/staging/$ELEMENT" ;;
      *) return 2 ;;
    esac
  else
    printf '%s\n' "$KATALOG_APLIKACJI/$1"
  fi
}

# Dowiązanie etapu $1 na wersję: current w układzie projektu, biezaca albo wersja w poprzednim.
nazwa_dowiazania() {
  if [ "$UKLAD_PROJEKTU" = 1 ]; then
    echo current
  elif [ "$1" = produkcja ]; then
    echo biezaca
  else
    echo wersja
  fi
}

# Katalog danych i konfiguracji etapu $1.
dane_etapu() { if [ "$UKLAD_PROJEKTU" = 1 ]; then echo "$(katalog_etapu "$1")/data"; else echo "$(katalog_etapu "$1")/dane"; fi; }
konfiguracja_etapu() { if [ "$UKLAD_PROJEKTU" = 1 ]; then echo "$(katalog_etapu "$1")/config"; else echo "$(katalog_etapu "$1")/konfiguracja"; fi; }

# Katalog plików *.env etapu $1: sekrety projektu w układzie projektu, konfiguracja etapu w poprzednim.
sekrety_etapu() {
  if [ "$UKLAD_PROJEKTU" = 1 ]; then
    case "$1" in
      produkcja) echo "$KATALOG_SEKRETOW/$ELEMENT/production" ;;
      przedsionek) echo "$KATALOG_SEKRETOW/$ELEMENT/staging" ;;
      *) return 2 ;;
    esac
  else
    konfiguracja_etapu "$1"
  fi
}

# Punkty cofnięcia dawnego układu (produkcja/poprzednie, produkcja/bazowa) chronią wersje, których
# wspólne skrypty nie widzą: sprzątanie usunęłoby je, a cofnięcie by ich nie znalazło. Zmiany etapów
# i sprzątanie odmawiają, dopóki migracja nie przeniesie ich do przywracanie/.
odmow_ukladu_sprzed_migracji() {
  local dawny
  [ "$UKLAD_PROJEKTU" = 1 ] && return 0
  for dawny in "$KATALOG_APLIKACJI/produkcja/poprzednie" "$KATALOG_APLIKACJI/produkcja/bazowa"; do
    if [ -e "$dawny" ] || [ -L "$dawny" ]; then
      echo "ODMOWA: $dawny to punkty cofnięcia dawnego układu — najpierw migracja do $PRZYWRACANIE: $SKRYPTY/migracja-ukladu.sh $APLIKACJA (nic nie zmieniono)." >&2
      exit 1
    fi
  done
}

# Katalog dziennika etapu (budowa, przedsionek, produkcja), zakładany przy pierwszym zapisie;
# w układzie projektu katalogi nazywają się build, staging i production.
katalog_dziennika() {
  if [ "$UKLAD_PROJEKTU" = 1 ]; then
    case "$1" in
      budowa) echo "$DZIENNIKI/build" ;;
      przedsionek) echo "$DZIENNIKI/staging" ;;
      produkcja) echo "$DZIENNIKI/production" ;;
      *) echo "$DZIENNIKI/$1" ;;
    esac
  else
    echo "$DZIENNIKI/$1"
  fi
}
dziennik_etapu() { mkdir -p "$(katalog_dziennika "$1")" && katalog_dziennika "$1"; }

# Wersje w magazynie od najstarszej, bez plików ukrytych. Kolejność po dacie i godzinie z nazwy,
# wspólna dla nazw dawnych (20261006-185828-<commit>) i obecnych (2026-10-06_1858_nr-12): klucz
# to pierwsze 12 cyfr nazwy, a w tej samej minucie numer wydania.
lista_wersji() {
  # Wersja ma nazwę zaczynającą się od daty; w magazynie leżą też rollback/ i (Nexus One) repo/.
  find "$WERSJE" -mindepth 1 -maxdepth 1 -name '[0-9]*' -printf '%f\n' 2>/dev/null |
    awk '{ k = $0; gsub(/[^0-9]/, "", k); nr = 0
             if (match($0, /_nr-[0-9]+/)) nr = substr($0, RSTART + 4, RLENGTH - 4)
             printf "%s\t%09d\t%s\n", substr(k, 1, 12), nr, $0 }' | LC_ALL=C sort | cut -f3-
}

# Znacznik wersji wskazanej przez dowiązanie; pusto, gdy dowiązania nie ma.
znacznik_z() { if [ -L "$1" ]; then basename "$(readlink -f "$1")"; fi; }

# Przestawia dowiązanie $1 na $2 jednym rename(2): dowiązanie tymczasowe obok i mv -T.
# Cel zapisuje się względem katalogu dowiązania, więc przeniesienie projektu nie zrywa dowiązań.
przestaw() {
  local tymczasowe cel
  tymczasowe="$(dirname "$1")/.$(basename "$1").nowe"
  cel="$(realpath -m --relative-to="$(dirname "$1")" "$2")"
  ln -sfn "$cel" "$tymczasowe"
  mv -T "$tymczasowe" "$1"
}

# Znaczniki z przywracanie/<od>…ILE_PUNKTOW w kolejności numerów, po jednym w wierszu.
punkty_przywracania() {
  local nr
  for ((nr = ${1:-1}; nr <= ILE_PUNKTOW; nr++)); do
    znacznik_z "$PRZYWRACANIE/$nr"
  done
}

# Zapisuje przywracanie/1, 2, … w kolejności argumentów (najwyżej ILE_PUNKTOW); wyższe numery
# usuwa. Pustych wpisów i powtórzeń nie ma prawa dostać — odsiewa je wywołujący.
zapisz_punkty_przywracania() {
  local nr=0 znacznik wpis
  mkdir -p "$PRZYWRACANIE"
  for znacznik in "$@"; do
    [ "$nr" -lt "$ILE_PUNKTOW" ] || break
    nr=$((nr + 1))
    przestaw "$PRZYWRACANIE/$nr" "$WERSJE/$znacznik"
  done
  for wpis in "$PRZYWRACANIE"/*; do
    [ -L "$wpis" ] || continue
    case "${wpis##*/}" in '' | *[!0-9]*) continue ;; esac
    [ "${wpis##*/}" -le "$nr" ] || rm -f "$wpis"
  done
}

# Odsiewa puste wiersze i powtórzenia, zachowując kolejność pierwszych wystąpień.
bez_powtorzen() { awk 'NF && !widziane[$0]++'; }

# Jedna blokada zmian etapów aplikacji: wypchnięcie do przedsionka, promocja na produkcję
# i cofnięcie. Trzymana na deskryptorze 8 do końca skryptu — także przez restart usług, test dymny
# i automatyczne cofnięcie — więc dwie zmiany etapów nie przeplatają się. cofnij.sh wołany z wnętrza
# promocji dziedziczy deskryptor (WYDANIA_BLOKADA_FD=8): ponowne otwarcie pliku dałoby nowy opis
# otwartego pliku i zakleszczenie z własnym rodzicem. Oczekiwanie: WYDANIA_CZEKAJ_S (domyślnie
# 900 s), potem odmowa bez żadnej zmiany.
zablokuj_etapy() {
  local czekaj="${WYDANIA_CZEKAJ_S:-900}"
  case "$czekaj" in
    '' | *[!0-9]*)
      echo "WYDANIA_CZEKAJ_S to liczba sekund (jest: $czekaj)." >&2
      exit 2
      ;;
  esac
  if [ "${WYDANIA_BLOKADA_FD:-}" = 8 ]; then
    flock -n 8 || {
      echo "Blokada etapów nie jest dziedziczona z wywołującej promocji — nic nie zmieniono." >&2
      exit 1
    }
    return 0
  fi
  mkdir -p "$PRZYWRACANIE"
  exec 8>"$PRZYWRACANIE/.blokada"
  if ! flock -w "$czekaj" 8; then
    echo "Inna promocja albo cofnięcie trwa dłużej niż $czekaj s (blokada $PRZYWRACANIE/.blokada) — nic nie zmieniono." >&2
    exit 1
  fi
  export WYDANIA_BLOKADA_FD=8
}

# git w repozytorium $1 jako jego właściciel: promocja biegnie przez sudo (root), a git odmawia
# pracy w cudzym repozytorium i nie ma kluczy konta do wypchnięcia. Tożsamość commitów i tagów
# jak w repozytoriach Danaco. Root bez SUDO_USER pracuje jako właściciel katalogu: refy zapisane
# przez roota byłyby potem nie do zmiany dla konta właściciela.
git_jako_wlasciciel() {
  local katalog="$1"
  shift
  local tozsamosc=(
    "GIT_AUTHOR_NAME=${GIT_AUTHOR_NAME:-DanacoGroup}"
    "GIT_AUTHOR_EMAIL=${GIT_AUTHOR_EMAIL:-support@danaco-group.pl}"
    "GIT_COMMITTER_NAME=${GIT_COMMITTER_NAME:-DanacoGroup}"
    "GIT_COMMITTER_EMAIL=${GIT_COMMITTER_EMAIL:-support@danaco-group.pl}"
  )
  local konto=""
  if [ "$(id -u)" -eq 0 ]; then
    if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
      konto=$SUDO_USER
    else
      konto=$(stat -c %U "$katalog" 2>/dev/null || true)
      case "$konto" in root | UNKNOWN) konto="" ;; esac
    fi
  fi
  if [ -n "$konto" ]; then
    runuser -u "$konto" -- env HOME="$(getent passwd "$konto" | cut -d: -f6)" "${tozsamosc[@]}" \
      git -C "$katalog" "$@"
  elif [ "$(id -u)" -eq 0 ]; then
    env "${tozsamosc[@]}" git -c safe.directory="$katalog" -C "$katalog" "$@"
  else
    env "${tozsamosc[@]}" git -C "$katalog" "$@"
  fi
}

# Gałąź źródłowa jest zdalna (origin/main), gdy jej pierwszy człon to nazwa zdalnego repozytorium.
zdalne_galezi_zrodlowej() {
  local zdalne="${GALAZ_ZRODLOWA%%/*}"
  if [ "$zdalne" != "$GALAZ_ZRODLOWA" ] && git -C "$KOD" remote 2>/dev/null | grep -qxF "$zdalne"; then
    printf '%s\n' "$zdalne"
  fi
}

# Haki aplikacji: część wydania, której wspólne skrypty nie znają (kontrola, artefakt, kontrole promocji,
# test dymny). Domyślne niżej; plik HAKI z repozytorium aplikacji je nadpisuje. Haki dostają
# zmienne skryptów wydań (APLIKACJA, KORZEN_KODU, DZIENNIK, BEZ_KONTROLI, ETAP…) i funkcje powiedz/mow.

# Odcisk źródeł: suma treści plików śledzonych. Zmiana między startem kontroli a kopiowaniem
# artefaktu przerywa budowę — testy przeszłyby na innym kodzie niż wydanie.
odcisk_aplikacji() {
  git ls-files -z 2>/dev/null | LC_ALL=C sort -z | xargs -0 -r cat 2>/dev/null | cksum
}

# Parametry budowy wymagane przez aplikację; brak = exit 2, zanim ruszą testy.
sprawdz_parametry_aplikacji() { :; }

# Kontrola i budowa. Bez haków: pełny przebieg programu `danaco-quality-check` na drzewie budowy. Rodzaj kontroli
# (RODZAJ_KONTROLI) i dziennik (DZIENNIK) należą do zbuduj.sh.
# shellcheck disable=SC2034,SC2153
zbuduj_aplikacji() {
  if [ "$BEZ_KONTROLI" = --bez-kontroli ]; then return 0; fi
  powiedz "--- kontrola jakości (danaco-quality-check --full) ---"
  danaco-quality-check "$KORZEN_KODU" --full >>"$DZIENNIK" 2>&1
  RODZAJ_KONTROLI=pelna
}

# Artefakt wersji w katalogu $1. Bez haków: pliki commita (git archive), bez .git.
artefakt_aplikacji() {
  git archive --format=tar HEAD | tar -xf - -C "$1"
}

# Przygotowanie kopii do budowy w katalogu $1 (np. zależności z blokady).
przygotuj_kopie_aplikacji() { :; }

# Kontrole wersji $1 przed wystawieniem na etap $ETAP; odmowa = exit 1 z wpisem mow.
kontrole_etapu_aplikacji() { :; }

# Krok tuż przed przełączeniem produkcji na wersję $1 (np. migracja schematu bazy).
przed_przelaczeniem_aplikacji() { :; }

# Po przełączeniu etapu $ETAP na wersję $1 i przeładowaniu jego jednostek, przed testem dymnym (także
# po cofnięciu): to, czego restart jednostek nie obejmuje (np. przeładowanie serwera Caddy, gdy wersja niesie
# fragment jej konfiguracji). Komunikaty na stderr; niepowodzenie traktuje się jak nieudany test dymny.
po_przelaczeniu_aplikacji() { :; }

# Test dymny etapu $1 po aktywnych jednostkach: wiersze „dym: …”, kod 0 działa, 1 nie działa.
dym_aplikacji() { :; }

# Po usunięciu wersji $1 przez sprzataj.sh: to, co wersja zostawia poza swoim katalogiem (np. obrazy
# Docker oznaczone znacznikiem wersji). Niepowodzenie to ostrzeżenie — katalogu wersji już nie ma.
po_usunieciu_wersji_aplikacji() { :; }

wczytaj_haki() {
  if [ -n "$HAKI" ] && [ -f "$1/$HAKI" ]; then
    # shellcheck source=/dev/null
    . "$1/$HAKI"
    return 0
  fi
  return 1
}

# Haki wersji $1 (promocja, cofnięcie, test dymny): z samej wersji, a gdy wersja ich nie ma
# (zbudowana przed hakami) — z gałęzi źródłowej repozytorium aplikacji.
wczytaj_haki_wersji() {
  [ -n "$HAKI" ] || return 0
  wczytaj_haki "$WERSJE/$1" && return 0
  local tymczasowy
  tymczasowy="$(mktemp)"
  if git -C "$KOD" show "$GALAZ_ZRODLOWA:$PREFIKS_REPOZYTORIUM/$HAKI" >"$tymczasowy" 2>/dev/null; then
    echo "UWAGA: wersja $1 nie ma $HAKI — haki z $GALAZ_ZRODLOWA repozytorium $KOD" >&2
    # shellcheck source=/dev/null
    . "$tymczasowy"
  else
    echo "UWAGA: wersja $1 nie ma $HAKI, a $GALAZ_ZRODLOWA też nie — bez haków aplikacji" >&2
  fi
  rm -f "$tymczasowy"
}
