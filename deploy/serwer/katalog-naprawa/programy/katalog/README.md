# Katalog programów serwera

Jedno źródło prawdy o programach w `/danaco/programy`: każde polecenie z PATH ma tu wpis.
Czyta go serwer MCP `danaco-programy` (narzędzia `szukaj`, `opis`, `dzialy`, `lista`); z rejestru powstaje
też indeks na dysku — nie trafia do żadnego `CLAUDE.md` ani kontekstu sesji.

```
rejestr/<dział>.json   wpisy: polecenie, sciezka, dzial, do_czego, kiedy_uzywac, wywolanie, proba, status, skill
dzialy.json            jedno zdanie o każdym dziale
skille/<nazwa>/        pełne instrukcje programu (SKILL.md) - wpis wskazuje je polem "skill"
        |  zbuduj_indeks.py
        v
katalog/INDEKS.md           pełny indeks z opisami (dowiązanie /danaco/programy/INDEKS.md)
katalog/sciezki.sh          PATH ze wszystkimi katalogami poleceń
```

## Działy

Według funkcji programu, nie miejsca instalacji. Piętnaście działów, bez działu „inne”:
`3d`, `grafika`, `obraz`, `wideo`, `dzwiek`, `dokumenty`, `kod`, `testy`, `web`, `dane`, `devops`,
`bezpieczenstwo`, `ai`, `mobilne`, `danaco`. Zakres każdego opisuje `dzialy.json`.

## Zakres

Każde polecenie wykonywalne z `/danaco/programy/bin` i z katalogów `DANACO_PROGRAMY_PATH` (`sciezki.sh`).
Wyjątek: interpretery w środowiskach Pythona (`srodowisko/bin/python3.13` itp.) — jedno środowisko to jeden
wpis `python-<nazwa>` z listą ważnych pakietów. Wpisy programów systemowych (`/usr/bin`) są dozwolone,
gdy polecenie jest w PATH.

## Wpis

Pola według `schemat-rejestru.json`. Najważniejsze:
- `do_czego` — 1–2 zdania: co robi i czym się wyróżnia (model widzi najpierw tylko to pole);
- `kiedy_uzywac` — 2–4 sytuacje językiem zadań użytkownika („usuń tło ze zdjęcia”, „lektor po polsku”);
- `wywolanie` — jeden działający przykład; `proba` — szybki test (do 10 s), tylko do odczytu;
- `status` — `dziala` albo `nie-dziala`, wynik próby z dnia `zweryfikowano`;
- `sciezka` — ścieżka, którą znajduje PATH z `/etc/environment`.

## Dodanie programu

1. Program do `/danaco/programy/<obszar>/<nazwa>/` — nie do projektu, `/usr/local` ani katalogu domowego.
2. Polecenie w `/danaco/programy/bin` (pierwszy katalog ścieżki każdej sesji): dowiązanie do programu,
   a nakładka, gdy program potrzebuje zmiennych — modele z dysku bez sieci (`bin/docling`, `bin/whisperx`)
   albo własne biblioteki (`postgresql-18/nakladka.sh`). Katalogów `srodowiska/*/bin` nie dopisuje się
   do ścieżki: każdy ma własne `python` i `pip`.
3. Wpis w `rejestr/<dział>.json` według `schemat-rejestru.json`; `sciezka` wskazuje polecenie z punktu 2,
   `skill` — katalog w `skille/`, jeśli jest.
4. `python3 /danaco/programy/katalog/zbuduj_indeks.py`

## Pochodzenie

411 wpisów odzyskano 2026-09-22 z rejestru wycofanego tego dnia
(`/danaco/kosz/cofniecie-2026-09-22/danaco/programy/.kontekst/rejestr`). 2026-09-29 rejestr uporządkowano:
44 pliki (`dodatki-*`, `srodowisko-*`, `jezyk-*`, `uzupelnienie.json` itd.) scalono w pliki działów,
pole `kategoria` zastąpiło pole `dzial`, dopisano brakujące polecenia i usunięto wpisy bez polecenia w PATH.
