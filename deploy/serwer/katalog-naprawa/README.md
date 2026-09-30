# Pakiet katalogu programów serwera

Kopie plików z `/danaco/programy`, które zmieniono w naprawie katalogu (29.09 i 30.09.2026), oraz skrypty do ich
sprawdzenia, wgrania i odświeżenia. Katalog `programy/` odpowiada 1:1 ścieżkom pod `/danaco/programy`
(np. `programy/katalog/skille/tar/SKILL.md` → `/danaco/programy/katalog/skille/tar/SKILL.md`).

## Kierunek prawdy – serwer

`/danaco/programy` nie jest repozytorium git i to serwer jest źródłem prawdy. Pakiet z PR #31 (29.09, ok. 06:00)
zakładał, że nie ma `INDEKS.md`, a źródło kosza przepadło; tego samego dnia serwer poszedł inną drogą
(rejestr rozbity na pliki działowe, `katalog/INDEKS.md` odtworzony, źródło kosza w `/danaco/uslugi/kosz-fuse`),
więc dawne pliki pakietu (polecenie `programy`, `uzupelnienie.json`, README, 17 skilli) wycofano; zostają
w historii gita (commit 732208d). Obecny pakiet to kopie plików serwera zebrane z dziennika zmian.

## Skrypty

| Skrypt | Do czego |
|---|---|
| `wgraj.sh --sucho` | tabela: plik, suma pakietu, suma z `bazy.sha256`, suma na dysku, status (`zgodny`, `do-podmiany`, `serwer-nowszy`, `brak-na-serwerze`) |
| `sudo bash wgraj.sh` | podmienia pliki, które na dysku są takie, jak w `bazy.sha256` (stara wersja idzie do `<korzeń>/cache/wgraj-kopie/<data>`); plik zmieniony na serwerze po zebraniu pakietu zostaje i jest wypisany jako „serwer-nowszy” |
| `sudo bash wgraj.sh --przywroc` | dodatkowo zakłada pliki, których na dysku brakuje (odtworzenie po usunięciu, np. `danaco_zasoby.py`) |
| `zbierz.sh DZIENNIK.tsv` | odświeża pakiet ze stanu serwera według dziennika zmian (kolumny: czas, wykonawca, plik_serwera, dzialanie, kopia, uzasadnienie) i przelicza `bazy.sha256` |
| `sprawdz_bin.py`, `sprawdz_readme.py` | ścieżki w nakładkach `bin/` i README programów, których nie ma na dysku (ta sama reguła co test skilli) |
| `sprawdz_zasoby.py` | czy `danaco_zasoby.py` widzi zasoby serwera (test bramki wymaga ponad 1000) |

Zapisane pliki dopisują się do dziennika (`--dziennik PLIK`, domyślnie `<korzeń>/cache/wgraj-katalog-<data>.tsv`).
Zapis idzie w miejscu, więc plik zachowuje właściciela, prawa i ACL. Zmienna `DANACO_KORZEN` (domyślnie `/danaco`)
pozwala próbować skryptów na kopii.

`programy/danaco/narzedzia/danaco_zasoby.py` to jedyna kopia pliku poza serwerem (usunięto go 29.09, kosz go już
nie ma); `zbierz.sh` zbiera go zawsze.

## Indeks skilli – dwa generatory, dwa zadania

- `deploy/serwer/indeks-skilli.py` buduje `katalog/skille/indeks.json` (polecenie rejestru → skill) z `lista.tsv`,
  uwag `stan-*.tsv` i rejestru. Przebudowa pod blokadą wspólną dla wykonawców:
  `sudo flock /run/lock/danaco-katalog.lock python3 deploy/serwer/indeks-skilli.py --rejestr /danaco/programy/katalog/rejestr`;
  sprawdzenie bez zapisu: to samo z `--sprawdz` (kod 0 = aktualny). Zapis zachowuje prawa i ACL istniejącego pliku.
- `katalog/zbuduj_indeks.py` (na serwerze, poza pakietem) buduje z rejestru `katalog/INDEKS.md`, `sciezki.sh` i blok
  PATH w `~/.profile`. Nie jest duplikatem generatora skilli: pracuje na innym wejściu i innym wyniku, dlatego
  zostają oba.

`indeks.json` i `INDEKS.md` są plikami generowanymi – `zbierz.sh` ich nie kopiuje.

## Próby programów rejestru (runda 2, W4)

`test_proby_programow_z_rejestru` przechodzi dla wszystkich wpisów. Pakiet zawiera poprawione wpisy rejestru
(`katalog/rejestr/*.json`: próby, statusy, opisy), nakładki `bin/` (`plantuml`, `carla`, `rdfgraphisomorphism`,
`python-lektor-chatterbox`, `gpac` (dom w katalogu tymczasowym, gdy `~` jest zamknięty) oraz `rake`, `irb`, `bundle`, `gem`, `ruby` z gemami Rubiego w `GEM_PATH`) i skille
programów (nowe: `plantuml`, `kokoro`, `carla`, `rdfgraphisomorphism`, `audiocpp-model-perf`; uzupełnione:
`ruby`, `mkvtoolnix`). `USUNIETE.tsv` wymienia 11 wpisów rejestru usuniętych, bo programów nie da się sensownie
naprawić. Czego nie da się przenieść jako plik (jar PlantUML, pakiety środowisk, pamięć Hugging Face, cel rustup,
prawa blokady Fluttera), zapisuje `zmiany-poza-plikami-w4.sh`.
