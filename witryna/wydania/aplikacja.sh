# shellcheck shell=bash disable=SC2153
# Haki wydań witryny Nexusa (nexus.danaco-nexus.pl) dla wspólnych skryptów repozytorium głównego
# (repozytorium/wydania, konfiguracja wydania/nexus-witryna.conf, opis haków w wydania/README.md).
#
# Plik tylko definiuje funkcje: wczytują go zbuduj.sh i kopia-budowy.sh z drzewa budowy (korzeń
# repozytorium Nexusa) oraz wypchnij.sh, cofnij.sh i dym.sh z wersji, na której działają — dlatego
# wersja niesie go w witryna/wydania/aplikacja.sh.
#
# Wersja (wersje/<znacznik>):
#   strona/              katalog WWW (wynik astro build)
#   caddy/witryna.caddy  fragment Caddy: przekierowania 301, adresy bez .html, nagłówki, strona 404;
#                        importuje go brama /etc/caddy/witryny/danaco-nexus-witryna.caddy
#   zrodla/              eksport treści portalu użyty w budowie
#   kontrola/            raporty bramki (cennik, odnośniki, vnu, język, adresy, axe)
#   WYDANIE-TRESCI       źródło i suma SHA-256 eksportu treści
#
# Parametry budowy (zmienne środowiska):
#   WITRYNA_TRESCI        pusto — świeży eksport treści portalu z produkcji Nexusa
#                         (narzedzia/eksport-tresci.sh); „migawka” — tresci/tresci-portalu.json
#                         z commita; ścieżka — wskazany plik eksportu
#   CENNIK_PLIK           cennik aplikacji zapisany wcześniej zamiast pobrania z aplikacji; wersja
#                         dostaje wtedy bramka=czesciowa (na produkcję tylko --pilne)
#   CENNIK_API            inny adres cennika aplikacji (np. przedsionek)
#   WITRYNA_LANGUAGETOOL  adres LanguageTool (domyślnie http://127.0.0.1:8010); usługa niedostępna —
#                         bramka=czesciowa
#   CADDY, VNU, PNPM      programy (domyślnie z /danaco/programy/bin)
# Test dymny: WITRYNA_DYM_ADRES zmienia adres etapu (domyślnie ADRES_PRODUKCJI albo
# ADRES_PRZEDSIONKA z konfiguracji, połączenie z bramą na 127.0.0.1); przeładowanie bramy po zmianie
# etapu: WITRYNA_BRAMA_JEDNOSTKA (domyślnie danaco-caddy.service).

# Program serwera po nazwie: promocje biegną przez sudo, którego PATH nie zna /danaco/programy/bin.
program_witryny() {
  local zmienna="$1" nazwa="$2"
  if [ -n "${!zmienna:-}" ]; then
    printf '%s\n' "${!zmienna}"
  elif command -v "$nazwa" >/dev/null 2>&1; then
    command -v "$nazwa"
  else
    printf '/danaco/programy/bin/%s\n' "$nazwa"
  fi
}

# Zależności z blokady pnpm, bez sieci: pakiety pochodzą z magazynu półki web-biblioteki serwera.
przygotuj_kopie_aplikacji() {
  (cd "$1/witryna" &&
    PNPM_CONFIG_CACHE_DIR="${PNPM_CONFIG_CACHE_DIR_WITRYNA:-/danaco/programy/zasoby/pnpm/cache}" \
      "$(program_witryny PNPM pnpm)" install --offline --frozen-lockfile)
}

sprawdz_parametry_aplikacji() {
  case "${WITRYNA_TRESCI:-}" in
    '' | migawka) ;;
    *)
      [ -r "$WITRYNA_TRESCI" ] || {
        echo "WITRYNA_TRESCI: nie ma pliku $WITRYNA_TRESCI (pusto: eksport z produkcji; migawka: plik z commita)." >&2
        exit 2
      }
      ;;
  esac
  if [ -n "${CENNIK_PLIK:-}" ] && [ ! -r "$CENNIK_PLIK" ]; then
    echo "CENNIK_PLIK: nie ma pliku $CENNIK_PLIK." >&2
    exit 2
  fi
  [ -x "$KORZEN_KODU/witryna/node_modules/.bin/astro" ] || {
    echo "W $KORZEN_KODU/witryna nie ma zależności (node_modules/.bin/astro) — pnpm install --offline --frozen-lockfile." >&2
    exit 2
  }
}

# Odcisk tego, z czego powstaje wersja: pliki witryny i bramka języka z jej wyjątkami.
odcisk_aplikacji() {
  git ls-files -z -- witryna deploy/seo/languagetool_witryny.py deploy/seo/languagetool_wyjatki.json 2>/dev/null |
    LC_ALL=C sort -z | xargs -0 -r cat 2>/dev/null | cksum
}

# Fragment Caddy wersji jest poprawny w obu miejscach, w których stoi: na poziomie bloku adresu
# (brama witryny, podgląd) i w ostatnim handle obok ścieżek aplikacji. Sama kontrola składni
# (caddy adapt): bez serwera i bez panelu administracyjnego.
sprawdz_fragment_caddy() {
  local fragment="$1" strona="$2" konfiguracja wynik
  konfiguracja="$(mktemp)"
  printf '{\n\tadmin off\n\tauto_https off\n}\nhttp://127.0.0.1:1 {\n\timport %s %s\n}\nhttp://127.0.0.1:2 {\n\thandle /api/* {\n\t\trespond 204\n\t}\n\thandle {\n\t\timport %s %s\n\t}\n}\n' \
    "$fragment" "$strona" "$fragment" "$strona" >"$konfiguracja"
  if wynik="$("$(program_witryny CADDY caddy)" adapt --config "$konfiguracja" --adapter caddyfile 2>&1 >/dev/null)"; then
    rm -f "$konfiguracja"
    return 0
  fi
  rm -f "$konfiguracja"
  printf '%s\n' "$wynik" | tail -n 5 >&2
  return 1
}

# Adresy witryny pod $1 (dalsze argumenty idą do curl, np. --resolve): strona główna 200 z HTML,
# każde przekierowanie 301 z fragmentu Caddy $2 (bez wariantów z ukośnikiem) na swój cel,
# nieistniejący adres 404 ze stroną błędu. Wiersze „dym: …”; kod 0 — działa, 1 — nie działa.
sprawdz_adresy_witryny() {
  local adres="${1%/}" fragment="$2" roboczy kod lokalizacja z cel bledy=0 przekierowan=0
  shift 2
  roboczy="$(mktemp -d)"
  zapytaj() {
    curl -sS --max-time 10 -o "$roboczy/tresc" -D "$roboczy/naglowki" -w '%{http_code}' "$@" 2>/dev/null || true
  }
  zle() {
    echo "dym: $*"
    bledy=$((bledy + 1))
  }

  kod="$(zapytaj "$@" "$adres/")"
  if [ "$kod" = 200 ] && grep -qi '<html' "$roboczy/tresc" 2>/dev/null; then
    echo "dym: $adres/ — 200, HTML"
  else
    zle "$adres/ — ${kod:-brak odpowiedzi} (oczekiwane 200 i HTML)"
  fi

  if [ ! -r "$fragment" ]; then
    zle "nie ma fragmentu Caddy $fragment — przekierowań nie sprawdzono"
  else
    while read -r z cel; do
      cel="${cel//\{?query\}/}"
      kod="$(zapytaj "$@" "$adres$z")"
      lokalizacja="$(sed -n 's/^[Ll]ocation: *//p' "$roboczy/naglowki" 2>/dev/null | tr -d '\r' | tail -n 1)"
      if [ "$kod" = 301 ] && [ "$lokalizacja" = "$cel" ]; then
        przekierowan=$((przekierowan + 1))
      else
        zle "$z — ${kod:-brak odpowiedzi} ${lokalizacja:-bez przekierowania} (oczekiwane 301 na $cel)"
      fi
    done < <(sed -n 's/^redir \(\/[^ ]*[^/ ]\) \([^ ]*\) 301$/\1 \2/p' "$fragment")
    if [ "$przekierowan" -gt 0 ]; then
      echo "dym: przekierowania 301 starych adresów: $przekierowan na właściwe cele"
    elif ! grep -q '^redir /' "$fragment"; then
      zle "fragment Caddy $fragment nie ma przekierowań 301"
    fi
  fi

  z="/nie-ma-takiej-strony-$RANDOM$RANDOM"
  kod="$(zapytaj "$@" "$adres$z")"
  if [ "$kod" = 404 ] && grep -qi '<html' "$roboczy/tresc" 2>/dev/null; then
    echo "dym: $z — 404, strona błędu"
  else
    zle "$z — ${kod:-brak odpowiedzi} (oczekiwane 404 ze stroną błędu)"
  fi
  rm -rf "$roboczy"
  [ "$bledy" -eq 0 ]
}

# Podgląd na 127.0.0.1 na czas bramki: osobny proces Caddy z fragmentem budowanej wersji, bez
# panelu administracyjnego i bez HTTPS. Ustawia ADRES_PODGLADU; zatrzymuje go zatrzymaj_podglad
# (i pułapka EXIT zbuduj.sh przez SPRZATANIE).
uruchom_podglad() {
  local fragment="$1" strona="$2" katalog="$3" port proba
  port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
  mkdir -p "$katalog/dane" "$katalog/konfiguracja"
  printf '{\n\tadmin off\n\tauto_https off\n\tpersist_config off\n\tstorage file_system %s\n}\nhttp://127.0.0.1:%s {\n\timport %s %s\n}\n' \
    "$katalog/dane" "$port" "$fragment" "$strona" >"$katalog/Caddyfile"
  XDG_DATA_HOME="$katalog/dane" XDG_CONFIG_HOME="$katalog/konfiguracja" \
    "$(program_witryny CADDY caddy)" run --config "$katalog/Caddyfile" --adapter caddyfile >"$katalog/caddy.log" 2>&1 &
  PID_PODGLADU=$!
  SPRZATANIE+=("zatrzymaj_podglad")
  ADRES_PODGLADU="http://127.0.0.1:$port"
  for proba in $(seq 1 50); do
    if curl -s -o /dev/null "$ADRES_PODGLADU/"; then return 0; fi
    kill -0 "$PID_PODGLADU" 2>/dev/null || break
    sleep 0.2
  done
  echo "Podgląd Caddy nie wstał po $proba próbach (dziennik: $katalog/caddy.log):" >&2
  tail -n 5 "$katalog/caddy.log" >&2
  return 1
}

zatrzymaj_podglad() {
  if [ -n "${PID_PODGLADU:-}" ] && kill -0 "$PID_PODGLADU" 2>/dev/null; then
    kill "$PID_PODGLADU" 2>/dev/null || true
    wait "$PID_PODGLADU" 2>/dev/null || true
  fi
  PID_PODGLADU=""
}

# Budowa i bramka witryny. Pełna bramka: cennik z aplikacji, cele starych adresów aplikacji,
# odnośniki, HTML, język, adresy na podglądzie i dostępność. Każda czerwona kontrola przerywa
# budowę; brak cennika z aplikacji (CENNIK_PLIK) albo LanguageTool daje bramka=czesciowa.
# shellcheck disable=SC2034
zbuduj_aplikacji() {
  local witryna="$KORZEN_KODU/witryna" eksport kod_jezyka=0
  WITRYNA_ROBOCZY="$(mktemp -d)"
  TYMCZASOWE+=("$WITRYNA_ROBOCZY")
  mkdir -p "$WITRYNA_ROBOCZY/zrodla" "$WITRYNA_ROBOCZY/caddy" "$WITRYNA_ROBOCZY/kontrola"
  eksport="$WITRYNA_ROBOCZY/zrodla/tresci-portalu.json"

  powiedz "--- treści portalu ---"
  case "${WITRYNA_TRESCI:-}" in
    '')
      bash "$witryna/narzedzia/eksport-tresci.sh" "$eksport" >>"$DZIENNIK" 2>&1
      WITRYNA_ZRODLO_TRESCI="eksport z produkcji Nexusa (narzedzia/eksport-tresci.sh)"
      ;;
    migawka)
      install -m 0644 "$witryna/tresci/tresci-portalu.json" "$eksport"
      WITRYNA_ZRODLO_TRESCI="migawka z commita (tresci/tresci-portalu.json)"
      ;;
    *)
      install -m 0644 "$WITRYNA_TRESCI" "$eksport"
      WITRYNA_ZRODLO_TRESCI="plik $WITRYNA_TRESCI"
      ;;
  esac
  powiedz "treści: $WITRYNA_ZRODLO_TRESCI"

  powiedz "--- budowa Astro ---"
  rm -rf "$witryna/dist"
  (cd "$witryna" && TRESCI_PORTALU="$eksport" ASTRO_TELEMETRY_DISABLED=1 node_modules/.bin/astro build) >>"$DZIENNIK" 2>&1
  [ -f "$witryna/dist/index.html" ] && [ -f "$witryna/dist/404.html" ] || {
    powiedz "PRZERWANE: budowa Astro nie dała dist/index.html i dist/404.html"
    return 1
  }

  powiedz "--- fragment Caddy ---"
  node "$witryna/narzedzia/caddy.mjs" "$WITRYNA_ROBOCZY/caddy/witryna.caddy" >>"$DZIENNIK" 2>&1
  sprawdz_fragment_caddy "$WITRYNA_ROBOCZY/caddy/witryna.caddy" "$witryna/dist" 2>>"$DZIENNIK"

  if [ "$BEZ_BRAMKI" = --bez-bramki ]; then return 0; fi
  RODZAJ_BRAMKI=pelna

  powiedz "--- bramka cen ---"
  if [ -n "${CENNIK_PLIK:-}" ]; then
    RODZAJ_BRAMKI=czesciowa
    powiedz "UWAGA: cennik z pliku $CENNIK_PLIK, nie z aplikacji — bramka=czesciowa"
  fi
  node "$witryna/narzedzia/kontrola/cennik.mjs" ${CENNIK_PLIK:+"$CENNIK_PLIK"} 2>&1 |
    tee "$WITRYNA_ROBOCZY/kontrola/cennik.txt" | tee -a "$DZIENNIK" >&2

  powiedz "--- cele adresów aplikacji ---"
  node "$witryna/narzedzia/kontrola/migracja.mjs" "$witryna/dist" 2>&1 |
    tee "$WITRYNA_ROBOCZY/kontrola/migracja.txt" | tee -a "$DZIENNIK" >&2

  powiedz "--- odnośniki, mapa witryny, przekierowania ---"
  node "$witryna/narzedzia/kontrola/odnosniki.mjs" "$witryna/dist" 2>&1 |
    tee "$WITRYNA_ROBOCZY/kontrola/odnosniki.txt" | tee -a "$DZIENNIK" >&2

  powiedz "--- HTML (Nu Html Checker) ---"
  if ! nice -n 10 "$(program_witryny VNU vnu)" --errors-only --skip-non-html --format text --stdout "$witryna/dist" \
    >"$WITRYNA_ROBOCZY/kontrola/vnu.txt" 2>&1; then
    tail -n 20 "$WITRYNA_ROBOCZY/kontrola/vnu.txt" | tee -a "$DZIENNIK" >&2
    powiedz "PRZERWANE: Nu Html Checker zgłosił błędy HTML"
    return 1
  fi
  powiedz "HTML: bez błędów ($(find "$witryna/dist" -name '*.html' | wc -l) stron)"

  powiedz "--- język (LanguageTool) ---"
  node "$witryna/narzedzia/kontrola/jezyk.mjs" "$witryna/dist" "$WITRYNA_ROBOCZY/jezyk" >>"$DZIENNIK" 2>&1
  python3 "$KORZEN_KODU/deploy/seo/languagetool_witryny.py" --katalog "$WITRYNA_ROBOCZY/jezyk" \
    --adres "${WITRYNA_LANGUAGETOOL:-http://127.0.0.1:8010}" \
    --wyjatki "$KORZEN_KODU/deploy/seo/languagetool_wyjatki.json" \
    >"$WITRYNA_ROBOCZY/kontrola/jezyk.txt" 2>&1 || kod_jezyka=$?
  case "$kod_jezyka" in
    0) powiedz "język: $(tail -n 1 "$WITRYNA_ROBOCZY/kontrola/jezyk.txt")" ;;
    2)
      RODZAJ_BRAMKI=czesciowa
      powiedz "UWAGA: LanguageTool niedostępny (${WITRYNA_LANGUAGETOOL:-http://127.0.0.1:8010}) — język niesprawdzony, bramka=czesciowa"
      ;;
    *)
      tail -n 40 "$WITRYNA_ROBOCZY/kontrola/jezyk.txt" | tee -a "$DZIENNIK" >&2
      powiedz "PRZERWANE: LanguageTool znalazł błędy w tekstach witryny (kod $kod_jezyka)"
      return 1
      ;;
  esac
  rm -rf "$WITRYNA_ROBOCZY/jezyk"

  powiedz "--- podgląd: strona główna, przekierowania 301, 404 ---"
  uruchom_podglad "$WITRYNA_ROBOCZY/caddy/witryna.caddy" "$witryna/dist" "$WITRYNA_ROBOCZY/podglad"
  if ! sprawdz_adresy_witryny "$ADRES_PODGLADU" "$WITRYNA_ROBOCZY/caddy/witryna.caddy" \
    >"$WITRYNA_ROBOCZY/kontrola/adresy.txt" 2>&1; then
    tee -a "$DZIENNIK" <"$WITRYNA_ROBOCZY/kontrola/adresy.txt" >&2
    powiedz "PRZERWANE: adresy witryny na podglądzie nie działają"
    return 1
  fi
  tee -a "$DZIENNIK" <"$WITRYNA_ROBOCZY/kontrola/adresy.txt" >&2

  powiedz "--- dostępność (axe) ---"
  if ! nice -n 10 node "$witryna/narzedzia/kontrola/axe.mjs" "$ADRES_PODGLADU" "$WITRYNA_ROBOCZY/kontrola/axe.json" \
    >"$WITRYNA_ROBOCZY/kontrola/axe.txt" 2>&1; then
    grep -v ' naruszenia: 0 ' "$WITRYNA_ROBOCZY/kontrola/axe.txt" | tail -n 20 | tee -a "$DZIENNIK" >&2
    powiedz "PRZERWANE: axe zgłosił naruszenia dostępności"
    return 1
  fi
  powiedz "$(tail -n 1 "$WITRYNA_ROBOCZY/kontrola/axe.txt")"
  zatrzymaj_podglad
  rm -rf "$WITRYNA_ROBOCZY/podglad"
}

# Skład wersji w katalogu $1.
artefakt_aplikacji() {
  local witryna="$KORZEN_KODU/witryna" eksport="$WITRYNA_ROBOCZY/zrodla/tresci-portalu.json"
  cp -a "$witryna/dist" "$1/strona"
  cp -a "$WITRYNA_ROBOCZY/caddy" "$WITRYNA_ROBOCZY/zrodla" "$WITRYNA_ROBOCZY/kontrola" "$1/"
  install -D -m 0644 "$witryna/wydania/aplikacja.sh" "$1/witryna/wydania/aplikacja.sh"
  {
    echo "zrodlo: $WITRYNA_ZRODLO_TRESCI"
    echo "sha256: $(sha256sum "$eksport" | cut -d' ' -f1)"
    node -e 'const d = require(process.argv[1]); console.log("pozycje: " + Object.entries(d.rodzaje).map(([k, v]) => k + " " + v.length).join(", "))' "$eksport"
  } >"$1/WYDANIE-TRESCI"
}

# Przed wystawieniem na etap: wersja jest kompletną wersją witryny, a jej fragment Caddy przechodzi
# kontrolę obecnego Caddy. Brama, która nie importuje układu etapu, to ostrzeżenie.
kontrole_etapu_aplikacji() {
  local wersja="$WERSJE/$1" plik etap brama="${WITRYNA_BRAMA:-/etc/caddy/witryny/danaco-nexus-witryna.caddy}"
  for plik in strona/index.html strona/404.html caddy/witryna.caddy; do
    if [ ! -f "$wersja/$plik" ]; then
      mow "ODMOWA: wersja $1 nie ma $plik — to nie jest wersja witryny"
      exit 1
    fi
  done
  if ! sprawdz_fragment_caddy "$wersja/caddy/witryna.caddy" "$wersja/strona" 2>>"$DZIENNIK_PROMOCJI"; then
    mow "ODMOWA: fragment Caddy wersji $1 nie przechodzi caddy adapt (dziennik: $DZIENNIK_PROMOCJI)"
    exit 1
  fi
  mow "fragment Caddy wersji $1: poprawny (caddy adapt)"
  case "$ETAP" in
    produkcja) etap="$BIEZACA" ;;
    *) etap="$PRZEDSIONEK" ;;
  esac
  if [ -r "$brama" ] && ! grep -qF "import $etap/caddy/witryna.caddy $etap/strona" "$brama"; then
    mow "UWAGA: brama $brama nie importuje $etap/caddy/witryna.caddy — etap $ETAP nie pokaże tej wersji"
  fi
}

# Caddy czyta fragment wersji przy wczytaniu konfiguracji, a strony przez dowiązanie etapu: bez
# przeładowania nowe strony szłyby z przekierowaniami i nagłówkami poprzedniej wersji. Nieudane
# przeładowanie zostawia bramę na poprzedniej konfiguracji — to porażka zmiany etapu.
po_przelaczeniu_aplikacji() {
  local jednostka="${WITRYNA_BRAMA_JEDNOSTKA:-danaco-caddy.service}"
  if systemctl reload "$jednostka" 2>/dev/null || sudo -n systemctl reload "$jednostka"; then
    echo "brama $jednostka przeładowana: fragment Caddy wersji $1 ($ETAP)" >&2
    return 0
  fi
  echo "BŁĄD: przeładowanie $jednostka nie powiodło się — brama ma konfigurację sprzed wersji $1" >&2
  return 1
}

# Test dymny przez bramę: połączenie z 127.0.0.1 pod nazwą etapu (przedsionek nie pyta wtedy
# o hasło), strona główna, przekierowania 301 z fragmentu wersji etapu, 404.
dym_aplikacji() {
  local adres sciezka host port polaczenie=()
  case "$1" in
    produkcja)
      adres="${WITRYNA_DYM_ADRES:-$ADRES_PRODUKCJI}"
      sciezka="$BIEZACA"
      ;;
    *)
      adres="${WITRYNA_DYM_ADRES:-$ADRES_PRZEDSIONKA}"
      sciezka="$PRZEDSIONEK"
      ;;
  esac
  if [ -z "${WITRYNA_DYM_ADRES:-}" ]; then
    host="${adres#*://}"
    host="${host%%/*}"
    case "$adres" in https://*) port=443 ;; *) port=80 ;; esac
    case "$host" in *:*) port="${host##*:}" host="${host%:*}" ;; esac
    polaczenie=(--resolve "$host:$port:127.0.0.1")
  fi
  sprawdz_adresy_witryny "$adres" "$sciezka/caddy/witryna.caddy" "${polaczenie[@]}"
}
