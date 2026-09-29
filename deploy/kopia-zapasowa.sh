#!/usr/bin/env bash
# Kopia zapasowa Danaco Nexus (serwer ns341156): bazy klastra projektu, dane kont, konfiguracja
# i sekrety obu etapów, baza wiedzy, chmura, pakiety marki, archiwa oraz kod z pełną historią git.
# Uruchamiana z timera systemd (danaco-nexus-kopia.timer) albo ręcznie:
#
#   deploy/kopia-zapasowa.sh [katalog-docelowy]
#
# Z innego konta niż konto usług skrypt podnosi się sam przez sudo — zanim cokolwiek zapisze.
#
# Każdy składnik jest obowiązkowy. Brak źródła, błąd zrzutu albo archiwum, które nie przechodzi
# kontroli, kończą przebieg kodem ≠ 0 — kopia bez jednego składnika wygląda na pełną do dnia,
# w którym trzeba z niej odtwarzać. Kopia powstaje w katalogu .w-toku-<znacznik> i dostaje nazwę
# <znacznik> dopiero po sprawdzeniu całości, więc katalog nazwany samym znacznikiem jest zawsze
# kompletny (tak czyta go kontrola „kopia zapasowa” w nexus-cli doctor).
#
# Parametry (zmienne środowiska; wartości domyślne to produkcja ns341156, jednostka
# danaco-nexus-kopia.service podaje je z deploy/serwer/wartosci-ns341156.env):
#   NEXUS_USLUGA_UZYTKOWNIK         konto usług i zarazem rola bazy (peer) [danaco-nexus]
#   NEXUS_DANE                      dane usług produkcji: run/, nextcloud/, claude-profil/, kopie/
#   NEXUS_KONFIGURACJA              konfiguracja produkcji (sekrety, pliki usług pomocniczych)
#   NEXUS_UZYTKOWNICY               dane kont produkcji (pliki, chmura, kod, strony, poczta kont)
#   NEXUS_PRZEDSIONEK_KONFIGURACJA  konfiguracja przedsionka
#   NEXUS_REPOZYTORIUM              drzewo robocze repozytorium aplikacji: pakiety marki poza gitem,
#                                   praca poza commitami i gałęzie, których nie ma na GitHubie
#   NEXUS_WITRYNA                   repozytorium witryny (historia git); pusty = bez witryny
#   NEXUS_ARCHIWUM                  archiwa spoza repozytorium; pusty = bez archiwów
#   NEXUS_QDRANT_URL                adres HTTP Qdranta [http://127.0.0.1:6335]
#   NEXUS_QDRANT_API_KEY_FILE       plik z kluczem API Qdranta; pusty = Qdrant bez klucza
#   NEXUS_BAZY_POMIJANE             bazy poza kopią, rozdzielone spacją [postgres nexus_test nexus_audyt]
#   NEXUS_KOPIE_DNI                 ile dni trzymać kopie [14]
# Poświadczenia podane jednostce przez LoadCredential= (np. klucz podpisu Androida, decyzja D24)
# trafiają do archiwum sekretów jako poswiadczenia/<nazwa>.
#
# Odtworzenie i próba odtworzenia: deploy/serwer/PROBA-ODTWORZENIA.md.
set -Eeuo pipefail
umask 077
# Programy systemowe, bez nakładek z /danaco/programy/bin: tamtejszy rm przenosi do kosza,
# a stare kopie mają znikać naprawdę (kosz dla kopii tylko podwoiłby zajęte miejsce).
export PATH=/usr/sbin:/usr/bin:/sbin:/bin

USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"
PARAMETRY=(
  NEXUS_USLUGA_UZYTKOWNIK NEXUS_DANE NEXUS_KONFIGURACJA NEXUS_UZYTKOWNICY
  NEXUS_PRZEDSIONEK_KONFIGURACJA NEXUS_REPOZYTORIUM NEXUS_WITRYNA NEXUS_ARCHIWUM
  NEXUS_QDRANT_URL NEXUS_QDRANT_API_KEY_FILE NEXUS_BAZY_POMIJANE NEXUS_KOPIE_DNI
)

# Klaster wpuszcza wyłącznie konto usług (peer, deploy/postgres/pg_hba.conf.szablon), a dane
# należą do niego — z innego konta skrypt podnosi się sam, tak jak deploy/nexus-cli.sh. Przed
# pierwszym zapisem: inaczej katalog kopii i dziennik powstałyby jako pliki konta wywołującego.
if [[ "$(id -un)" != "$USLUGA_UZYTKOWNIK" ]]; then
  # sudo czyści środowisko, więc ustawione parametry przekazujemy wprost.
  PRZEKAZ=()
  for nazwa in "${PARAMETRY[@]}"; do
    [[ -v "$nazwa" ]] && PRZEKAZ+=("$nazwa=${!nazwa}")
  done
  exec sudo -u "$USLUGA_UZYTKOWNIK" env "${PRZEKAZ[@]}" "${BASH_SOURCE[0]}" "$@"
fi

DANE="${NEXUS_DANE:-/danaco/nexus/aplikacja/produkcja/dane}"
KONFIGURACJA="${NEXUS_KONFIGURACJA:-/danaco/nexus/aplikacja/produkcja/konfiguracja}"
UZYTKOWNICY="${NEXUS_UZYTKOWNICY:-/danaco/nexus/aplikacja/produkcja/uzytkownicy}"
PRZEDSIONEK_KONFIGURACJA="${NEXUS_PRZEDSIONEK_KONFIGURACJA:-/danaco/nexus/aplikacja/przedsionek/konfiguracja}"
REPOZYTORIUM="${NEXUS_REPOZYTORIUM:-/danaco/nexus/repozytorium}"
WITRYNA="${NEXUS_WITRYNA-/danaco/nexus/witryna/repozytorium}"
ARCHIWUM="${NEXUS_ARCHIWUM:-}"
QDRANT_URL="${NEXUS_QDRANT_URL:-http://127.0.0.1:6335}"
QDRANT_KLUCZ="${NEXUS_QDRANT_API_KEY_FILE:-}"
read -r -a BAZY_POMIJANE <<<"${NEXUS_BAZY_POMIJANE:-postgres nexus_test nexus_audyt}"
TRZYMAJ_DNI="${NEXUS_KOPIE_DNI:-14}"

CEL="${1:-$DANE/kopie}"
# PostgreSQL usług Nexusa (backend/nexus/sciezki_programow.py).
POSTGRESQL=/danaco/uslugi/postgresql
POSTGRES="$POSTGRESQL/usr/lib/postgresql/18/bin"
# Biblioteki klienta bazy leżą obok programów klastra — bez tego psql i pg_dump nie startują.
export LD_LIBRARY_PATH="$POSTGRESQL/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
GNIAZDO="$DANE/run"
ZNACZNIK="$(date -u +%Y%m%dT%H%M%SZ)"
KATALOG="$CEL/$ZNACZNIK"
ROBOCZY="$CEL/.w-toku-$ZNACZNIK"
DZIENNIK="$CEL/kopia.log"

mkdir -p "$CEL"
chmod 700 "$CEL"
exec > >(tee -a "$DZIENNIK") 2>&1
# Dwa przebiegi naraz (timer i ręczny) pisałyby do jednego katalogu i sprzątały sobie nawzajem.
exec 9>"$CEL/.blokada"
if ! flock -n 9; then
  echo "BŁĄD: trwa inny przebieg kopii ($CEL/.blokada)." >&2
  exit 1
fi

blad() {
  echo "BŁĄD: $*" >&2
  exit 1
}

QDRANT_MIGAWKA=""
QDRANT_OPCJE=()
GOTOWE=0
sprzataj_po_przebiegu() {
  local kod=$?
  if [[ -n "$QDRANT_MIGAWKA" ]]; then
    # Migawka zostaje w katalogu snapshots Qdranta, dopóki ktoś jej nie usunie — także po błędzie.
    curl -fsS -o /dev/null -X DELETE "${QDRANT_OPCJE[@]}" "$QDRANT_URL/snapshots/$QDRANT_MIGAWKA" \
      || echo "UWAGA: migawka Qdranta $QDRANT_MIGAWKA nie została usunięta" >&2
  fi
  if (( ! GOTOWE )) && [[ -d "$ROBOCZY" ]]; then
    rm -rf -- "$ROBOCZY"
    echo "== Kopia NIEUDANA (kod $kod) — niekompletny katalog $ROBOCZY usunięty" >&2
  fi
}
trap sprzataj_po_przebiegu EXIT

wymagaj_katalogu() {
  [[ -d "$2" ]] || blad "brak źródła: $1 ($2)"
  [[ -r "$2" && -x "$2" ]] || blad "źródło nieczytelne dla konta $(id -un): $1 ($2)"
}

# tar kończy się kodem 1, gdy plik zmienił się w trakcie odczytu (dziennik chmury, profil
# silnika) — to ostrzeżenie, nie brak danych. Kod 2 (plik nieczytelny, brak ścieżki) przerywa
# kopię: --ignore-failed-read celowo nie występuje.
archiwizuj() {
  local plik="$1"
  shift
  local kod=0
  tar --create --use-compress-program='zstd -q -T0' --file "$plik" "$@" || kod=$?
  if (( kod == 1 )); then
    echo "   ostrzeżenie: część plików zmieniła się w trakcie odczytu ($(basename "$plik"))"
  elif (( kod != 0 )); then
    blad "tar zakończył się kodem $kod ($(basename "$plik"))"
  fi
  zstd -q -t "$plik" || blad "archiwum nie przechodzi kontroli zstd: $plik"
}

# Najnowsza kompletna kopia — z niej bierzemy niezmienione ciężkie składniki.
POPRZEDNIA=""
if compgen -G "$CEL/20*T*Z" >/dev/null; then
  POPRZEDNIA="$(find "$CEL" -mindepth 1 -maxdepth 1 -type d -name '20*T*Z' | LC_ALL=C sort | tail -n 1)"
fi

# Pakiety marki (ok. 4 GB), historia git i archiwa zmieniają się rzadko. Gdy odcisk źródła jest
# taki sam jak w poprzedniej kopii, plik z tamtej kopii dostaje w nowej drugie dowiązanie
# (ten sam system plików) zamiast drugiego egzemplarza: czternaście kopii nie zajmuje wtedy
# czternaście razy tyle miejsca, a każdy katalog kopii dalej jest kompletny sam w sobie.
powtorz_albo_utworz() {
  local nazwa="$1" odcisk="$2"
  shift 2
  local poprzedni="$POPRZEDNIA/$nazwa"
  if [[ -n "$POPRZEDNIA" && -f "$poprzedni" && -f "$poprzedni.odcisk" ]] \
    && [[ "$(cat "$poprzedni.odcisk")" == "$odcisk" ]]; then
    ln -- "$poprzedni" "$ROBOCZY/$nazwa"
    echo "   $nazwa: bez zmian od $(basename "$POPRZEDNIA") — dowiązanie"
  else
    "$@"
  fi
  printf '%s\n' "$odcisk" >"$ROBOCZY/$nazwa.odcisk"
}

# Odcisk liczony do zmiennej (x="$(…)"), nie w argumencie: tylko przypisanie przenosi błąd
# podstawienia do set -e, a odcisk z połowy drzewa mógłby wskazać starą kopię jako aktualną.
odcisk_drzewa() {
  # Ścieżka, rozmiar, czas zmiany, prawa i rodzaj każdego wpisu — zmiana któregokolwiek daje
  # nowy odcisk.
  local katalog="$1"
  shift
  (cd "$katalog" && find "$@" -printf '%p\t%s\t%T@\t%m\t%y\n') | LC_ALL=C sort | sha256sum | cut -d' ' -f1
}

odcisk_repozytorium() {
  git -c safe.directory='*' -C "$1" for-each-ref --format='%(objectname) %(refname)' \
    | sha256sum | cut -d' ' -f1
}

echo "== Kopia zapasowa $ZNACZNIK → $KATALOG"
mkdir -- "$ROBOCZY"

wymagaj_katalogu "konfiguracja produkcji" "$KONFIGURACJA"
wymagaj_katalogu "konfiguracja przedsionka" "$PRZEDSIONEK_KONFIGURACJA"
wymagaj_katalogu "dane kont" "$UZYTKOWNICY"
wymagaj_katalogu "chmura (Nextcloud)" "$DANE/nextcloud"
wymagaj_katalogu "profil silnika" "$DANE/claude-profil"
wymagaj_katalogu "repozytorium" "$REPOZYTORIUM"
wymagaj_katalogu "pakiety marki" "$REPOZYTORIUM/marka"
[[ -z "$WITRYNA" ]] || wymagaj_katalogu "repozytorium witryny" "$WITRYNA"
[[ -z "$ARCHIWUM" ]] || wymagaj_katalogu "archiwa" "$ARCHIWUM"

echo "-- bazy danych"
if [[ ! -S "$GNIAZDO/.s.PGSQL.5433" ]]; then
  blad "klaster PostgreSQL nie działa (brak gniazda w $GNIAZDO)"
fi
if ! LISTA="$("$POSTGRES/psql" -h "$GNIAZDO" -p 5433 -d postgres -tAc \
    "SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname")"; then
  blad "nie udało się odpytać klastra (psql)"
fi
grep -qx nexus <<<"$LISTA" || blad "w klastrze nie ma bazy nexus"
while IFS= read -r baza; do
  [[ -n "$baza" ]] || continue
  for pomijana in "${BAZY_POMIJANE[@]}"; do
    if [[ "$baza" == "$pomijana" ]]; then
      echo "   $baza: poza kopią (NEXUS_BAZY_POMIJANE)"
      continue 2
    fi
  done
  "$POSTGRES/pg_dump" -h "$GNIAZDO" -p 5433 -d "$baza" --format=custom --compress=9 \
    --file "$ROBOCZY/$baza.dump"
  # Zrzut, którego pg_restore nie umie odczytać, nie jest kopią.
  "$POSTGRES/pg_restore" --list "$ROBOCZY/$baza.dump" >/dev/null \
    || blad "pg_restore nie czyta zrzutu $baza.dump"
  echo "   $baza: $(du -h "$ROBOCZY/$baza.dump" | cut -f1)"
done <<<"$LISTA"
"$POSTGRES/pg_dumpall" -h "$GNIAZDO" -p 5433 --globals-only >"$ROBOCZY/role-i-uprawnienia.sql"

echo "-- dane kont"
# Ścieżki w archiwach są bezwzględne (bez wiodącego „/”): tar -x -C / odtwarza je na miejscu,
# tar -x -C <katalog próbny> — obok.
archiwizuj "$ROBOCZY/uzytkownicy.tar.zst" -C / "${UZYTKOWNICY#/}"
echo "   uzytkownicy: $(du -h "$ROBOCZY/uzytkownicy.tar.zst" | cut -f1)"

echo "-- chmura (Nextcloud: program, config.php, dziennik)"
archiwizuj "$ROBOCZY/nextcloud.tar.zst" -C / "${DANE#/}/nextcloud"
echo "   nextcloud: $(du -h "$ROBOCZY/nextcloud.tar.zst" | cut -f1)"

echo "-- baza wiedzy (migawka Qdranta)"
# Migawka przez API zamiast kopii katalogu storage: Qdrant zapisuje segmenty w trakcie pracy,
# a migawka jest spójna. Klucz API trafia do curl przez plik nagłówków, nie przez argumenty
# procesu (te widzi każdy w `ps`).
if [[ -n "$QDRANT_KLUCZ" ]]; then
  [[ -r "$QDRANT_KLUCZ" && -s "$QDRANT_KLUCZ" ]] || blad "klucz API Qdranta nieczytelny albo pusty: $QDRANT_KLUCZ"
  NAGLOWKI_QDRANT="$ROBOCZY/.naglowki-qdrant"
  printf 'api-key: %s\n' "$(tr -d '[:space:]' <"$QDRANT_KLUCZ")" >"$NAGLOWKI_QDRANT"
  QDRANT_OPCJE=(-H "@$NAGLOWKI_QDRANT")
fi
if ! ODPOWIEDZ="$(curl -fsS -X POST "${QDRANT_OPCJE[@]}" "$QDRANT_URL/snapshots?wait=true")"; then
  blad "Qdrant nie utworzył migawki ($QDRANT_URL)"
fi
QDRANT_MIGAWKA="$(jq -er '.result.name' <<<"$ODPOWIEDZ")" || blad "Qdrant nie podał nazwy migawki"
curl -fsS "${QDRANT_OPCJE[@]}" -o "$ROBOCZY/qdrant.snapshot" "$QDRANT_URL/snapshots/$QDRANT_MIGAWKA" \
  || blad "nie udało się pobrać migawki Qdranta"
tar -tf "$ROBOCZY/qdrant.snapshot" >/dev/null || blad "migawka Qdranta nie jest archiwum tar"
curl -fsS -o /dev/null -X DELETE "${QDRANT_OPCJE[@]}" "$QDRANT_URL/snapshots/$QDRANT_MIGAWKA" \
  || blad "nie udało się usunąć migawki z Qdranta"
QDRANT_MIGAWKA=""
[[ ${#QDRANT_OPCJE[@]} -eq 0 ]] || rm -f -- "$NAGLOWKI_QDRANT"
echo "   qdrant: $(du -h "$ROBOCZY/qdrant.snapshot" | cut -f1)"

echo "-- sekrety i konfiguracja"
# Konfiguracja obu etapów w całości: pliki usług pomocniczych, klucze Stripe, Google, VAPID,
# chmury i poczty, hasło administratora przedsionka. Poza kopią zostają tylko ręczne kopie
# „*.przed-*” — czesć należy do roota, więc konto usług ich nie przeczyta, a runbook rotacji
# (Z15) je usuwa; kopią konfiguracji jest ta kopia zapasowa, nie przyrostek nazwy.
# Z profilu silnika: tokeny (oauth-token, oauth-tokeny/) i ustawienia, bez śladów sesji.
SEKRETY=(
  "${KONFIGURACJA#/}"
  "${PRZEDSIONEK_KONFIGURACJA#/}"
  "${DANE#/}/claude-profil"
)
for plik in poczta.json poczta-zapas; do
  [[ -e "$DANE/$plik" ]] || blad "brak źródła: $DANE/$plik"
  SEKRETY+=("${DANE#/}/$plik")
done
POSWIADCZENIA=()
if [[ -n "${CREDENTIALS_DIRECTORY:-}" ]] && compgen -G "$CREDENTIALS_DIRECTORY/*" >/dev/null; then
  POSWIADCZENIA=(-C "$CREDENTIALS_DIRECTORY" --transform 's,^\./,poswiadczenia/,' .)
fi
archiwizuj "$ROBOCZY/sekrety.tar.zst" \
  --exclude='*.przed-*' \
  --exclude="${DANE#/}/claude-profil/sessions" \
  --exclude="${DANE#/}/claude-profil/session-env" \
  --exclude="${DANE#/}/claude-profil/shell-snapshots" \
  -C / "${SEKRETY[@]}" "${POSWIADCZENIA[@]}"
echo "   sekrety: $(du -h "$ROBOCZY/sekrety.tar.zst" | cut -f1)"

echo "-- pakiety marki i materiałów"
# Rendery, nagrania i pliki robocze marki nie leżą w gicie (za ciężkie na historię) — skoro git
# ich nie chroni, chroni je kopia. Bez nich nie da się odtworzyć ani frontend/public, ani
# materiałów promocyjnych.
MATERIALY=(marka frontend/public)
odcisk="$(odcisk_drzewa "$REPOZYTORIUM" "${MATERIALY[@]}")"
powtorz_albo_utworz materialy.tar.zst "$odcisk" \
  archiwizuj "$ROBOCZY/materialy.tar.zst" -C "$REPOZYTORIUM" "${MATERIALY[@]}"
echo "   materiały: $(du -h "$ROBOCZY/materialy.tar.zst" | cut -f1)"

echo "-- kod źródłowy (drzewo robocze)"
# Drzewo robocze bywa jedynym miejscem, gdzie kod istnieje (praca poza commitami) — stąd kopia
# plików, a obok pełna historia w pakiecie git. Całe drzewo, a nie lista katalogów: nowy katalog
# trafia do kopii sam. Poza nią: historia (pakiet niżej), marka i frontend/public (materiały),
# drzewa robocze agentów i stan wtyczek (.claude, .danaco) oraz to, co odtwarza instalacja
# i budowa (node_modules, dist, build, .gradle, wtyczki generowane przez Capacitora).
archiwizuj "$ROBOCZY/zrodla.tar.zst" -C "$REPOZYTORIUM" \
  --exclude=./.git --exclude=./.claude --exclude=./.danaco --exclude=./.tmp --exclude=./.logs \
  --exclude=./marka --exclude=./frontend/public \
  --exclude='node_modules' --exclude='dist' --exclude='__pycache__' --exclude='*.pyc' \
  --exclude='.pytest_cache' --exclude='.venv' \
  --exclude='build' --exclude='.gradle' --exclude='capacitor-cordova-android-plugins' \
  --exclude='.mypy_cache' --exclude='.ruff_cache' --exclude=./backend/dane \
  .
echo "   kod: $(du -h "$ROBOCZY/zrodla.tar.zst" | cut -f1)"

echo "-- historia git (wszystkie gałęzie)"
# Gałęzie spoza GitHuba (orkiestracje, naprawy) istnieją tylko w tym repozytorium.
# safe.directory: repozytorium należy do konta administratora, kopię robi konto usług.
pakiet_git() {
  local wynik
  if ! wynik="$(git -c safe.directory='*' -C "$1" bundle create --quiet "$ROBOCZY/$2" --all 2>&1)"; then
    printf '%s\n' "$wynik" >&2
    blad "git bundle nie powstał dla $1"
  fi
  if ! wynik="$(git -c safe.directory='*' -C "$1" bundle verify --quiet "$ROBOCZY/$2" 2>&1)"; then
    printf '%s\n' "$wynik" >&2
    blad "git bundle verify nie przechodzi: $2"
  fi
}
odcisk="$(odcisk_repozytorium "$REPOZYTORIUM")"
powtorz_albo_utworz repozytorium.bundle "$odcisk" pakiet_git "$REPOZYTORIUM" repozytorium.bundle
echo "   repozytorium: $(du -h "$ROBOCZY/repozytorium.bundle" | cut -f1)"
if [[ -n "$WITRYNA" ]]; then
  odcisk="$(odcisk_repozytorium "$WITRYNA")"
  powtorz_albo_utworz witryna.bundle "$odcisk" pakiet_git "$WITRYNA" witryna.bundle
  echo "   witryna: $(du -h "$ROBOCZY/witryna.bundle" | cut -f1)"
fi

if [[ -n "$ARCHIWUM" ]]; then
  echo "-- archiwa"
  odcisk="$(odcisk_drzewa "$(dirname "$ARCHIWUM")" "$(basename "$ARCHIWUM")")"
  powtorz_albo_utworz archiwum.tar.zst "$odcisk" \
    archiwizuj "$ROBOCZY/archiwum.tar.zst" -C "$(dirname "$ARCHIWUM")" "$(basename "$ARCHIWUM")"
  echo "   archiwa: $(du -h "$ROBOCZY/archiwum.tar.zst" | cut -f1)"
fi

echo "-- suma kontrolna"
( cd "$ROBOCZY" && sha256sum -- * >SUMY.sha256 && sha256sum --quiet -c SUMY.sha256 ) \
  || blad "sumy kontrolne się nie zgadzają"

mv -- "$ROBOCZY" "$KATALOG"
GOTOWE=1

echo "-- sprzątanie kopii starszych niż $TRZYMAJ_DNI dni"
# Najnowsza kopia zostaje zawsze, nawet po długiej przerwie timera. Kosz dla kopii nie ma sensu,
# więc rm (a nie nakładka kosza z /danaco/programy/bin, której usługi i tak nie widzą).
find "$CEL" -mindepth 1 -maxdepth 1 -type d -name '20*T*Z' ! -name "$ZNACZNIK" \
  -mtime "+$TRZYMAJ_DNI" -exec rm -rf -- {} + || true
# Katalogi po przerwanych przebiegach (np. zabity proces): po dobie nikt już do nich nie pisze.
find "$CEL" -mindepth 1 -maxdepth 1 -type d -name '.w-toku-*' -mmin +1440 -exec rm -rf -- {} + || true

echo "== Gotowe: $(du -sh "$KATALOG" | cut -f1) w $KATALOG"
