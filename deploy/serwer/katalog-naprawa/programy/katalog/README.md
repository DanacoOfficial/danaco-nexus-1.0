# Katalog programów serwera

Jedno źródło prawdy o programach w `/danaco/programy`: rejestr `rejestr/<dział>.json`. Z niego
biorą się programy w PATH i ich opisy — nic z tego nie trafia do żadnego `CLAUDE.md`.

```
rejestr/<dział>.json        wpisy: polecenie, ścieżka, kategoria, do_czego, kiedy_uzywac, wywołanie
   |        |
   |        +-- programy (w PATH)     opisy wprost z rejestru: programy <temat>, programy -p <nazwa>,
   |                                  programy -d <dział>, programy -z (zasoby); instrukcje ze skille/
   +-- zbuduj_indeks.py
         ~/.profile (blok „programy serwera danaco”)  indeks poleceń według katalogów i PATH wprost
         katalog/sciezki.sh                            ten sam PATH dla powłok bez logowania (~/.bashrc)
```

Programy uruchamia się po nazwie: katalogi poleceń są w PATH — `/etc/environment` (sesje z PAM,
np. SSH) i blok w `~/.profile` konta (powłoka logowania). Pierwszy katalog to `/danaco/programy/bin`.
Blok w `~/.profile` wymienia się przy każdym biegu generatora, reszta pliku zostaje; generator zmienia
tylko profile, które już mają blok (albo dawne wczytanie `sciezki.sh`).

Szukanie programu do zadania: `programy <temat>` (nazwa, opis, „kiedy używać”, bez polskich znaków też;
kilka słów zawęża wynik do wpisów z każdym z nich), szczegóły i instrukcja: `programy -p <nazwa>`
(przy literówce podpowiada podobne nazwy). Instrukcja samego polecenia: skill `programy`.

## Dodanie programu

1. Program do `/danaco/programy/<nazwa>/` — nie do projektu, `/usr/local` ani katalogu domowego.
2. Polecenie w `/danaco/programy/bin` (pierwszy katalog ścieżki każdej sesji): dowiązanie do programu,
   a nakładka, gdy program potrzebuje zmiennych — modele z dysku bez sieci (`bin/docling`, `bin/whisperx`)
   albo własne biblioteki (`postgresql-18/nakladka.sh`). Katalogów `srodowiska/*/bin` nie dopisuje się
   do ścieżki: każdy ma własne `python` i `pip`.
3. Wpis w `rejestr/<dział>.json` według `schemat-rejestru.json`; `sciezka` wskazuje polecenie z punktu 2.
4. `python3 /danaco/programy/katalog/zbuduj_indeks.py` — odświeża blok w `~/.profile` i `sciezki.sh`;
   `programy` widzi nowy wpis od razu.

## Pochodzenie

411 wpisów odzyskano 2026-09-22 z rejestru wycofanego tego dnia (dawny katalog `.kontekst/rejestr`,
kopia z kosza już usunięta) — tylko te, których programy nadal istnieją. `uzupelnienie.json` opisuje programy bez wpisu,
w tym przeniesione z `danaco-nexus/programy`.
