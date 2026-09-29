#!/usr/bin/env bash
# Naprawa katalogu programów serwera — wgranie przygotowanego pakietu (uruchomienie: sudo bash wgraj.sh):
#   - polecenie `programy` w /danaco/programy/bin: opisy programów wprost z rejestru, przez PATH
#     (programy <temat>, programy -p <nazwa>, programy -d <dział>, programy -z), zamiast INDEKS.md,
#   - rejestr: wpis `programy`, bez wpisu źródła kosza (kosz-fuse/main.go usunięty z dysku),
#   - zbuduj_indeks.py bez INDEKS.md (blok w ~/.profile i sciezki.sh), README katalogu,
#   - 17 skilli i 2 pliki references (uvx, pakowanie-aplikacji) bez odwołań do usuniętego
#     /danaco/programy/INDEKS.md (odsyłają do `programy`), nowy skill `programy` (wiersz w lista.tsv),
#   - skille kosz-fuse i danaco-kosz-fuse bez ścieżki usuniętego źródła (/danaco/programy/danaco/kosz-fuse),
#   - danaco_zasoby.py z kosza — polecenie `danaco-zasoby` (używa go agent Nexusa) znów działa;
#     README katalogów danaco/ i danaco/narzedzia/ zgodne z dyskiem (bez kosz-fuse/, z danaco-zasoby),
#   - 5 README programów bez nieistniejących ścieżek (opengrep, llama-cpp, ffmpeg-9, web-biblioteki, python-obrazy),
#   - ~/.profile z indeksem programów i PATH wpisanym wprost: generator wymienia dawne wczytanie sciezki.sh
#     na blok „programy serwera danaco” (reszta pliku, właściciel i prawa zostają; podgląd wyniku:
#     uzytkownik/admin/.profile w tym katalogu).
# Stara wersja każdego podmienianego pliku idzie do kosza (/danaco/programy/bin/rm), więc jest do odzyskania.
# Podmieniany jest tylko plik niezmieniony od przygotowania pakietu (suma w bazy.sha256, 29.09 ok. 06:00);
# plik zmieniony później albo założony po przygotowaniu zostaje, a skrypt go wypisuje do porównania.
set -euo pipefail
Z=$(cd "$(dirname "$0")" && pwd)
RM=/danaco/programy/bin/rm
REPO=/danaco/nexus/repozytorium
BAZY="$Z/bazy.sha256"
POMINIETE=0
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root: sudo bash $0" >&2; exit 1; }
[ -f "$BAZY" ] || { echo "brak w pakiecie: bazy.sha256" >&2; exit 1; }

podmien() {  # podmien <plik w pakiecie> <cel> <prawa> <właściciel:grupa>
  local zrodlo="$Z/$1" cel="$2" baza
  [ -f "$zrodlo" ] || { echo "brak w pakiecie: $1" >&2; exit 1; }
  baza="$(awk -v cel="$cel" '$2 == cel { print $1 }' "$BAZY")"
  if [ -e "$cel" ]; then
    if [ -z "$baza" ] || [ "$(sha256sum < "$cel" | cut -d' ' -f1)" != "$baza" ]; then
      echo "POMINIĘTE (zmieniony albo założony po przygotowaniu pakietu — porównaj z $zrodlo): $cel"
      POMINIETE=$((POMINIETE + 1))
      return 0
    fi
    "$RM" -f "$cel"
  elif [ -n "$baza" ]; then
    echo "POMINIĘTE (usunięty po przygotowaniu pakietu): $cel"
    POMINIETE=$((POMINIETE + 1))
    return 0
  fi
  install -D -m "$3" -o "${4%%:*}" -g "${4##*:}" "$zrodlo" "$cel"
  echo "podmienione: $cel"
}

podmien programy/bin/programy /danaco/programy/bin/programy 0755 root:root
podmien programy/katalog/zbuduj_indeks.py /danaco/programy/katalog/zbuduj_indeks.py 0644 root:root
podmien programy/katalog/README.md /danaco/programy/katalog/README.md 0644 root:root
podmien programy/katalog/rejestr/uzupelnienie.json /danaco/programy/katalog/rejestr/uzupelnienie.json 0644 root:root
podmien programy/danaco/narzedzia/danaco_zasoby.py /danaco/programy/danaco/narzedzia/danaco_zasoby.py 0644 root:root
podmien programy/danaco/narzedzia/README.md /danaco/programy/danaco/narzedzia/README.md 0644 root:root
podmien programy/danaco/README.md /danaco/programy/danaco/README.md 0644 root:root
# README programów ze ścieżkami, których nie ma na dysku (reguły semgrep, próby moss-tts i rvm, skrypt półki npm).
podmien programy/bezpieczenstwo/opengrep/README.md /danaco/programy/bezpieczenstwo/opengrep/README.md 0644 root:root
podmien programy/kod/llama-cpp/README.md /danaco/programy/kod/llama-cpp/README.md 0644 root:root
podmien programy/wideo/ffmpeg-9/README.md /danaco/programy/wideo/ffmpeg-9/README.md 0644 root:root
podmien programy/zasoby/web-biblioteki/README.md /danaco/programy/zasoby/web-biblioteki/README.md 0644 root:root
podmien programy/obraz/python-obrazy/README.md /danaco/programy/obraz/python-obrazy/README.md 0644 root:root
# Każdy plik skilla z pakietu (SKILL.md i references/…) na to samo miejsce pod /danaco.
while IFS= read -r -d '' plik; do
  wzgledna=${plik#"$Z"/}
  podmien "$wzgledna" "/danaco/$wzgledna" 0644 root:root
done < <(find "$Z/programy/katalog/skille" -type f -print0 | sort -z)

# Nowy skill `programy` w liście autorów skilli (indeks-skilli.py bierze z niej dział i katalog).
LISTA=/danaco/programy/katalog/skille/lista.tsv
if ! grep -q "^programy$(printf '\t')" "$LISTA"; then
  [ -z "$(tail -c1 "$LISTA")" ] || echo >> "$LISTA"
  printf 'programy\tnarzedzia-danaco\tbin/programy\tprogramy\n' >> "$LISTA"
  echo "dopisane do lista.tsv: programy"
fi

echo "== indeks skilli (opisy z poprawionych skilli)"
# Pakiet w repozytorium (deploy/serwer/katalog-naprawa) bierze generator obok siebie, kopia w .tmp — z drzewa głównego.
GENERATOR_SKILLI="$REPO/deploy/serwer/indeks-skilli.py"
if [ -f "$Z/../indeks-skilli.py" ]; then GENERATOR_SKILLI="$(cd "$Z/.." && pwd)/indeks-skilli.py"; fi
python3 "$GENERATOR_SKILLI"
echo "== blok programów w ~/.profile i sciezki.sh"
python3 /danaco/programy/katalog/zbuduj_indeks.py
echo "== kontrola"
# Kontrola wypisuje wynik każdego kroku — błąd jednego nie przerywa pozostałych.
set +e
/danaco/programy/bin/programy -p programy
/danaco/programy/bin/danaco-zasoby statystyki | tail -n 3
grep -rl 'INDEKS\.md' /danaco/programy/katalog/skille && echo "UWAGA: zostały odwołania do INDEKS.md" || echo "skille bez odwołań do INDEKS.md"
grep -q 'programy serwera danaco' /danaco/uzytkownik/admin/.profile && echo "profil admin: blok programów jest" \
  || echo "UWAGA: profil admin (.profile) bez bloku programów"
if [ "$POMINIETE" -gt 0 ]; then
  echo "UWAGA: pominiętych plików: $POMINIETE (wiersze POMINIĘTE wyżej) — zmienione po przygotowaniu pakietu, bez podmiany"
fi
