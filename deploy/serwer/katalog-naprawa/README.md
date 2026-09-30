# Naprawa katalogu programów serwera (29.09.2026)

Pakiet plików do `/danaco/programy` i skrypt, który je wgrywa. Katalog `programy/` odpowiada 1:1
ścieżkom pod `/danaco/programy` (np. `programy/bin/programy` → `/danaco/programy/bin/programy`).

```bash
sudo bash deploy/serwer/katalog-naprawa/wgraj.sh
```

Stara wersja każdego podmienianego pliku idzie do kosza (`/danaco/programy/bin/rm`). Podmieniany jest tylko
plik niezmieniony od przygotowania pakietu (sumy w `bazy.sha256`, 29.09 ok. 06:00): plik zmieniony, usunięty
albo założony później zostaje bez zmian, a skrypt wypisuje go jako „POMINIĘTE” do porównania.

## Co naprawia

- **Opisy programów przez PATH** — polecenie `programy` (`programy <temat>`, `-p <nazwa>`, `-d <dział>`, `-z`)
  czyta rejestr w chwili pytania; zastępuje usunięty `/danaco/programy/INDEKS.md`. Nowy skill `programy`
  i wpis w rejestrze (`katalog/rejestr/uzupelnienie.json`, bez wpisu źródła kosz-fuse).
- **PATH i indeks w `~/.profile`** — `katalog/zbuduj_indeks.py` nie pisze już `INDEKS.md`; dawne wczytanie
  `sciezki.sh` w `~/.profile` wymienia na blok „programy serwera danaco” (indeks poleceń według katalogów
  i PATH wprost); reszta pliku, właściciel i prawa zostają.
- **Skille** — 17 skilli i 2 pliki `references/` odsyłają do `programy` zamiast do `INDEKS.md`; skille
  `kosz-fuse`, `danaco-kosz-fuse` i `rm` nie wskazują już usuniętego źródła kosz-fuse.
- **`danaco-zasoby`** — przywrócony `danaco/narzedzia/danaco_zasoby.py` (usunięty 29.09; kopii w koszu już nie ma,
  to jedyna kopia). Z niego korzysta agent Nexusa (`danaco-zasoby szukaj`).
- **README** — katalogu (`katalog/README.md`), `danaco/`, `danaco/narzedzia/` i 5 programów, które wskazywały
  nieistniejące ścieżki (opengrep, llama-cpp, ffmpeg-9, web-biblioteki, python-obrazy).

## Sprawdzenie przed wgraniem

- `sprawdz_proba.py` — kontrole z `backend/tests/test_katalog_serwera.py` na kopii katalogu z nałożonym pakietem:
  przechodzą (jedyna brakująca ścieżka to `danaco_zasoby.py`, który wgrywa pakiet).
- `sprawdz_zasoby.py` — `danaco_zasoby.py` z pakietu widzi 3362 zasoby (test wymaga ponad 1000).
- `sprawdz_readme.py`, `sprawdz_bin.py` — ścieżki w README programów i nakładkach `bin/`, których nie ma na dysku.

Po wgraniu brama wydania (`test_katalog_serwera.py`) ma przejść bez błędów katalogu.

## Próby programów rejestru (runda 2, W4)

`test_proby_programow_z_rejestru` przechodzi dla wszystkich wpisów. Pakiet zawiera poprawione wpisy rejestru
(`katalog/rejestr/*.json`: próby, statusy, opisy), nakładki `bin/` (`plantuml`, `carla`, `rdfgraphisomorphism`,
`python-lektor-chatterbox`, `gpac` (dom w katalogu tymczasowym, gdy `~` jest zamknięty) oraz `rake`, `irb`, `bundle`, `gem`, `ruby` z gemami Rubiego w `GEM_PATH`) i skille
programów (nowe: `plantuml`, `kokoro`, `carla`, `rdfgraphisomorphism`, `audiocpp-model-perf`; uzupełnione:
`ruby`, `mkvtoolnix`). `USUNIETE.tsv` wymienia 11 wpisów rejestru usuniętych, bo programów nie da się sensownie
naprawić. Czego nie da się przenieść jako plik (jar PlantUML, pakiety środowisk, pamięć Hugging Face, cel rustup,
prawa blokady Fluttera), zapisuje `zmiany-poza-plikami-w4.sh`.
