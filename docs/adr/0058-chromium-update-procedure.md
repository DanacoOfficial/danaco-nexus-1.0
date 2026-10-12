# ADR-0058: Procedura przejścia na nową wersję Chromium

- Status: proponowana (kontrola i raport konfliktów uruchomione 11.10.2026); pierwsze przeniesienie łatek (na 156.0.8078.25, bez budowy) wykonano 12.10.2026 według ADR-0073; akceptuje właściciel
- Data: 2026-10-11

## Kontekst
PRD §6: od wydania stabilnego Chromium do wydania Nexus ≤ 7 dni, łatki bezpieczeństwa ≤ 48 godzin. Wersja była przypięta
(`CHROMIUM_VERSION` 154.0.8037.57 od 30.09) bez monitoringu i procedury (audyt NO-050).

## Decyzja
`przegladarka/scripts/update-chromium.py`:
1. **`check`** — porównuje przypiętą wersję z wydaniami stabilnymi na Linuksie, Windows, Macu i Androidzie jednocześnie
   (źródło: `chromiumdash`, to samo, które zapisano w `CHROMIUM_REVISION`; ostatnie 30 wydań każdej platformy). Wydania w obrębie
   przypiętej wersji głównej (poprawki bezpieczeństwa, 48 godzin) i nowszej wersji głównej (7 dni) ocenia osobno; termin każdego
   rodzaju liczy od najstarszego wydania nowszego od przypiętego (od chwili, gdy stało się stabilne na wszystkich platformach),
   więc kolejne wydanie nie przesuwa terminu wcześniejszego. Wyjście 0: aktualna; 10: są nowsze wydania, żaden termin nie minął;
   11: któryś termin minął; 1: brak odpowiedzi.
2. **`conflicts <wersja>`** — bez pobierania drzewa próbuje kolejno każdą łatkę z `patches/series` na plikach tego wydania
   (z `chromium.googlesource.com`, same pliki, które łatki zmieniają) tym samym `git apply`, którego używa `apply-patches.sh`;
   do raportu dodaje nadpisania z `overrides/`, których plik zmienił się w Chromium (obrazy pomijane). Raport w Markdown.
3. **`bump <wersja>`** — zapisuje wersję, commit i pozycję gałęzi w `CHROMIUM_VERSION`, `CHROMIUM_REVISION` i wiersze
   MAJOR/MINOR/BUILD w `overrides/chrome/VERSION`; PATCH (licznik wydań Nexus One) zostaje do ręcznego podniesienia;
   wypisuje pliki, które nadal wymieniają starą wersję.

Harmonogram: szablony `nexus-one-chromium.{service,timer}` w `platforma/jednostki/szablony/` repozytorium `danaco-nexus-1.0`
(06:10 i 18:10, dwa razy na dobę; konto bez uprawnień administratora i `OnFailure=` z alarmem). Wyjście 10 jest informacją w
dzienniku, wyjście 11 kończy jednostkę błędem. Szablony czekają w gałęzi `brama-niezawodnosc` na scalenie i nie są zainstalowane.

## Kolejność przejścia
1. `update-chromium.py conflicts <wersja>`; łatki z wynikiem CONFLICT lub MISSING przenieść ręcznie (w drzewie z nową wersją:
   `apply-patches.sh`, poprawka, `export-patches.sh`).
2. Nowe źródła Chromium na serwerze (zadanie admina: `gclient sync --no-history` do `kod/chromium/<wersja>`, potem
   `chromium-drzewo --wersja <wersja>`), `update-chromium.py bump <wersja>`, `sync.sh`.
3. `export-patches.sh --check`: każdy zmieniony plik ma obszar w `patches/areas.txt`.
4. Budowa `linux-x64-testing`, `nexus_unittests`, `browser_tests --gtest_filter='Nexus*'`, potem wydanie (zgoda `/wydanie`).
5. Pliki wymieniające wersję (`docs/research/environment.md`, `sync/apps/api/proto/chromium/REVISION`, domyślna ścieżka w
   `tools/check-chromium-paths.py`, przykłady w testach WebUI) i protokół Sync (`sync/.../proto/chromium`) po przeglądzie zmian w protokole.

## Wynik pierwszego uruchomienia (11.10.2026)
- Przypięte 154.0.8037.57. Wydania stabilne: Linux 155.0.8059.39 (6.10), Windows i Mac 156.0.8078.12 (7.10), Android
  156.0.8078.25 (7.10). Najnowsza stabilna na wszystkich czterech platformach: 155.0.8059.39, w terminie 7 dni od 6.10 minie 13.10.
  Wydania 154.0.8037.92 i .97 (poprawki w obrębie przypiętej wersji) nie są zastosowane.
- Raport konfliktów dla 155.0.8059.39: `docs/wydania/chromium-155.0.8059.39-konflikty.md` — 4 łatki do przeniesienia (010, 040, 045,
  140); pozostałe 18 (z nowymi 200 i 210) nakłada się. Te same łatki nakładają się bez zarzutu na 154.0.8037.57 (kontrola potoku).

## Konsekwencje
- Termin 7 dni na przejście na 155 wymaga decyzji o jednoczesnym nowym drzewie źródeł (admin) i pracy nad czterema łatkami.
- Kontrola nie rozstrzyga, czy wydanie jest poprawką bezpieczeństwa; zakłada, że wydanie w obrębie przypiętej wersji głównej nią jest.
