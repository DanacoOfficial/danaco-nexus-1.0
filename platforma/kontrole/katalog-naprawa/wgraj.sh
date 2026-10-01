#!/usr/bin/env bash
# Wgranie pakietu katalogu programów (kopie plików z /danaco/programy w programy/ obok skryptu).
#
#   wgraj.sh --sucho                 przebieg na sucho: tabela plik, suma pakietu, suma z bazy, suma na dysku, status
#   sudo bash wgraj.sh               podmienia pliki, które na dysku nie zmieniły się od zebrania pakietu
#   sudo bash wgraj.sh --przywroc    dodatkowo zakłada pliki, których na dysku brakuje (odtworzenie po usunięciu)
#   --dziennik PLIK                  dziennik zapisanych plików (domyślnie <korzeń>/cache/wgraj-katalog-<data>.tsv); kolumna
#                                    „kopia” to „-”: kopia zapasowa nie zostaje po udanym wgraniu
#   wgraj.sh --usun --sucho          wykaz wpisów rejestru z USUNIETE.tsv: co zostałoby usunięte, a co już usunięto
#   sudo bash wgraj.sh --usun        usuwa z rejestru (<korzeń>/programy/katalog/rejestr) wpisy z USUNIETE.tsv; sam tryb
#                                    usuwania, plików nie podmienia; idempotentny (wpis już usunięty = „bez zmian”)
#
# Kierunek prawdy jest po stronie serwera: plik zmieniony na dysku po zebraniu pakietu (suma inna niż w bazy.sha256)
# zostaje bez zmian i trafia na listę „serwer-nowszy” do porównania. Pakiet odświeża zbierz.sh ze stanu serwera.
# Przed podmianą stara wersja pliku jest kopiowana do <korzeń>/cache/wgraj-kopie/<data>, a zapis idzie w miejscu,
# więc plik zachowuje właściciela, prawa i ACL. Kopia służy wyłącznie do sprawdzenia wgrania (zasada właściciela:
# kopii zapasowych się nie zostawia): po zapisie skrypt porównuje sumę pliku z sumą z pakietu. Zgodna suma – kopia jest
# kasowana od razu (/usr/bin/rm, nie nakładka przenosząca do kosza). Niezgodna suma albo przerwanie skryptu w trakcie
# zapisu (błąd, Ctrl-C, kill) – plik wraca z kopii (wycofanie), kopia jest kasowana po sprawdzeniu przywrócenia,
# a skrypt kończy się kodem 1. Gdy wycofanie samo się nie uda, kopia zostaje i skrypt wypisuje, gdzie.
# Nowy plik: root:programy-zapis 0664, jak sąsiedzi (0775, gdy w pakiecie
# jest wykonywalny, np. nakładka bin/). Cel będący dowiązaniem nie jest nadpisywany (zapis w miejscu poszedłby przez
# dowiązanie do pliku programu) – dostaje status „dowiazanie”; podmianę dowiązania na nakładkę robi zmiany-poza-plikami-*.sh.
# Zmienna DANACO_KORZEN (domyślnie /danaco) wskazuje korzeń, w którym leży programy/ (próby na kopii).
# --usun: przed zmianą plik rejestru jest kopiowany do <korzeń>/cache/wgraj-kopie/<data>, zapis idzie w miejscu (prawa
# i ACL bez zmian) pod blokadą DANACO_BLOKADA (domyślnie /run/lock/danaco-katalog.lock), a wynik trafia do dziennika.
# Po zapisie skrypt czyta plik z powrotem; zgodny odczyt kasuje kopię, błąd zapisu lub odczytu przywraca plik z kopii.
# Zmiany poza plikami (pobrania, pakiety środowisk, prawa blokady Fluttera) robią osobne skrypty zmiany-poza-plikami-*.sh
# – ich opis i polecenia w README.md.
set -euo pipefail

Z=$(cd "$(dirname "$0")" && pwd)
KORZEN=${DANACO_KORZEN:-/danaco}
BAZY="$Z/bazy.sha256"
SUCHO=0
PRZYWROC=0
USUN=0
BLOKADA=${DANACO_BLOKADA:-/run/lock/danaco-katalog.lock}
DATA=$(date -u +%Y%m%d-%H%M%S)
# Kopia ma zniknąć naprawdę: nakładka rm z /danaco/programy/bin przenosi pliki do kosza, a to byłaby kopia zapasowa.
RM=/usr/bin/rm
[ -x "$RM" ] || RM=rm
DZIENNIK="$KORZEN/cache/wgraj-katalog-${DATA%%-*}.tsv"

while [ $# -gt 0 ]; do
  case "$1" in
    --sucho) SUCHO=1 ;;
    --przywroc) PRZYWROC=1 ;;
    --usun) USUN=1 ;;
    --dziennik) shift; DZIENNIK=${1:?brak nazwy pliku po --dziennik} ;;
    -h | --help) sed -n '2,22p' "$0"; exit 0 ;;
    *) echo "nieznana opcja: $1 (wgraj.sh --help)" >&2; exit 2 ;;
  esac
  shift
done

# Tryb --usun: wpisy rejestru z USUNIETE.tsv (polecenie, plik_rejestru, powod). Plików pakietu nie rusza.
usun_wpisy() {
  local wykaz="$Z/USUNIETE.tsv"
  [ -f "$wykaz" ] || { echo "brak w pakiecie: USUNIETE.tsv" >&2; exit 1; }
  if [ "$SUCHO" -eq 0 ]; then
    mkdir -p "$(dirname "$DZIENNIK")" "$(dirname "$BLOKADA")"
    [ -e "$BLOKADA" ] || : > "$BLOKADA"
    exec 9< "$BLOKADA"
    flock 9
  fi
  python3 - "$KORZEN" "$wykaz" "$SUCHO" "$DATA" "$DZIENNIK" << 'PY'
import csv
import json
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

korzen, wykaz, sucho, data, dziennik = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3] == "1", sys.argv[4], Path(sys.argv[5])
katalog = korzen / "programy" / "katalog"


def _usun_puste(katalog_kopii: Path, granica: Path) -> None:
    """Usuwa puste katalogi po skasowanej kopii, od najgłębszego do <data> (katalog granica zostaje)."""
    while katalog_kopii != granica and granica in katalog_kopii.parents:
        try:
            katalog_kopii.rmdir()
        except OSError:
            return
        katalog_kopii = katalog_kopii.parent


pliki: dict[str, list[str]] = {}
with wykaz.open(encoding="utf-8", newline="") as f:
    for wiersz in csv.reader(f, delimiter="\t"):
        if not wiersz or not wiersz[0].strip() or wiersz[0].startswith("#") or wiersz[0] == "polecenie":
            continue
        pliki.setdefault(wiersz[1], []).append(wiersz[0])

if sucho:
    print("polecenie\tplik_rejestru\tstatus")
liczniki = {"do-usuniecia": 0, "usuniety": 0, "bez-zmian": 0, "blad": 0}
for plik, polecenia in pliki.items():
    sciezka = katalog / plik
    if not sciezka.is_file():
        for polecenie in polecenia:
            print(f"{polecenie}\t{plik}\tbrak-pliku-rejestru" if sucho else f"BŁĄD: brak pliku rejestru {sciezka} ({polecenie})")
        liczniki["blad"] += len(polecenia)
        continue
    tekst = sciezka.read_text(encoding="utf-8")
    rejestr = json.loads(tekst)
    obecne = {w.get("polecenie") for w in rejestr["narzedzia"]}
    do_usuniecia = [p for p in polecenia if p in obecne]
    for polecenie in polecenia:
        status = "do-usuniecia" if polecenie in do_usuniecia else "bez-zmian"
        if sucho:
            print(f"{polecenie}\t{plik}\t{status}")
            liczniki[status] += 1
        elif status == "bez-zmian":
            print(f"bez zmian: {polecenie} ({plik}) – już usunięty")
            liczniki[status] += 1
    if sucho or not do_usuniecia:
        continue
    if json.dumps(rejestr, ensure_ascii=False, indent=2) + "\n" != tekst:
        print(f"BŁĄD: {sciezka} ma nietypowy format zapisu (nie da się go odtworzyć bez zmiany reszty) – usuń ręcznie: {', '.join(do_usuniecia)}")
        liczniki["blad"] += len(do_usuniecia)
        continue
    # Kopia istnieje tylko do sprawdzenia zapisu: zgodny odczyt ją kasuje, błąd przywraca plik z kopii.
    rejestr["narzedzia"] = [w for w in rejestr["narzedzia"] if w.get("polecenie") not in do_usuniecia]
    nowy_tekst = json.dumps(rejestr, ensure_ascii=False, indent=2) + "\n"
    kopia = korzen / "cache" / "wgraj-kopie" / data / "programy" / "katalog" / plik
    kopia.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["cp", "-a", str(sciezka), str(kopia)], check=True)
    try:
        with sciezka.open("w", encoding="utf-8") as cel:  # w miejscu: właściciel, prawa i ACL bez zmian
            cel.write(nowy_tekst)
        if sciezka.read_text(encoding="utf-8") != nowy_tekst:
            raise OSError("odczyt po zapisie różni się od zapisanego tekstu")
    except OSError as blad:
        przywrocony = False
        try:
            with sciezka.open("w", encoding="utf-8") as cel:
                cel.write(tekst)
            przywrocony = sciezka.read_text(encoding="utf-8") == tekst
        except OSError:
            pass
        if przywrocony:
            kopia.unlink()
            _usun_puste(kopia.parent, korzen / "cache" / "wgraj-kopie")
            print(f"BŁĄD: zapis {sciezka} nie powiódł się ({blad}) – plik przywrócony z kopii, kopia usunięta")
        else:
            print(f"BŁĄD: zapis {sciezka} nie powiódł się ({blad}) – przywrócenie nieudane, stara wersja: {kopia}")
        liczniki["blad"] += len(do_usuniecia)
        continue
    kopia.unlink()
    _usun_puste(kopia.parent, korzen / "cache" / "wgraj-kopie")
    czas = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    dziennik.parent.mkdir(parents=True, exist_ok=True)
    if not dziennik.exists() or dziennik.stat().st_size == 0:
        dziennik.write_text("czas\tplik\tstatus\tkopia\n", encoding="utf-8")
    with dziennik.open("a", encoding="utf-8") as d:
        for polecenie in do_usuniecia:
            d.write(f"{czas}\t{sciezka}#{polecenie}\tusuniety\t-\n")
            print(f"usunięty: {polecenie} z {sciezka} (kopia zapasowa usunięta po sprawdzeniu zapisu)")
    liczniki["usuniety"] += len(do_usuniecia)
podsumowanie = ", ".join(f"{k} {v}" for k, v in liczniki.items() if v)
print(f"== usunięcia z rejestru: {podsumowanie or 'brak wpisów w wykazie'}", file=sys.stderr)
sys.exit(1 if liczniki["blad"] else 0)
PY
}

if [ "$USUN" -eq 1 ]; then
  if [ "$SUCHO" -eq 0 ] && [ "$(id -u)" -ne 0 ] && [ ! -w "$KORZEN/programy/katalog/rejestr" ]; then
    echo "Uruchom jako root (sudo bash $0 --usun) albo dodaj --sucho" >&2
    exit 1
  fi
  st=0
  usun_wpisy || st=$?
  if [ "$SUCHO" -eq 0 ]; then
    echo "Indeksy przebuduj pod blokadą: sudo flock $BLOKADA python3 deploy/serwer/indeks-skilli.py --rejestr $KORZEN/programy/katalog/rejestr ; katalog/zbuduj_indeks.py (INDEKS.md)"
  fi
  exit "$st"
fi

[ -f "$BAZY" ] || { echo "brak w pakiecie: bazy.sha256" >&2; exit 1; }
if [ "$SUCHO" -eq 0 ] && [ "$(id -u)" -ne 0 ] && [ ! -w "$KORZEN/programy" ]; then
  echo "Uruchom jako root (sudo bash $0) albo dodaj --sucho" >&2
  exit 1
fi

suma() { sha256sum < "$1" | cut -d' ' -f1; }

# Kopia do sprawdzenia wgrania znika po sukcesie (prawdziwe kasowanie, bez kosza); puste katalogi <data> też.
usun_kopie() {
  "$RM" -f -- "$1"
  find "$KORZEN/cache/wgraj-kopie/$DATA" -depth -type d -empty -delete 2> /dev/null || true
}

# Wycofanie podmiany w toku (niezgodna suma, błąd, przerwanie): plik wraca z kopii, a kopia znika po sprawdzeniu sumy.
W_TOKU_CEL=
W_TOKU_KOPIA=
wycofaj() {
  [ -n "$W_TOKU_KOPIA" ] || return 0
  if cat "$W_TOKU_KOPIA" > "$W_TOKU_CEL" && [ "$(suma "$W_TOKU_CEL")" = "$(suma "$W_TOKU_KOPIA")" ]; then
    echo "WYCOFANY: $W_TOKU_CEL wrócił do wersji sprzed podmiany, kopia usunięta" >&2
    usun_kopie "$W_TOKU_KOPIA"
  else
    echo "BŁĄD WYCOFANIA: $W_TOKU_CEL nie wrócił do poprzedniej wersji – stara wersja w $W_TOKU_KOPIA" >&2
  fi
  W_TOKU_CEL=
  W_TOKU_KOPIA=
}
na_wyjsciu() {
  # Przerwanie w trakcie zapisu (błąd polecenia, sygnał) zostawiłoby plik w pół drogi.
  [ -z "$W_TOKU_KOPIA" ] || wycofaj
}
trap na_wyjsciu EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

DO_PODMIANY=0
PRZYWRACANE=0
POMINIETE=0
ZGODNE=0
BRAKI=0
DOWIAZANIA=0
BLEDY=0
if [ "$SUCHO" -eq 1 ]; then
  printf 'plik\tsuma_pakietu\tsuma_bazy\tsuma_dysku\tstatus\n'
else
  mkdir -p "$(dirname "$DZIENNIK")"
  [ -s "$DZIENNIK" ] || printf 'czas\tplik\tstatus\tkopia\n' >> "$DZIENNIK"
fi

while IFS= read -r -d '' zrodlo; do
  wzgledna=${zrodlo#"$Z"/}
  cel="$KORZEN/${wzgledna}"
  s_pakiet=$(suma "$zrodlo")
  s_baza=$(awk -v p="$wzgledna" '$2 == p { print $1 }' "$BAZY")
  s_dysk=-
  [ -f "$cel" ] && s_dysk=$(suma "$cel")
  if [ -L "$cel" ] && [ "$s_dysk" != "$s_pakiet" ]; then
    status=dowiazanie; DOWIAZANIA=$((DOWIAZANIA + 1))
  elif [ "$s_dysk" = "-" ]; then
    if [ "$PRZYWROC" -eq 1 ]; then status=do-przywrocenia; PRZYWRACANE=$((PRZYWRACANE + 1)); else status=brak-na-serwerze; BRAKI=$((BRAKI + 1)); fi
  elif [ "$s_dysk" = "$s_pakiet" ]; then
    status=zgodny; ZGODNE=$((ZGODNE + 1))
  elif [ -n "$s_baza" ] && [ "$s_dysk" = "$s_baza" ]; then
    status=do-podmiany; DO_PODMIANY=$((DO_PODMIANY + 1))
  else
    status=serwer-nowszy; POMINIETE=$((POMINIETE + 1))
  fi
  if [ "$SUCHO" -eq 1 ]; then
    printf '%s\t%s\t%s\t%s\t%s\n' "$cel" "${s_pakiet:0:12}" "${s_baza:0:12}" "${s_dysk:0:12}" "$status"
    continue
  fi
  czas=$(date -u +%FT%T+00:00)
  case "$status" in
    do-podmiany)
      kopia="$KORZEN/cache/wgraj-kopie/$DATA/$wzgledna"
      mkdir -p "$(dirname "$kopia")"
      if ! cp -a "$cel" "$kopia"; then
        usun_kopie "$kopia"
        echo "BŁĄD: nie da się zrobić kopii do sprawdzenia, plik bez zmian: $cel"
        BLEDY=$((BLEDY + 1))
        continue
      fi
      W_TOKU_CEL=$cel
      W_TOKU_KOPIA=$kopia
      if cat "$zrodlo" > "$cel" && [ "$(suma "$cel")" = "$s_pakiet" ]; then
        W_TOKU_CEL=
        W_TOKU_KOPIA=
        usun_kopie "$kopia"
        printf '%s\t%s\tpodmieniony\t-\n' "$czas" "$cel" >> "$DZIENNIK"
        echo "podmieniony: $cel (kopia do sprawdzenia usunięta)"
      else
        echo "BŁĄD: suma pliku po zapisie nie zgadza się z pakietem: $cel"
        wycofaj
        printf '%s\t%s\twycofany\t-\n' "$czas" "$cel" >> "$DZIENNIK"
        BLEDY=$((BLEDY + 1))
      fi
      ;;
    do-przywrocenia)
      tryb=0664
      [ -x "$zrodlo" ] && tryb=0775
      # Plik założony w połowie (błąd zapisu, przerwanie) nie może zostać: wyglądałby przy następnym przebiegu
      # jak „serwer-nowszy” i nikt by go nie dokończył. Po zapisie suma musi zgadzać się z pakietem.
      if install -D -m "$tryb" "$zrodlo" "$cel" && [ "$(suma "$cel")" = "$s_pakiet" ]; then
        if [ "$(id -u)" -eq 0 ]; then chown root:programy-zapis "$cel"; fi
        printf '%s\t%s\tprzywrocony\t-\n' "$czas" "$cel" >> "$DZIENNIK"
        echo "przywrócony: $cel"
      else
        "$RM" -f -- "$cel"
        echo "BŁĄD: założenie pliku nie powiodło się, niepełny plik usunięty: $cel"
        BLEDY=$((BLEDY + 1))
      fi
      ;;
    serwer-nowszy)
      echo "POMINIĘTY (serwer nowszy od pakietu – porównaj z $zrodlo): $cel"
      ;;
    brak-na-serwerze)
      echo "BRAK na serwerze (pominięty; --przywroc założy): $cel"
      ;;
    dowiazanie)
      echo "POMINIĘTY (na serwerze dowiązanie – nakładkę zakłada zmiany-poza-plikami-*.sh): $cel"
      ;;
  esac
done < <(find "$Z/programy" -type f -print0 | sort -z)

echo >&2 "== pakiet: zgodnych $ZGODNE, do podmiany $DO_PODMIANY, do przywrócenia $PRZYWRACANE, braków $BRAKI, serwer-nowszy $POMINIETE, dowiązań $DOWIAZANIA, błędów $BLEDY"
if [ "$SUCHO" -eq 0 ] && [ $((DO_PODMIANY + PRZYWRACANE)) -gt 0 ]; then
  echo "== dziennik zapisanych plików: $DZIENNIK"
  echo "Indeks skilli przebuduj pod blokadą: sudo flock /run/lock/danaco-katalog.lock python3 deploy/serwer/indeks-skilli.py --rejestr $KORZEN/programy/katalog/rejestr"
fi
[ "$BLEDY" -eq 0 ] || exit 1
