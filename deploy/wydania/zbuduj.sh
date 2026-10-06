#!/usr/bin/env bash
# Buduje wydanie ze strefy roboczej: gotowy, niezmienny artefakt w wydania/wersje/<znacznik>.
#
# Strefa robocza (to repozytorium) nie jest tym, co widzi użytkownik. Każda zmiana musi
# najpierw przejść bramkę (kroki `--- … ---` niżej, opisane w tabeli „Kroki budowy”
# w deploy/wydania/README.md), a dopiero potem staje się wydaniem. Wydanie jest kopiowane
# w całości, żeby dalsza praca w repozytorium nie zmieniała tego, co już gdzieś działa.
#
#   deploy/wydania/zbuduj.sh [--bez-bramki] [--podglad]
#
# Wypisuje znacznik wydania na standardowe wyjście (ostatni wiersz), np. 2026-10-06_1858_nr-12.
#
# Wydanie powstaje wyłącznie ze stanu zatwierdzonego i wypchniętego: drzewo bez zmian i bez
# plików nieśledzonych, commit na gałęzi zdalnej, a bramka nie może zmienić pliku śledzonego.
# --podglad buduje mimo to wersję do obejrzenia lokalnie (WYDANIE-ZRODLO: podglad=tak);
# takiej wersji wypchnij.sh nie promuje. --bez-bramki pomija testy (tylko awaryjnie).
#
# W układzie ns341156 (NEXUS_APLIKACJA_DIR, zob. uklad.sh) wersja powstaje w aplikacja/wersje
# i ma własne środowisko Pythona (.venv), a krok „programy narzędzi” sprawdza PATH usług
# podany w NEXUS_PATH_USLUGI.

# shellcheck source-path=SCRIPTDIR
set -euo pipefail

# shellcheck source=uklad.sh
. "$(dirname "${BASH_SOURCE[0]}")/uklad.sh"
PYTHON="$KORZEN/.venv/bin/python"
UV="${UV:-/danaco/programy/bin/uv}"
BEZ_BRAMKI=""
PODGLAD=0
for argument in "$@"; do
  case "$argument" in
    --bez-bramki) BEZ_BRAMKI=--bez-bramki ;;
    --podglad) PODGLAD=1 ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Nieznany argument: $argument (znane: --bez-bramki, --podglad)" >&2; exit 2 ;;
  esac
done
# Pełny przebieg testów mieści się w kilku minutach (równolegle 3 min, sekwencyjnie 4–14 min zależnie
# od obciążenia serwera); powyżej limitu to zakleszczenie albo przeciążenie.
LIMIT_PYTEST_S="${LIMIT_PYTEST_S:-900}"

if [ "$UKLAD" = aplikacja ]; then
  # Wersję czytają usługi, a pisze wyłącznie danaco-admin: bez prawa zapisu dla innych.
  umask 022
  # Konfiguracja usług nie leży na ns341156 w repozytorium (konfiguracja/, prawa 600 dla
  # danaco-nexus), więc PATH usług trzeba podać wprost — inaczej krok „programy narzędzi”
  # sprawdziłby po cichu PATH powłoki, w której stoi bramka.
  if [ "$BEZ_BRAMKI" != "--bez-bramki" ] && [ -z "${NEXUS_PATH_USLUGI:-}" ]; then
    echo "Podaj NEXUS_PATH_USLUGI: PATH usług, którym bramka sprawdza programy narzędzi." >&2
    exit 2
  fi
  # Blokady nie w magazynie wersji: tam każdy wpis jest wersją. Katalog drzewa głównego,
  # żeby budowa z kopii (kopia-budowy.sh) wykluczała się z budową w drzewie wspólnym.
  KATALOG_BLOKAD="$KORZEN_WSPOLNY/.logs"
else
  KATALOG_BLOKAD="$WYDANIA"
fi

cd "$KORZEN"
mkdir -p "$WERSJE" "$KATALOG_BLOKAD"

# Bramka nie może pracować równolegle z innym przebiegiem testów: scenariusz `agents`
# uruchamia atrapę CLI i serwer MCP jako procesy potomne, a dwa przebiegi naraz
# zakleszczają się na tych samych zasobach (sprawdzone 20.09.2026).
# Blokadę wolno wskazać osobno (``BRAMKA_LOCK``). Potrzebne, gdy poprzednia budowa
# zakleszczyła się na testach i trzyma blokadę mimo że nic już nie liczy: wtedy uruchamia
# się poprawioną budowę obok, zamiast czekać na proces, który nigdy nie skończy.
# Nazwa bez ukośnika to plik w `wydania/` (w układzie ns341156 w `.logs/`), nie w katalogu,
# z którego uruchomiono skrypt — inaczej `BRAMKA_LOCK=gate7` zostawia śmieć w korzeniu repozytorium.
BLOKADA="${BRAMKA_LOCK:-.bramka.lock}"
case "$BLOKADA" in
  */*) ;;
  *) BLOKADA="$KATALOG_BLOKAD/$BLOKADA" ;;
esac
exec 9>"$BLOKADA"
if ! flock -n 9; then
  echo "Inna budowa wydania już trwa — poczekaj na jej koniec." >&2
  echo "Jeżeli poprzednia budowa wisi, wskaż inną blokadę: BRAMKA_LOCK=... $0" >&2
  exit 1
fi

# Nazwa wersji czytelna dla właściciela: data i godzina (czas polski) oraz kolejny numer wydania,
# np. 2026-10-06_1858_nr-12. Commit, z którego powstała wersja, jest w WYDANIE-COMMIT i WYDANIE-ZRODLO.
# Numer to największy numer w magazynie wersji plus jeden (pod blokadą budowy); bieżąca wersja
# produkcji zostaje w magazynie zawsze, więc numer nie wraca do wartości już użytej na produkcji.
NUMER=$(( $(find "$WERSJE" -mindepth 1 -maxdepth 1 -name '*_nr-*' -printf '%f\n' 2>/dev/null \
  | sed -n 's/.*_nr-\([0-9]*\).*/\1/p' | sort -n | tail -n 1) + 1 ))
ZNACZNIK="$(TZ=Europe/Warsaw date +%Y-%m-%d_%H%M)_nr-$NUMER"
DOCELOWY="$WERSJE/$ZNACZNIK"
DZIENNIK="$DZIENNIKI/wydanie-$ZNACZNIK.log"
mkdir -p "$DZIENNIKI"

KROK="przygotowanie"
# Każdy krok dopisuje czas poprzedniego – cel właściciela: całe wydanie w około minutę.
KROK_CZAS="" KROK_START=$SECONDS
powiedz() {
  KROK="$*"
  if [ "${1#--- }" != "$1" ]; then
    [ -z "$KROK_CZAS" ] || printf '  (%s: %d s)\n' "$KROK_CZAS" "$((SECONDS - KROK_START))" >>"$DZIENNIK"
    KROK_CZAS="$1" KROK_START=$SECONDS
  fi
  printf '%s\n' "$*" | tee -a "$DZIENNIK" >&2
}

# Bez tego bramka kończyła się w pół zdania: ostatnim wierszem logu był nagłówek kroku,
# a powód przerwania (limit czasu pytest, błąd ruff, nieudana budowa) leżał w osobnym
# dzienniku wydania, o którym trzeba było wiedzieć. Teraz przerwanie samo mówi, gdzie stanęło.
na_bledzie() {
  kod=$?
  printf 'przerwano na kroku: %s (kod %d)\n' "$KROK" "$kod" >&2
  printf 'dziennik wydania: %s\n' "$DZIENNIK" >&2
  tail -n 15 "$DZIENNIK" >&2
}
trap na_bledzie ERR

# Katalogi i pliki tymczasowe bramki sprząta jedna pułapka EXIT — także po błędzie, odmowie
# i przerwaniu, nie tylko na ścieżce sukcesu. Testy w tle (interfejs, klienci) kończą się przed
# usunięciem swojego katalogu. $DOCELOWY.tmp nie należy do tej listy: po nieudanym utwardzeniu
# zostaje celowo (usuwa go operator przez sudo).
TYMCZASOWE=()
PID_KLIENCI=""
zakoncz_drzewo() {
  local dziecko dzieci
  # Najpierw rodzic: gdyby zginęło samo dziecko, podpowłoka poszłaby do następnego polecenia
  # i trzymałaby dalej blokadę bramki; potomków zbieramy przed zabiciem rodzica.
  dzieci="$(pgrep -P "$1" 2>/dev/null || true)"
  kill "$1" 2>/dev/null || true
  for dziecko in $dzieci; do zakoncz_drzewo "$dziecko"; done
}
sprzataj_tymczasowe() {
  if [ -n "$PID_KLIENCI" ] && kill -0 "$PID_KLIENCI" 2>/dev/null; then
    zakoncz_drzewo "$PID_KLIENCI"
    wait "$PID_KLIENCI" 2>/dev/null || true
  fi
  if [ ${#TYMCZASOWE[@]} -gt 0 ]; then rm -rf "${TYMCZASOWE[@]}"; fi
}
trap sprzataj_tymczasowe EXIT

# Odcisk źródeł na starcie biegu.
#
# Bramka liczy kilkanaście minut i czyta drzewo robocze **w kilku różnych momentach**:
# pytest na początku, testy interfejsu w środku, `npm run build` na końcu. Jeżeli w tym
# czasie zmienią się źródła, wydanie powstaje z innego kodu niż ten, który przeszedł testy —
# a znacznik wydania niesie tylko skrót commita, więc po artefakcie tego nie widać.
# Zdarzyło się to 21 września 2026 trzy razy w ciągu godziny i za każdym razem po cichu.
#
# Liczymy sumę kontrolną **treści** plików źródłowych — razem z konfiguracją budowy
# interfejsu (`vite.config.ts` niesie cały manifest PWA i reguły service workera,
# `index.html` wpięcie ekranu ładowania, `package.json` haki `pretest`/`prebuild`).
# Bez nich zmiana wpływająca na wynik budowy przechodziła niezauważona, czyli działo się
# dokładnie to, przed czym ten krok ma chronić. Pomijamy to, co bramka sama
# wytwarza: `frontend/src/tokens.css` i `frontend/src/dane/narzedzia.ts` odtwarza hak
# `pretest`/`prebuild` przy każdym uruchomieniu, więc ich czas modyfikacji zmienia się
# zawsze — treść zwykle nie, ale nie ma powodu na tym polegać.
odcisk_zrodel() {
  # Blokada zależności też: z niej powstaje środowisko Pythona wersji. Testy i blokady klientów
  # też: bramka je uruchamia (testy-klientow.sh). Tylko istniejące — brakująca ścieżka
  # w `find` kończy potok błędem.
  local zaleznosci=()
  for plik in backend/pyproject.toml backend/uv.lock \
      desktop/test desktop/package.json desktop/package-lock.json \
      extension/testy extension/package.json extension/package-lock.json extension/tsconfig.json \
      extension/manifest.json extension/buduj.mjs android/android/app/build.gradle android/android/app/src; do
    if [ -e "$plik" ]; then zaleznosci+=("$plik"); fi
  done
  # W android/android/app/src budowa APK (`npx cap sync android` w buduj-apk.sh) sama zapisuje
  # kopię interfejsu i konfigurację Capacitora — pliki spoza gita (android/android/.gitignore),
  # które odcisk liczyłby jako zmianę źródeł w trakcie bramki.
  find backend/nexus backend/tests frontend/src frontend/scripts deploy desktop/src extension/src \
    frontend/vite.config.ts frontend/index.html frontend/package.json frontend/tsconfig.json \
    "${zaleznosci[@]}" -type f \
    ! -path 'frontend/src/tokens.css' \
    ! -path 'frontend/src/dane/narzedzia.ts' \
    ! -path 'android/android/app/src/main/assets/public/*' \
    ! -path 'android/android/app/src/main/assets/capacitor.config.json' \
    ! -path 'android/android/app/src/main/assets/capacitor.plugins.json' \
    ! -path 'android/android/app/src/main/res/xml/config.xml' \
    ! -name '*.pyc' \
    -print0 2>/dev/null | sort -z | xargs -0 cat 2>/dev/null | cksum
}
ODCISK_START="$(odcisk_zrodel)"

# Źródło wydania: z jakiego commita i czy ten commit jest na origin/main.
#
# 28.09.2026 produkcja stanęła na commicie z gałęzi, której nie było na origin/main, a potem
# na drugiej takiej gałęzi — z wydania nie dało się odczytać, skąd pochodzi. Od fali 0 planu
# naprawy wydania powstają wyłącznie z origin/main, budowane w czystej kopii
# (deploy/wydania/kopia-budowy.sh). Budowa odmawia przy brudnym drzewie i przy commicie spoza
# gałęzi zdalnych (niżej), a commit spoza origin/main zostawia promocji (wypchnij.sh); tu tylko
# ostrzega i zapisuje stan w wersji (WYDANIE-ZRODLO). Stan origin/main to lokalna kopia
# z ostatniego `git fetch` — dlatego obok odpowiedzi stoi jej skrót. Drzewo liczy się razem
# z plikami nieśledzonymi: nieśledzony moduł w backend/nexus trafiłby do wydania i sam
# zarejestrował się w API.
zrodlo_wydania() {
  local commit origin_main na_main galezie drzewo
  if [ "$(git rev-parse --show-toplevel 2>/dev/null)" != "$(pwd -P)" ]; then
    printf 'commit=brak\norigin/main=brak\nna-origin-main=nieznane\ngalezie-zdalne=-\ndrzewo=nieznane\npodglad=%s\n' \
      "$([ "$PODGLAD" -eq 1 ] && echo tak || echo nie)"
    return
  fi
  commit="$(git rev-parse HEAD)"
  origin_main="$(git rev-parse --verify --quiet 'refs/remotes/origin/main^{commit}' || echo brak)"
  if [ "$origin_main" = brak ]; then
    na_main=nieznane
  elif git merge-base --is-ancestor "$commit" "$origin_main"; then
    na_main=tak
  else
    na_main=nie
  fi
  # Bez dowiązań symbolicznych (origin/HEAD), bo powtarzają gałąź, na którą wskazują.
  galezie="$(git for-each-ref --contains "$commit" refs/remotes \
    --format='%(if)%(symref)%(then)%(else)%(refname:short)%(end)' 2>/dev/null | sed '/^$/d' | paste -sd, - || true)"
  if [ -n "$(git status --porcelain 2>/dev/null)" ]; then drzewo=zmienione; else drzewo=czyste; fi
  printf 'commit=%s\norigin/main=%s\nna-origin-main=%s\ngalezie-zdalne=%s\ndrzewo=%s\npodglad=%s\n' \
    "$commit" "$origin_main" "$na_main" "${galezie:--}" "$drzewo" \
    "$([ "$PODGLAD" -eq 1 ] && echo tak || echo nie)"
}
ZRODLO="$(zrodlo_wydania)"

powiedz "=== wydanie $ZNACZNIK ==="
printf '%s\n' "$ZRODLO" >>"$DZIENNIK"
if ! grep -qx 'na-origin-main=tak' <<<"$ZRODLO"; then
  powiedz "UWAGA: commit spoza origin/main ($(sed -n 's/^na-origin-main=//p' <<<"$ZRODLO")) — wydania budujemy z origin/main w czystej kopii (deploy/wydania/kopia-budowy.sh)"
fi

# Wydanie do przedsionka i produkcji tylko ze stanu zatwierdzonego i wypchniętego (Z45).
# Budowa z brudnego drzewa dawała wersję niezgodną z żadnym commitem, a z commita spoza
# gałęzi zdalnych — wersję, której kodu nie było nigdzie poza tym dyskiem (produkcja 28.09).
# Podgląd lokalny: --podglad (wersja z podglad=tak, bez promocji).
if [ "$PODGLAD" -eq 1 ]; then
  if ! grep -qx 'drzewo=czyste' <<<"$ZRODLO" || grep -qx 'galezie-zdalne=-' <<<"$ZRODLO"; then
    powiedz "UWAGA: podgląd z niezatwierdzonego albo niewypchniętego stanu — tej wersji nie promuje się (podglad=tak)"
  fi
else
  if grep -qx 'commit=brak' <<<"$ZRODLO"; then
    powiedz "ODMOWA: $KORZEN nie jest korzeniem repozytorium git — wydanie musi mieć commit (podgląd lokalny: --podglad)"
    exit 1
  fi
  if ! grep -qx 'drzewo=czyste' <<<"$ZRODLO"; then
    powiedz "ODMOWA: drzewo robocze ma niezatwierdzone zmiany albo pliki nieśledzone — wydanie tylko ze stanu zatwierdzonego; buduj w kopii z deploy/wydania/kopia-budowy.sh (podgląd lokalny: --podglad)"
    { git status --porcelain | head -n 20 | tee -a "$DZIENNIK" >&2; } || true
    exit 1
  fi
  if grep -qx 'galezie-zdalne=-' <<<"$ZRODLO"; then
    powiedz "ODMOWA: commit $(git rev-parse --short HEAD) nie jest na żadnej gałęzi zdalnej — wypchnij go (a jeśli już jest: git fetch origin) i buduj w kopii z deploy/wydania/kopia-budowy.sh (podgląd lokalny: --podglad)"
    exit 1
  fi
fi

powiedz "--- dryf zależności interfejsu ---"
# Testy i budowa interfejsu biorą frontend/node_modules — mają to być wersje z package-lock.json.
# Bez tego kroku interfejs budował się z tego, co akurat leżało w drzewie (audyt 28.09, 02/4).
# W drzewie wspólnym bramka nie robi `npm ci` sama: usunęłoby node_modules pracującym obok
# sesjom i kopiom /verify. Rozjazd przerywa budowę z poleceniem naprawy; kopia do budowy
# (kopia-budowy.sh) ma własne node_modules z `npm ci`.
node "$KORZEN/tools/kontrola/dryf-node-modules.mjs" frontend 2>&1 | tee -a "$DZIENNIK" >&2

if [ "$BEZ_BRAMKI" != "--bez-bramki" ]; then
  powiedz "--- sekrety ---"
  # Klucz wpisany „na chwilę” do repozytorium zostaje w historii na zawsze, a zauważa się
  # go dopiero po wycieku. Skan trwa ćwierć sekundy na całej historii (115 commitów,
  # 5,5 MB), więc nie ma powodu, żeby go tu nie było. Zawężenia fałszywych trafień —
  # hasła kont testowych — stoją w `.gitleaks.toml` i dotyczą wyłącznie reguły ogólnej;
  # prawdziwy klucz w pliku testu nadal zapala czerwone światło.
  if command -v gitleaks >/dev/null 2>&1; then
    # `gitleaks git` skanuje historię repozytorium; `detect` jest w gitleaks 8.30 ukryte i przestarzałe.
    gitleaks git --no-banner --redact >>"$DZIENNIK" 2>&1
  else
    powiedz "--- sekrety: pominięte (brak gitleaks) ---"
  fi
  powiedz "--- blokada zależności Pythona ---"
  # Wydanie instaluje zależności z backend/uv.lock (niżej). Blokada nieaktualna względem
  # pyproject.toml zatrzymuje bramkę, a znane podatności w zablokowanych wersjach — też:
  # przypięta wersja nie aktualizuje się sama, więc bez tego kroku dziura zostałaby na stałe.
  # Aktualizacja zależności: `uv lock --upgrade-package <pakiet>` w osobnym commicie.
  ( cd backend && "$UV" lock --check ) >>"$DZIENNIK" 2>&1
  OSV="$(command -v osv-scanner || echo /danaco/programy/bezpieczenstwo/osv-scanner)"
  if [ -x "$OSV" ]; then
    # Blokady Pythona i npm (interfejs, pulpit, rozszerzenie, Android). Wyjątek dla podatności bez
    # wersji naprawionej stoi w osv-scanner.toml obok blokady, z terminem i powodem.
    OPCJE_OSV=()
    for blokada in backend/uv.lock frontend/package-lock.json desktop/package-lock.json \
        extension/package-lock.json android/package-lock.json; do
      if [ -f "$blokada" ]; then OPCJE_OSV+=(-L "$blokada"); fi
    done
    "$OSV" scan source "${OPCJE_OSV[@]}" >>"$DZIENNIK" 2>&1
  else
    powiedz "--- podatności zależności: pominięte (brak osv-scanner) ---"
  fi
  # Testy biegną w .venv repozytorium, a wydanie dostaje wersje z blokady. Gdy te zbiory
  # się rozeszły, przeszły testy innych wersji niż te, które trafią do wydania — mówimy o tym
  # wprost (bez przerywania: .venv repozytorium ma też narzędzia testów spoza zależności).
  POROWNANIE="$(mktemp -d)"
  TYMCZASOWE+=("$POROWNANIE")
  ( cd backend && "$UV" export --frozen --all-extras --no-dev --no-emit-project --no-hashes ) \
    > "$POROWNANIE/blokada" 2>>"$DZIENNIK"
  "$UV" pip freeze --python "$PYTHON" --exclude-editable > "$POROWNANIE/zamrozenie" 2>>"$DZIENNIK"
  if ! "$PYTHON" "$KORZEN/deploy/wydania/zgodnosc-blokady.py" "$POROWNANIE/blokada" \
      "$POROWNANIE/zamrozenie" >>"$DZIENNIK" 2>&1; then
    powiedz "UWAGA: .venv bramki różni się od backend/uv.lock — testy biegną na innych wersjach niż wydanie (lista w dzienniku)"
  fi
  rm -rf "$POROWNANIE"
  powiedz "--- ruff ---"
  "$KORZEN/.venv/bin/ruff" check backend >>"$DZIENNIK" 2>&1
  powiedz "--- shellcheck ---"
  # Wszystkie śledzone *.sh i skrypty bez rozszerzenia instalowane jako polecenia serwera.
  # Bramka na serwerze jest jedyną kontrolą przed wydaniem — GitHub nie uruchamia testów.
  SHELLCHECK="$(command -v shellcheck || echo /danaco/programy/kod/narzedzia/shellcheck/shellcheck)"
  if [ -x "$SHELLCHECK" ] && git rev-parse --git-dir >/dev/null 2>&1; then
    git ls-files -z '*.sh' | xargs -0 -r -P 8 -n 40 "$SHELLCHECK" -x >>"$DZIENNIK" 2>&1
    "$SHELLCHECK" -x deploy/serwer/danaco-powiadom deploy/poczta/danaco-poczta-cert >>"$DZIENNIK" 2>&1
  else
    powiedz "--- shellcheck: pominięte (brak shellcheck albo drzewo poza gitem) ---"
  fi
  powiedz "--- martwy kod (vulture) ---"
  # Martwego kodu nie może przybywać (Z85). Nazwy, które woła tylko framework (trasy FastAPI,
  # narzędzia agenta, kolumny modeli, wywołania zwrotne HTMLParser), stoją w
  # backend/vulture_wyjatki.py; próg 80 zgłasza nieużywane importy, zmienne i kod nieosiągalny.
  # vulture nie jest zależnością projektu, tylko programem serwera — bez niego krok mówi
  # o pominięciu, jak skan sekretów. Kod 3 (znaleziony martwy kod) przerywa bramkę.
  VULTURE="$(command -v vulture || echo /danaco/programy/bin/vulture)"
  if [ -x "$VULTURE" ]; then
    ( cd backend && "$VULTURE" nexus vulture_wyjatki.py --min-confidence 80 ) >>"$DZIENNIK" 2>&1
  else
    powiedz "--- martwy kod: pominięte (brak vulture) ---"
  fi
  # Testy interfejsu i klientów nie zależą od pytest ani od siebie z pytest – idą obok niego
  # w tle (osobne dzienniki, dopisywane po zakończeniu), a bramka czeka na oba wyniki.
  powiedz "--- testy interfejsu i klientów w tle ---"
  TMP_KLIENCI="$(mktemp -d)"
  TYMCZASOWE+=("$TMP_KLIENCI")
  # Vitest tylko dla plików zmienionych od commitu wydania produkcyjnego (--changed); bez tego
  # commitu w historii albo z NEXUS_BRAMKA_PELNA=1 – wszystkie testy interfejsu.
  OPCJE_VITEST=(--testTimeout=30000)
  BAZA_ZMIAN="$(head -n 1 "${BIEZACA:-/nonexistent}/WYDANIE-COMMIT" 2>/dev/null || true)"
  if [ "${NEXUS_BRAMKA_PELNA:-0}" != 1 ] && [ -n "$BAZA_ZMIAN" ] && git cat-file -e "$BAZA_ZMIAN^{commit}" 2>/dev/null; then
    OPCJE_VITEST+=(--changed "$BAZA_ZMIAN")
    printf 'testy interfejsu: zmienione od %s (wydanie produkcyjne)\n' "${BAZA_ZMIAN:0:8}" | tee -a "$DZIENNIK" >&2
  fi
  (
    set +e
    # Limit pojedynczego testu wyższy niż domyślne 5 s: obok biegnie pytest na wszystkich rdzeniach.
    ( cd frontend && npx tsc --noEmit && npm test -- "${OPCJE_VITEST[@]}" ) >"$TMP_KLIENCI/interfejs.log" 2>&1
    echo $? >"$TMP_KLIENCI/interfejs.kod"
    bash "$KORZEN/deploy/wydania/testy-klientow.sh" desktop >"$TMP_KLIENCI/desktop.log" 2>"$TMP_KLIENCI/desktop.err"
    echo $? >"$TMP_KLIENCI/desktop.kod"
    bash "$KORZEN/deploy/wydania/testy-klientow.sh" extension >"$TMP_KLIENCI/extension.log" 2>"$TMP_KLIENCI/extension.err"
    echo $? >"$TMP_KLIENCI/extension.kod"
  ) &
  PID_KLIENCI=$!
  powiedz "--- pytest ---"
  # Limit czasu i zrzut stosów: przy dwóch przebiegach naraz zdarza się zakleszczenie
  # w okolicy `test_agent.py::test_subagents_become_nested_events` (atrapa CLI uruchamia
  # prawdziwy serwer MCP jako proces wnuka). Bez limitu zakleszczony przebieg wisiałby godzinami
  # i trzymał blokadę bramki; z limitem kończy się błędem i zostawia w dzienniku ślad, gdzie stanęła.
  # Własny katalog tymczasowy: domyślny `pytest-of-<konto>` dzielą wszystkie przebiegi konta,
  # a każdy kasuje w nim najstarsze katalogi `pytest-N` — także ten, na którym bramka jeszcze
  # pracuje (kilka pytest naraz kończyło się `no such table: files` w test_limit_przestrzeni_konta).
  TMP_PYTEST="$(mktemp -d)"
  TYMCZASOWE+=("$TMP_PYTEST")
  # Przebieg nie zależy od środowiska powłoki: PYTEST_ADDOPTS z `-m "not serwer"` albo `--deselect`
  # zawęziłby bramkę po cichu (dziennik pokazywałby same „passed”, choć część testów się nie
  # wykonała). Jedyne odznaczenia to wykaz niżej, a kontrola liczby testów porównuje zebrane
  # z wykonanymi.
  ODZNACZONE_TESTY=(tests/test_research.py::test_openalex_real_network)
  OPCJE_ODZNACZEN=()
  for odznaczony in "${ODZNACZONE_TESTY[@]}"; do OPCJE_ODZNACZEN+=(--deselect "$odznaczony"); done
  ( cd backend && PYTEST_ADDOPTS="" "$PYTHON" -m pytest --collect-only -q -p no:cacheprovider ) \
    >"$TMP_PYTEST/zebrane.txt" 2>&1 || { cat "$TMP_PYTEST/zebrane.txt" >>"$DZIENNIK"; false; }
  ZEBRANE_TESTY="$(sed -nE 's/^([0-9]+) tests? collected.*/\1/p' "$TMP_PYTEST/zebrane.txt" | tail -n 1)"
  if [ -z "$ZEBRANE_TESTY" ]; then
    tail -n 5 "$TMP_PYTEST/zebrane.txt" >>"$DZIENNIK"
    powiedz "BŁĄD: pytest --collect-only nie podał liczby zebranych testów"
    false
  fi
  printf 'testy zebrane: %s\n' "$ZEBRANE_TESTY" >>"$DZIENNIK"
  # Równolegle (pytest-xdist z extra `test` blokady), gdy środowisko bramki go ma: pełny przebieg
  # sekwencyjny trwa 4 min na spokojnym serwerze, ale 14 min, gdy inne sesje obciążają procesory
  # (pomiary w deploy/wydania/README.md, „Czas kroku pytest”). `--dist loadgroup` dzieli testy
  # pojedynczo, a pliki dzielące zasoby systemu (WSPOLNE_ZASOBY w tests/conftest.py: zakresy systemd
  # terminala, gniazda przeglądarki) trzyma każdy w jednym procesie. Procesów
  # roboczych jest tyle, ile rdzeni minus 8 (zapas dla testów interfejsu w tle i usług serwera).
  # PYTEST_XDIST_N ustawia liczbę wprost, PYTEST_XDIST_N=0 wymusza przebieg sekwencyjny.
  ROWNOLEGLE=()
  RDZENIE="$(nproc 2>/dev/null || echo 4)"
  LICZBA_PROCESOW="${PYTEST_XDIST_N:-$(( RDZENIE > 12 ? RDZENIE - 8 : 4 ))}"
  if [ "$LICZBA_PROCESOW" != 0 ] && PYTEST_ADDOPTS="" "$PYTHON" -c 'import xdist' 2>/dev/null; then
    ROWNOLEGLE=(-n "$LICZBA_PROCESOW" --dist loadgroup)
    printf 'pytest: równolegle, procesy %s (pytest-xdist, podział wg testów, pliki ze wspólnymi zasobami razem)\n' "$LICZBA_PROCESOW" | tee -a "$DZIENNIK" >&2
  else
    printf 'pytest: sekwencyjnie (PYTEST_XDIST_N=0 albo brak pytest-xdist w środowisku bramki)\n' | tee -a "$DZIENNIK" >&2
  fi
  # Tylko testy dotknięte zmianą (pytest-testmon): baza powiązań test ↔ kod leży przy blokadzie
  # bramki i przechodzi między budowami. Bez bazy, z NEXUS_BRAMKA_PELNA=1 albo bez pytest-testmon
  # w środowisku idzie pełny przebieg (i zapisuje bazę na następne razy).
  # testmon nie widzi zależności od plików innych niż Python (skrypty deploy/, szablony, JSON), więc
  # przebieg jest też pełny (--testmon-noselect: wszystkie testy, baza powiązań dalej aktualizowana), gdy
  # od wydania produkcyjnego zmieniło się deploy/ albo zależności backendu, gdy tego wydania nie ma
  # w historii, i gdy od ostatniego pełnego zielonego przebiegu minęło NEXUS_BRAMKA_PELNA_CO_H godzin (24).
  TRYB_TESTMON=()
  WYBOR_TESTOW=pelny
  POWOD_PELNEGO=""
  ZNACZNIK_PELNEGO="$KATALOG_BLOKAD/.pytest-ostatni-pelny"
  if [ "${NEXUS_BRAMKA_PELNA:-0}" != 1 ] && PYTEST_ADDOPTS="" "$PYTHON" -c 'import testmon' 2>/dev/null; then
    export TESTMON_DATAFILE="$KATALOG_BLOKAD/.testmondata"
    TRYB_TESTMON=(--testmon -o "cache_dir=$TMP_PYTEST/cache")
    if [ -z "$BAZA_ZMIAN" ] || ! git cat-file -e "$BAZA_ZMIAN^{commit}" 2>/dev/null; then
      POWOD_PELNEGO="brak commitu wydania produkcyjnego w historii"
    elif [ -n "$(git diff --name-only "$BAZA_ZMIAN" HEAD -- deploy backend/pyproject.toml backend/uv.lock)" ]; then
      POWOD_PELNEGO="zmiana w deploy/ albo zależnościach backendu od ${BAZA_ZMIAN:0:8}"
    elif [ ! -f "$ZNACZNIK_PELNEGO" ] \
        || [ -n "$(find "$ZNACZNIK_PELNEGO" -mmin +"$(( ${NEXUS_BRAMKA_PELNA_CO_H:-24} * 60 ))" 2>/dev/null)" ]; then
      POWOD_PELNEGO="ostatni pełny przebieg starszy niż ${NEXUS_BRAMKA_PELNA_CO_H:-24} h"
    fi
    if [ -n "$POWOD_PELNEGO" ]; then
      TRYB_TESTMON+=(--testmon-noselect)
    elif [ -f "$TESTMON_DATAFILE" ]; then
      WYBOR_TESTOW=zmienione
    fi
  else
    TRYB_TESTMON=(-p no:cacheprovider)
  fi
  printf 'pytest: testy %s (pytest-testmon: %s)%s\n' "$WYBOR_TESTOW" "${TESTMON_DATAFILE:-wyłączony}" \
    "${POWOD_PELNEGO:+; pełny przebieg: $POWOD_PELNEGO}" | tee -a "$DZIENNIK" >&2
  WYNIK_PYTESTA=0
  ( cd backend && PYTEST_ADDOPTS="" timeout "$LIMIT_PYTEST_S" "$PYTHON" -m pytest -q "${TRYB_TESTMON[@]}" \
      -o faulthandler_timeout=600 --basetemp "$TMP_PYTEST/podstawa" "${ROWNOLEGLE[@]}" \
      "${OPCJE_ODZNACZEN[@]}" ) 2>&1 | tee "$TMP_PYTEST/wynik.txt" >>"$DZIENNIK" || WYNIK_PYTESTA="${PIPESTATUS[0]}"
  # pytest kończy się kodem 5, gdy zmiana nie dotyka żadnego testu – to wynik zielony.
  if [ "$WYBOR_TESTOW" = zmienione ] && [ "$WYNIK_PYTESTA" -eq 5 ]; then WYNIK_PYTESTA=0; fi
  # Liczby idą do dziennika także przy czerwonym teście; przerwany przebieg (limit czasu) nie ma
  # wiersza podsumowania, więc kontrola milczy o tym, czego nie ma. Przy wyborze testów zmienionych
  # liczba wykonanych jest z założenia mniejsza od zebranych – kontrola dotyczy przebiegu pełnego.
  KONTROLA_LICZBY=0
  if [ "$WYBOR_TESTOW" = zmienione ]; then
    tail -n 1 "$TMP_PYTEST/wynik.txt" | sed 's/^/pytest (testy dotknięte zmianą): /' | tee -a "$DZIENNIK" >&2
  elif [ "$WYNIK_PYTESTA" -ne 124 ]; then
    python3 "$KORZEN/deploy/wydania/kontrola-liczby-testow.py" "$ZEBRANE_TESTY" "${#ODZNACZONE_TESTY[@]}" \
      "$TMP_PYTEST/wynik.txt" 2>&1 | tee -a "$DZIENNIK" >&2 || KONTROLA_LICZBY=1
  fi
  if [ "$WYNIK_PYTESTA" -eq 0 ]; then WYNIK_PYTESTA="$KONTROLA_LICZBY"; fi
  if [ "$WYBOR_TESTOW" = pelny ] && [ "$WYNIK_PYTESTA" -eq 0 ]; then touch "$ZNACZNIK_PELNEGO"; fi
  rm -rf "$TMP_PYTEST"
  # Kod wyjścia to kod pytest (124 = limit czasu) albo 1 przy niezgodnej liczbie testów.
  ( exit "$WYNIK_PYTESTA" )
  wait "$PID_KLIENCI" || true
  sprawdz_czesc() {
    # Jak przed przeniesieniem w tło: pełne wyjście do dziennika, podsumowanie (stderr) też na ekran.
    cat "$TMP_KLIENCI/$1.log" >>"$DZIENNIK"
    if [ -f "$TMP_KLIENCI/$1.err" ]; then
      tee -a "$DZIENNIK" <"$TMP_KLIENCI/$1.err" >&2
    fi
    local kod
    kod="$(cat "$TMP_KLIENCI/$1.kod" 2>/dev/null || echo 1)"
    # Wynik przez return: porażka polecenia wewnątrz funkcji zakończyłaby skrypt bez pułapki ERR.
    [ "$kod" = 0 ] && return 0
    return 1
  }
  powiedz "--- testy interfejsu ---"
  sprawdz_czesc interfejs
  powiedz "--- testy desktopu ---"
  sprawdz_czesc desktop
  powiedz "--- testy rozszerzenia ---"
  sprawdz_czesc extension
  rm -rf "$TMP_KLIENCI"
  powiedz "--- komentarze z historią ---"
  # Zapadka (Z87): komentarzy z datą albo narracją „wcześniej…” w kodzie klientów nie może
  # przybywać — próg w tools/kontrola/komentarze-historia.prog, docelowo 0. Sam Python
  # z biblioteki standardowej, więc interpreter z PATH wystarcza.
  python3 "$KORZEN/tools/kontrola/komentarze-historia.py" 2>&1 | tee -a "$DZIENNIK" | tail -n 3 >&2
  powiedz "--- programy narzędzi ---"
  # Testy tego nie złapią: przy braku programu pomijają przypadek zamiast zgłosić błąd.
  # Tak zniknął cały skład dokumentów — `typst` leżał poza PATH usług, a `typeset_document`
  # odmawiał pracy dopiero przy użytkowniku. Sprawdzamy **ścieżką usługi**, bo to ona
  # obowiązuje po wdrożeniu, a nie ścieżka powłoki, w której stoi bramka: z parametru
  # NEXUS_PATH_USLUGI (na ns341156 obowiązkowy), a bez niego z `.env` repozytorium.
  # Bez obu (świeże repozytorium przed instalacją) sprawdzamy ścieżką powłoki.
  SCIEZKA_USLUGI="${NEXUS_PATH_USLUGI:-}"
  if [ -z "$SCIEZKA_USLUGI" ] && [ -f "$KORZEN/.env" ]; then
    SCIEZKA_USLUGI="$(sed -n 's/^PATH=//p' "$KORZEN/.env" | tail -1 | tr -d '"')"
  fi
  ( cd backend && PATH="${SCIEZKA_USLUGI:-$PATH}" "$PYTHON" -c "
import sys
from nexus.doctor import check_programy_narzedzi

wynik = check_programy_narzedzi()
print(wynik.detail)
sys.exit(0 if wynik.ok else 1)
" ) >>"$DZIENNIK" 2>&1
  powiedz "--- programy serwera dla agenta ---"
  # Agent pracuje na programach serwera (run_program); drzewo dziedzin dostaje w instrukcji
  # serwera narzędzi, a wykazu programów nie ma w instrukcji systemowej. Krok pokazuje, ile
  # dziedzin i programów agent zna i jak duża jest instrukcja: argument polecenia ma limit 128 KiB.
  ( cd backend && "$PYTHON" -c "
from nexus.agent.prompt import system_prompt
from nexus.programy_serwera import dziedziny, liczba_programow

tekst = system_prompt(True, True, 4)
print(f'{len(dziedziny())} dziedzin, {liczba_programow()} programów, instrukcja {len(tekst.encode()) // 1024} KiB')
" ) 2>&1 | tee -a "$DZIENNIK" >&2 || true
fi

powiedz "--- budowa interfejsu ---"
( cd frontend && npm run build ) >>"$DZIENNIK" 2>&1

# Wynik sprawdzenia języka witryny (R3-G1-w4): zapisuje go plik WYDANIE-JEZYK wersji (niżej), a
# `wypchnij.sh produkcja` odmawia wersji, w której język nie został sprawdzony. Stan początkowy to
# „pominięty”: krok LanguageTool ustawia go na „sprawdzony” (kod 0) albo „niedostępny” (kod 2).
JEZYK_STAN=pominiety
JEZYK_POWOD="prerender nie biegł"

# Prerender (karta 5.1): każdy adres z mapy witryny dostaje `frontend/dist/prerender/<ścieżka>/index.html`
# z wypełnionym #root, znacznikami głowy i danymi początkowymi; serwer podaje ten plik zamiast pustej
# powłoki (`_strona_spa`), a przeglądarka hydratuje go bez migotania. Dane (cennik, treści portalu,
# mapa witryny) skrypt czyta z działającej instancji: PRERENDER_BAZA, domyślnie produkcja
# na 127.0.0.1:8930. Liczy się wynik: liczba plików równa liczbie adresów mapy i zero błędów –
# inaczej bramka staje. Wydanie zabiera `dist/prerender` razem z `dist` (rsync niżej). Bez skryptu
# prerenderu albo z NEXUS_WYDANIE_PRERENDER=0 krok jest pominięty z komunikatem, a stare
# `frontend/dist-ssr` i `frontend/dist/prerender` znikają (gałąź `else` niżej): inaczej stary pakiet
# ssr trafiłby do `zrodla/frontend` wydania, a stare strony – do `dist`.
if [ -f frontend/scripts/prerender.ts ] && [ "${NEXUS_WYDANIE_PRERENDER:-1}" != 0 ]; then
  powiedz "--- prerender ---"
  PRERENDER_WYNIK="$(mktemp)"
  TYMCZASOWE+=("$PRERENDER_WYNIK")
  if ! ( cd frontend && rm -rf dist-ssr dist/prerender \
      && npx vite build --ssr src/entry-server.tsx --outDir dist-ssr \
      && npm run prerender -- --dist dist --ssr dist-ssr ) >"$PRERENDER_WYNIK" 2>&1; then
    cat "$PRERENDER_WYNIK" >>"$DZIENNIK"
    tail -n 12 "$PRERENDER_WYNIK" >&2
    powiedz "PRZERWANE: prerender nie powstał (instancja z danymi: ${PRERENDER_BAZA:-http://127.0.0.1:8930}; PRERENDER_BAZA wskazuje inną)"
    rm -f "$PRERENDER_WYNIK"
    exit 1
  fi
  cat "$PRERENDER_WYNIK" >>"$DZIENNIK"
  PRERENDER_PODSUMOWANIE="$(grep '^prerender: zapisano' "$PRERENDER_WYNIK" | tail -n 1 || true)"
  rm -f "$PRERENDER_WYNIK"
  PRERENDER_ADRESY="$(sed -n 's/.*adresów \([0-9][0-9]*\).*/\1/p' <<<"$PRERENDER_PODSUMOWANIE")"
  PRERENDER_BLEDY="$(sed -n 's/.*błędów \([0-9][0-9]*\).*/\1/p' <<<"$PRERENDER_PODSUMOWANIE")"
  PRERENDER_PLIKI="$(find frontend/dist/prerender -name index.html 2>/dev/null | wc -l)"
  if [ -z "$PRERENDER_ADRESY" ] || [ "$PRERENDER_ADRESY" -lt 1 ] || [ "$PRERENDER_BLEDY" != 0 ] \
      || [ "$PRERENDER_PLIKI" != "$PRERENDER_ADRESY" ]; then
    powiedz "PRZERWANE: prerender ma ${PRERENDER_PLIKI:-0} plików przy ${PRERENDER_ADRESY:-?} adresach mapy witryny i ${PRERENDER_BLEDY:-?} błędach (oczekiwane: tyle samo plików co adresów i 0 błędów)"
    exit 1
  fi
  powiedz "prerender: $PRERENDER_PLIKI stron z $PRERENDER_ADRESY adresów mapy witryny, 0 błędów"
  # Teksty stron po prerenderze (karta 6.7): LanguageTool sprawdza to, co zobaczy czytelnik i robot.
  # Kod 0 – czysto; 1 – błędy językowe na ekranie, bramka staje; 2 – usługa niedostępna: ostrzeżenie
  # na ekranie i dalej (awaria pomocniczej usługi nie blokuje budowy), chyba że
  # NEXUS_WYDANIE_LANGUAGETOOL=wymagany. Tylko w bramce (z --bez-bramki pominięte). Wynik (także
  # „niedostępny” i „pominięty”) trafia do WYDANIE-JEZYK, a `wypchnij.sh produkcja` takiej wersji odmawia.
  if [ "$BEZ_BRAMKI" != "--bez-bramki" ]; then
    powiedz "--- język witryny (LanguageTool) ---"
    if [ -f deploy/seo/languagetool_witryny.py ]; then
      KOD_JEZYKA=0
      python3 deploy/seo/languagetool_witryny.py --katalog frontend/dist/prerender \
        --adres "${NEXUS_LANGUAGETOOL_ADRES:-http://127.0.0.1:8010}" \
        --wyjatki deploy/seo/languagetool_wyjatki.json 2>&1 | tee -a "$DZIENNIK" >&2 || KOD_JEZYKA="${PIPESTATUS[0]}"
      case "$KOD_JEZYKA" in
        0) JEZYK_STAN=sprawdzony; JEZYK_POWOD="" ;;
        2)
          if [ "${NEXUS_WYDANIE_LANGUAGETOOL:-}" = wymagany ]; then
            powiedz "PRZERWANE: usługa LanguageTool niedostępna, a NEXUS_WYDANIE_LANGUAGETOOL=wymagany"
            exit 1
          fi
          JEZYK_STAN=niedostepny
          JEZYK_POWOD="usługa LanguageTool niedostępna (kod 2)"
          powiedz "UWAGA: LanguageTool niedostępny (danaco-nexus-languagetool, 127.0.0.1:8010) – język witryny niesprawdzony; wersji nie da się wypchnąć na produkcję (uruchom usługę danaco-nexus-languagetool i zbuduj ponownie)"
          ;;
        *)
          powiedz "PRZERWANE: LanguageTool znalazł błędy w tekstach witryny (kod $KOD_JEZYKA)"
          exit 1
          ;;
      esac
    else
      JEZYK_POWOD="brak deploy/seo/languagetool_witryny.py"
      powiedz "--- język witryny: pominięte (brak deploy/seo/languagetool_witryny.py) ---"
    fi
  else
    JEZYK_POWOD="budowa z --bez-bramki"
  fi
else
  if [ ! -f frontend/scripts/prerender.ts ]; then
    JEZYK_POWOD="brak frontend/scripts/prerender.ts"
    POWOD_PRERENDERU="brak frontend/scripts/prerender.ts"
  else
    JEZYK_POWOD="NEXUS_WYDANIE_PRERENDER=0"
    POWOD_PRERENDERU="NEXUS_WYDANIE_PRERENDER=0"
  fi
  rm -rf frontend/dist-ssr frontend/dist/prerender
  powiedz "--- prerender: pominięte ($POWOD_PRERENDERU; usunięto stare dist-ssr i dist/prerender) ---"
fi

# Klienci natywni (Z53): rozszerzenie zawsze, pulpit i Android tylko z certyfikatem i kluczem
# podpisu (deploy/wydania/klienci.sh) — bez nich krok je pomija z powodem na ekranie, a bramka
# idzie dalej. Przed kontrolą plików śledzonych i odciskiem źródeł: obie obejmują też budowę
# klientów. Wynik w .tmp kopii (poza gitem), po bramce w <wersja>/pobieranie. Szczegóły budowy
# do dziennika, podsumowanie (pliki, pominięci klienci) także na ekran. Z --bez-bramki
# (awaryjnie) i z NEXUS_WYDANIE_KLIENCI=0 pomijane — wersja nie ma wtedy katalogu pobieranie.
KLIENCI=""
if [ "$BEZ_BRAMKI" != "--bez-bramki" ] && [ "${NEXUS_WYDANIE_KLIENCI:-1}" = 1 ]; then
  powiedz "--- klienci natywni ---"
  KLIENCI="$KORZEN/.tmp/klienci-$ZNACZNIK"
  TYMCZASOWE+=("$KLIENCI")
  rm -rf "$KLIENCI"
  # shellcheck disable=SC2094
  bash "$KORZEN/deploy/wydania/klienci.sh" "$KLIENCI" 2>>"$DZIENNIK" | tee -a "$DZIENNIK" >&2
fi

# Bramka nie może zmienić pliku śledzonego (Z45): wydanie ma odpowiadać commitowi, z którego
# powstało. Hak `prebuild` odtwarza `frontend/src/dane/narzedzia.ts` z rejestru narzędzi w kodzie —
# różnica znaczy, że rejestr zmienił się bez odtworzenia katalogu, a wydanie niosłoby treść spoza
# historii zmian (sprzeczność 537 i 1050 programów z audytu SEO, 28.09.2026). Liczbę programów
# generator zostawia zapisaną; nową zapisuje `npm run narzedzia -- --odswiez-programy`.
if ! grep -qx 'commit=brak' <<<"$ZRODLO"; then
  ZMIENIONE="$(git status --porcelain --untracked-files=no 2>/dev/null || true)"
  if [ -n "$ZMIENIONE" ]; then
    if [ "$PODGLAD" -eq 1 ]; then
      powiedz "UWAGA: po bramce pliki śledzone różnią się od commita (podgląd — bez odmowy)"
    else
      powiedz "ODMOWA: bramka zmieniła pliki śledzone — wydanie nie odpowiadałoby commitowi"
    fi
    { printf '%s\n' "$ZMIENIONE" | head -n 20 | tee -a "$DZIENNIK" >&2; } || true
    if grep -q 'frontend/src/dane/narzedzia.ts' <<<"$ZMIENIONE"; then
      powiedz "katalog narzędzi z rejestru różni się od zatwierdzonego: cd frontend && npm run narzedzia, zatwierdź frontend/src/dane/narzedzia.ts i zbuduj ponownie"
    fi
    git diff --stat >>"$DZIENNIK" 2>&1 || true
    if [ "$PODGLAD" -eq 0 ]; then exit 1; fi
  fi
fi

# Zanim skopiujemy artefakt: czy to wciąż ten sam kod, który przeszedł bramkę?
powiedz "--- odcisk źródeł ---"
ODCISK_KONIEC="$(odcisk_zrodel)"
if [ "$ODCISK_START" != "$ODCISK_KONIEC" ]; then
  powiedz "PRZERWANE: źródła zmieniły się w trakcie bramki"
  {
    echo "Źródła zmieniły się między startem bramki a budową artefaktu."
    echo "Testy przeszły na innym kodzie niż ten, który trafiłby do wydania."
    echo "Powtórz budowę, gdy nikt nie pisze po drzewie roboczym."
  } | tee -a "$DZIENNIK" >&2
  exit 1
fi

powiedz "--- kopiowanie artefaktu ---"
# Znacznik ma rozdzielczość sekundy: wersja tego samego commita zbudowana w tej samej sekundzie
# już stoi, a `mv` do istniejącego katalogu zagnieździłby w niej nową.
if [ -e "$DOCELOWY" ]; then
  powiedz "PRZERWANE: wersja $ZNACZNIK już istnieje — zbuduj ponownie za chwilę"
  exit 1
fi
rm -rf "$DOCELOWY.tmp"
mkdir -p "$DOCELOWY.tmp"
# Paczki klientów z MANIFEST.json (commit, wersja, sumy) — źródło /pobierz przy
# NEXUS_POBIERANIE_Z_WYDANIA=1 (Z53, backend/nexus/api/modules/pobieranie.py).
if [ -n "$KLIENCI" ]; then
  mv "$KLIENCI" "$DOCELOWY.tmp/pobieranie"
  chmod 755 "$DOCELOWY.tmp/pobieranie"
fi
# Do wydania idzie to, co serwer uruchamia: kod, gotowy interfejs i pliki wdrożeniowe —
# **oraz źródła klientów**, z których ten interfejs powstał.
#
# Źródeł nie było tu do 21 września 2026 i wydanie nie dawało się z niczego odtworzyć: artefakt
# miał `frontend/dist` (kod zbudowany, bez map źródeł), ale nie `frontend/src`. Kopia zapasowa
# serwera obejmuje dane użytkowników, nie repozytorium, więc jedynym miejscem, gdzie żyły
# źródła, było drzewo robocze na tym dysku — z 266 zmienionymi plikami poza commitami.
# Tego samego dnia jedno nieostrożne `git checkout --` skasowało z niego ~180 wierszy pracy
# (odzyskane wyłącznie z zapisu rozmowy, który nikomu nie służy za kopię zapasową).
#
# Koszt: `frontend/src` 2,4 MB, `desktop/src` 208 kB, `extension` 380 kB, lekkie źródła marki
# z gita ok. 1,6 MB, reszta poniżej 100 kB. Źródła marki to pliki `marka/` śledzone przez gita
# (Z61: kod ekranu ładowania i teł, kroje, znak, ikony PWA, kod ruchu, dokumenty) — z nich
# `frontend/scripts/zasoby.py` składa `frontend/public`. Rendery i nagrania pakietów marki
# zostają poza wydaniem: ich wynik jest już w `frontend/dist`. Dochodzi
# `frontend/public/ladowanie/opcje.js`, który jest źródłem i leży tam na stałe (cały ten katalog
# jest w `.gitignore` z wyjątkiem tego pliku). `.gitignore` i `.gitleaks.toml` też wchodzą — bez
# nich odtworzone repozytorium zachowuje się inaczej niż oryginał.
#
# Pliki `*.env` nie wchodzą: `deploy/wydania/produkcja.env` i `przedsionek.env` leżą obok
# skryptów poza gitem i niosą konfigurację etapów, a `tar` całego `deploy/` zabierał je do
# każdego wydania. Jednostki czytają je z repozytorium (stary serwer) albo z konfiguracja/
# (ns341156), nigdy z wydania.
KOD=(backend/nexus deploy README.md CHANGELOG.md NOWOSCI.md)
# W układzie ns341156 z kopii kodu w wersji powstaje też jej środowisko Pythona (niżej),
# a blokada zostaje w wersji: po niej widać, z jakich zależności wersja powstała.
if [ "$UKLAD" = aplikacja ]; then
  KOD+=(backend/pyproject.toml backend/uv.lock)
fi
tar -cf - \
  --exclude='__pycache__' --exclude='*.pyc' --exclude='.pytest_cache' \
  --exclude='node_modules' --exclude='dist' --exclude='*.env' \
  "${KOD[@]}" | tar -xf - -C "$DOCELOWY.tmp"
# Pliki wartości serwera (deploy/serwer/wartosci-*.env) to ścieżki i ustawienia bez sekretów,
# śledzone w gicie. Wykluczenie *.env je pomija, a bez nich wypchnij.sh nie porówna jednostek
# systemd z szablonami wersji (karta 17).
for wartosci in deploy/serwer/wartosci-*.env; do
  if [ -f "$wartosci" ]; then cp -p "$wartosci" "$DOCELOWY.tmp/$wartosci"; fi
done
mkdir -p "$DOCELOWY.tmp/zrodla"
# Tylko pliki marki z gita — w drzewie głównym obok nich leżą rendery i nagrania (.gitignore).
ZRODLA_MARKI=()
if ! grep -qx 'commit=brak' <<<"$ZRODLO"; then
  mapfile -d '' ZRODLA_MARKI < <(git ls-files -z -- marka)
fi
tar -cf - \
  --exclude='node_modules' --exclude='dist' --exclude='__pycache__' --exclude='*.pyc' \
  --exclude='*.env' \
  frontend/src frontend/scripts frontend/package.json frontend/index.html \
  frontend/vite.config.ts frontend/tsconfig.json \
  desktop/src desktop/package.json desktop/test desktop/assets \
  extension android/scripts \
  "${ZRODLA_MARKI[@]}" \
  frontend/public/ladowanie/opcje.js \
  .gitignore .gitleaks.toml \
  | tar -xf - -C "$DOCELOWY.tmp/zrodla"
# Prerender po publikacji materiału (`nexus.portal.prerender`) działa w wydaniu z `zrodla/frontend`:
# skrypt, pakiet `dist-ssr` i kilkadziesiąt pakietów npm (jsdom, react, …), bez pełnego node_modules.
if [ -d frontend/dist-ssr ]; then
  cp -a frontend/dist-ssr "$DOCELOWY.tmp/zrodla/frontend/dist-ssr"
  node deploy/seo/pakiet-prerenderu.mjs frontend "$DOCELOWY.tmp/zrodla/frontend/node_modules" >>"$DZIENNIK"
fi
mkdir -p "$DOCELOWY.tmp/frontend"
# Gotowy interfejs waży 645 MB, z czego 589 MB to nagrania (galeria filmów i kampania);
# właściwy kod strony to 1,4 MB. Nagrania są w każdym wydaniu identyczne, a kopiowane od
# nowa urosły do 48 GB w jeden dzień. `--link-dest` zakłada twarde dowiązanie wszędzie
# tam, gdzie plik jest taki sam jak w poprzednim wydaniu; zmieniony kopiuje się normalnie.
# Jest to bezpieczne: wydania są tylko do odczytu (serwuje je uvicorn), `sprzataj.sh`
# usuwa całe katalogi — czyli odpina dowiązania — a kopia zapasowa obejmuje `frontend/public`
# (źródło nagrań), nie `wydania`. Bez rsynca albo bez poprzedniego wydania kopiujemy po staremu.
# Poprzednie wydanie szukamy w tym samym magazynie, do którego budujemy ($WERSJE).
POPRZEDNI_DIST=""
for katalog in "$WERSJE"/*/frontend/dist; do
  [ -d "$katalog" ] && POPRZEDNI_DIST="$katalog"
done
if [ -n "$POPRZEDNI_DIST" ] && command -v rsync >/dev/null 2>&1; then
  # Dwie opcje, obie konieczne — sprawdzone pomiarem, nie z pamięci:
  # `--checksum`, bo budowa przepisuje cały katalog `dist` i każdy plik ma nowy czas
  #   modyfikacji; zwykłe porównanie (rozmiar + czas) uznałoby wszystko za zmienione,
  # `--no-times`, bo rsync dowiązuje tylko pliki zgodne **i treścią, i atrybutami** —
  #   a czas modyfikacji zawsze się różni, więc bez tego nie powstaje ani jedno dowiązanie.
  # Skutek uboczny jest na plus: dowiązany plik zachowuje czas z poprzedniego wydania,
  # więc ETag nagrania przestaje się zmieniać przy każdym wdrożeniu i przeglądarka
  # użytkownika nie ściąga go od nowa.
  # Poprzednia wersja należy do root (utwardzenie, Z52): przy fs.protected_hardlinks=1 konto
  # budujące nie założy dowiązania do cudzego pliku, a rsync wtedy po cichu kopiuje (sprawdzone:
  # kod 0, pełna kopia) — setki MB zamiast kilkunastu. Dowiązania zakłada więc root.
  RSYNC=(rsync)
  if [ "$(stat -c %u "$POPRZEDNI_DIST")" != "$(id -u)" ]; then RSYNC=(sudo -n rsync); fi
  "${RSYNC[@]}" -a --checksum --no-times --link-dest="$POPRZEDNI_DIST" \
    frontend/dist/ "$DOCELOWY.tmp/frontend/dist/"
else
  cp -a frontend/dist "$DOCELOWY.tmp/frontend/dist"
fi
if [ "$UKLAD" = aplikacja ]; then
  powiedz "--- środowisko Pythona wersji (z blokady backend/uv.lock) ---"
  # Każda wersja ma własne .venv, więc cofnięcie wraca także do zależności, a usługa nie
  # sięga do repozytorium. `--relocatable`, bo katalog powstaje jako <znacznik>.tmp i dopiero
  # potem dostaje nazwę docelową. Pakiet `nexus` instaluje się zwykle, nie `-e`: tryb
  # edytowalny zostawiłby w .venv odsyłacz do drzewa roboczego.
  #
  # Wersje zależności pochodzą z zatwierdzonej blokady, z sumami skrótu (`--require-hashes`):
  # do 29.09.2026 brało się je z `uv pip freeze` .venv repozytorium, czyli ze stanu, który
  # nie leżał w historii zmian i który każda sesja mogła po cichu zmienić. `--require-hashes`
  # odrzuca lokalny pakiet bez skrótu, więc projekt instaluje się osobno i bez zależności.
  # Pakiet buduje się z kopii kodu wersji w katalogu tymczasowym, bo setuptools zostawia
  # w źródle `build/` i `*.egg-info`.
  PAKIET="$(mktemp -d)"
  TYMCZASOWE+=("$PAKIET" "$PAKIET.wymagania" "$PAKIET.blokada" "$PAKIET.zamrozenie")
  cp -a "$DOCELOWY.tmp/backend/." "$PAKIET/"
  {
    ( cd backend && "$UV" lock --check >&2 \
      && "$UV" export --frozen --no-dev --no-emit-project --format requirements-txt ) > "$PAKIET.wymagania"
    "$UV" venv --relocatable --python "$PYTHON" "$DOCELOWY.tmp/.venv"
    "$UV" pip install --python "$DOCELOWY.tmp/.venv/bin/python" --compile-bytecode \
      --require-hashes -r "$PAKIET.wymagania"
    "$UV" pip install --python "$DOCELOWY.tmp/.venv/bin/python" --compile-bytecode --no-deps "$PAKIET"
    # Usługa nie może pisać w wersji, więc kodu bajtowego nie odłoży sama przy starcie.
    "$DOCELOWY.tmp/.venv/bin/python" -m compileall -q "$DOCELOWY.tmp/backend/nexus"
  } >>"$DZIENNIK" 2>&1
  powiedz "--- zgodność środowiska wersji z blokadą ---"
  ( cd backend && "$UV" export --frozen --no-dev --no-emit-project --no-hashes ) > "$PAKIET.blokada" 2>>"$DZIENNIK"
  "$UV" pip freeze --python "$DOCELOWY.tmp/.venv/bin/python" --exclude-editable > "$PAKIET.zamrozenie" 2>>"$DZIENNIK"
  "$DOCELOWY.tmp/.venv/bin/python" "$KORZEN/deploy/wydania/zgodnosc-blokady.py" \
    "$PAKIET.blokada" "$PAKIET.zamrozenie" 2>&1 | tee -a "$DZIENNIK" >&2
  rm -rf "$PAKIET" "$PAKIET.wymagania" "$PAKIET.blokada" "$PAKIET.zamrozenie"
fi
git rev-parse HEAD > "$DOCELOWY.tmp/WYDANIE-COMMIT" 2>/dev/null || echo brak > "$DOCELOWY.tmp/WYDANIE-COMMIT"
# Rodzaj bramki, przez którą przeszła wersja. Na produkcję wypchnij.sh przyjmuje tylko „pelna”:
# pełny przebieg wszystkich testów na serwerze (NEXUS_BRAMKA_PELNA=1), nie wybór testów zmienionych.
if [ "$BEZ_BRAMKI" = "--bez-bramki" ]; then
  BRAMKA=pominieta
elif [ "${NEXUS_BRAMKA_PELNA:-0}" = 1 ] && [ "${WYBOR_TESTOW:-}" = pelny ]; then
  BRAMKA=pelna
else
  BRAMKA=czesciowa
fi
printf '%s\nbramka=%s\n' "$ZRODLO" "$BRAMKA" > "$DOCELOWY.tmp/WYDANIE-ZRODLO"
# Zawsze, także pusty: pusty plik mówi „drzewo czyste”, a brak pliku nie mówiłby nic.
if grep -qx 'commit=brak' <<<"$ZRODLO"; then
  : > "$DOCELOWY.tmp/WYDANIE-ZMIANY"
else
  git status --porcelain > "$DOCELOWY.tmp/WYDANIE-ZMIANY" 2>/dev/null || : > "$DOCELOWY.tmp/WYDANIE-ZMIANY"
fi
date -Is > "$DOCELOWY.tmp/WYDANIE-DATA"
# Wynik sprawdzenia języka witryny (wynik=sprawdzony|niedostepny|pominiety). Powstaje przed
# manifestem, więc obejmuje go MANIFEST.sha256: późniejsza podmiana wyniku zmienia sumę wersji
# i zatrzymuje `wypchnij.sh` (sprawdz_manifest) oraz kontrolę integralności.
printf 'wynik=%s\npowod=%s\n' "$JEZYK_STAN" "$JEZYK_POWOD" > "$DOCELOWY.tmp/WYDANIE-JEZYK"
if [ "$JEZYK_STAN" != sprawdzony ]; then
  powiedz "UWAGA: język witryny: $JEZYK_STAN ($JEZYK_POWOD) – wersja nie pójdzie na produkcję"
fi

# Manifest sum (Z52): każdy plik wersji z sumą SHA-256, także WYDANIE-*. Sprawdza go
# `sha256sum -c MANIFEST.sha256` w katalogu wersji i kontrola cykliczna integralności
# (backend/nexus/kontrole/integralnosc_wydania.py); sumę samego manifestu zapisuje dziennik
# budowy i dziennik promocji — poza wersją.
powiedz "--- manifest sum SHA-256 ---"
( cd "$DOCELOWY.tmp" && find . -type f ! -name MANIFEST.sha256 -print0 | LC_ALL=C sort -z \
    | xargs -0 -r sha256sum ) > "$DOCELOWY.tmp/MANIFEST.sha256"
powiedz "manifest: $(wc -l < "$DOCELOWY.tmp/MANIFEST.sha256") plików, sha256 manifestu $(sha256sum "$DOCELOWY.tmp/MANIFEST.sha256" | cut -d' ' -f1)"

# Utwardzenie (Z52): w układzie ns341156 wersja należy do root i nikt nie ma prawa zapisu —
# usługa i konto budujące mogą ją tylko czytać. Przed przemianowaniem: wersja pojawia się od razu
# utwardzona (przemianowanie w tym samym katalogu nie wymaga prawa zapisu do samej wersji).
# NEXUS_WYDANIE_UTWARDZ=0 pomija (np. próba poza serwerem).
if [ "$UKLAD" = aplikacja ] && [ "${NEXUS_WYDANIE_UTWARDZ:-1}" = 1 ]; then
  powiedz "--- utwardzenie wersji: właściciel root, bez prawa zapisu ---"
  if ! sudo -n chown -R root:root "$DOCELOWY.tmp" || ! sudo -n chmod -R a-w "$DOCELOWY.tmp"; then
    powiedz "PRZERWANE: utwardzenie wersji nie wyszło (sudo) — $DOCELOWY.tmp zostaje; usuwa go: sudo /danaco/programy/bin/rm -r $DOCELOWY.tmp"
    exit 1
  fi
  powiedz "--- współdzielenie plików z poprzednimi wersjami ---"
  # Pliki identyczne z plikami innych wersji (treść, właściciel, prawa) stają się twardymi dowiązaniami:
  # każda wersja dalej jest kompletna i niezależna, a na dysku przybywają tylko pliki zmienione.
  # Wersje są niezmienne (root, bez prawa zapisu), więc wspólny plik nie zmieni się w jednej z nich.
  # Niepowodzenie nie przerywa budowy: wersja jest wtedy pełną kopią.
  mapfile -t INNE_WERSJE < <(find "$WERSJE" -mindepth 1 -maxdepth 1 -type d ! -name '.*' ! -name '*.tmp' 2>/dev/null)
  if [ ${#INNE_WERSJE[@]} -gt 0 ]; then
    if ! WYNIK_DOWIAZAN="$(sudo -n hardlink --keep-oldest --ignore-time "$DOCELOWY.tmp" "${INNE_WERSJE[@]}" 2>&1)"; then
      powiedz "UWAGA: współdzielenie plików nie wyszło — wersja jest pełną kopią"
    fi
    printf '%s\n' "$WYNIK_DOWIAZAN" >>"$DZIENNIK"
  fi
fi
mv "$DOCELOWY.tmp" "$DOCELOWY"

powiedz "gotowe: $DOCELOWY"
printf '%s\n' "$ZNACZNIK"
