# Bramki faz — stan weryfikacji (przepisany 11.10.2026)

Wiersze z 30.09 i 1.10 przepisano zgodnie z kodem z 11.10.2026 (audyt `dokumentacja/audyt-2026-10-11/nexus-one.md`).
Od tej daty zakaz właściciela: nie uruchamiano testów ani budów, więc żaden wiersz nie ma wyniku z 11.10.

Znaczenie stanu:
- **sprawdzone <data>** — wynik uruchomienia opisany dowodem z tą datą; nie powtórzony po zmianach kodu z późniejszych dni;
- **nieaktualne** — dowód dotyczy kodu lub usługi, których już nie ma, albo nie dotyczy tego, co bramka wymaga;
- **otwarte** — brak dowodu;
- **tylko kod** — kod istnieje i jest powiązany z resztą, nie uruchomiono go.
Słowa „spełnione” nie używamy bez dowodu z bieżącego kodu.

| Faza | Wymóg | Dowód i jego wiek | Stan |
|---|---|---|---|
| F4 Account | testy, pokrycie ≥ 95% | Pokrycie 98,81% / 95,6% i E2E portalu 3/3 dotyczyły usługi Account z logowaniem hasłem, MFA, passkeys i płatnościami; ADR-0051 usunął ten kod. Dziś `sync/` weryfikuje tokeny Nexus Home, a testy zgodności z Home to `home-contract.test.ts` | nieaktualne; bieżące pokrycie `sync/` nie zmierzone 11.10 |
| F5 Sync | serwer + współpraca z przeglądarką | Testy protokołu (dwa klienty); 30.09 test z prawdziwym Chromium znalazł 422 na każdym żądaniu (gzip) i go poprawiono. `browser.spec.ts` logował przez usunięty portal Account. `sync-two-browsers.mjs` sprawdza jedną zakładkę (`:116-131`); hasła, historia, karty, kolekcje i przestrzenie robocze nie mają testu między urządzeniami | otwarte: test dwóch przeglądarek na obecnym logowaniu przez Home |
| F6 Cloud | testy, pokrycie | Usługa `nexus-cloud` wycofana (ADR-0041); pliki to API Nexusa. Panel Cloud przeglądarki: testy WebUI i `nexus-staging-smoke.py` (lista, wysłanie, link z edycją, 1.10) | tylko kod; test dymny z 1.10 nie powtórzony |
| F7 Asystent | testy, pokrycie | Usługa `nexus-copilot` wycofana (ADR-0043); asystent to rozmowy Nexusa. Na żywo (SSE, kontekst strony, incognito) sprawdzone 1.10 na Linuksie i Windows, przed przejściem na konta Home | sprawdzone 1.10; po ADR-0051 nie powtórzone |
| F8 Linux x64 | budowa, uruchomienie, pakiety | Wydania 1002 i 1003 (`.deb`, `.rpm`, repozytoria apt i dnf, instalacje w kontenerach Debian i Fedora, `apt upgrade` 1002 → 1003), 1.10. Wydanie 1004: pakiety zbudowane tylko jako `.tar.xz`; `.deb` i `.rpm` 1004 nie istnieją | sprawdzone 1.10 (1002, 1003); 1004 otwarte |
| F8 `browser_tests` Nexus | testy przeglądarkowe | 18/18 (30.09); 29/30 w pierwszej próbie wydania 1004 (1.10), `OmniboxOffersToAskNexus` poprawiony w łatce 190, druga próba „w toku”, bez wyniku. Poprawki C++ z 10.10 (`nexus_account_service.cc`, `service_endpoints.cc`) nie były kompilowane | otwarte |
| F8 `nexus_unittests` | testy jednostkowe | 76/76 (1.10, pierwsza próba wydania 1004) | sprawdzone 1.10; nie powtórzone po zmianach z 10.10 |
| F8 `interactive_ui_tests` | skróty paska bocznego | `NexusSidebarShortcutTest` 2/2 (30.09) | sprawdzone 30.09 |
| F8 profile rodzinne | filtr rodzinny | `FamilyPrefsSyncTest` 2/2 z Account (30.09); klient (panel rodzica) usunięty (ADR-0051), serwer Nexusa nie zwraca zasad rodzinnych (`zasady.py`) | nieaktualne |
| F8 MV3 + CWS | rozszerzenia | `RunsManifestV3ExtensionsFromWebStore` (30.09) | sprawdzone 30.09 |
| F8 Nexus Updater (Linux) | aktualizator | Cel `updater` zbudowany, `updater_tests` 366/366 (30.09); serwer aktualizacji 21 testów. Katalog wydań Omaha pusty w obu etapach | sprawdzone 30.09; aktualizacja przeglądarki z serwera otwarta |
| F8 Windows x64 | budowa krzyżowa, instalacja, uruchomienie | Instalacja i uruchomienie w `maszyna-windows`: 1001, 1002, 1003 (1.10; zrzuty w `logs/windows`). 1004: instalator zbudowany 1.10, nie sprawdzony. Bez podpisu Authenticode (B-05). Aktualizacje automatyczne: łatki 120 i 180 w `main`, nie zbudowane; `UpdaterSetup.exe` z oznaczeniem i GUID-y COM — otwarte (ADR-0050) | sprawdzone 1.10 (1001–1003); aktualizacje automatyczne otwarte |
| F8 macOS | budowa, pakiet, notaryzacja | Tylko `mac-*.gn` i ikony; brak maszyny budującej (B-09) | otwarte |
| F8 Android | budowa APK | Tylko `android-arm64.gn`, ikony i osłony `#if !IS_ANDROID`; etap A planu nie ruszył (B-10) | otwarte |
| F8 Linux arm64, Windows ARM64 | budowa | Tylko pliki `args.gn` | otwarte (zakres do decyzji, P-02 audytu) |
| F8 AppImage | format Linux z PRD §4 | Nie wytwarzany; propozycja wykreślenia z pierwszego wydania w ADR-0052 czeka na decyzję właściciela | otwarte (decyzja) |
| F9 | widoki, axe, 4 motywy, pl+en, wygląd | 11.10: strony `settings`, `welcome`, `history`, `notes`, `collections` i ostrzeżenie ochrony mają projekt wizualny wg wzorca nowej karty (ADR-0053); asystent i Cloud dopracowane. Zrzuty wszystkich stron w 4 motywach i 2 językach: `docs/design/zrzuty-2026-10/` (serwer podglądu, dane pokazowe, nie zbudowana przeglądarka). Motywy AMOLED i Północ docierają do stron (`theme.ts`). Testy DOM (Vitest + axe) dopisane dla nowych części, nieuruchomione (zakaz). Kontrast tekstu na gradiencie karty znaczków nowej karty nie jest sprawdzony przez axe (tło gradientowe); strony upstream z motywem: pytanie P-K1 (PRD §7.1) | częściowo: kod i zrzuty z podglądu gotowe; zrzuty zbudowanych zasobów, axe i wygląd stron upstream w AMOLED i Północ po budowie |
| F10 | skany bezpieczeństwa | 30.09 Semgrep, gitleaks, osv, Trivy, ZAP portali, CodeQL na usługach, które dziś są wycofane. 1.10 Semgrep `p/default`, `p/c`, `p/typescript` na nakładce: 0 znalezisk; CodeQL C++ bez budowy: 0 wyników bezpieczeństwa. CodeQL ze śledzeniem budowy nie uruchomiony | sprawdzone 1.10 (nakładka); usługi i portale nieaktualne |
| F11 | start < 2 s, nowa karta < 300 ms | 1.10, `logs/f11-measure.log`, 1002 na hoście obciążonym budowami: start 336 ms, nowa karta 102 ms, 5 stron 412 MB (Edge 366 ms / 140 ms / 473 MB) | sprawdzone 1.10, orientacyjnie |
| F12 | CI, ochrona gałęzi, wydania | Workflowy usunięto 7.10 (`8aaa239`), zostało `dependabot.yml`. Joby z wcześniejszych dokumentów nie istnieją. Lokalne bramki wydań (`zbuduj.sh`) obejmują usługi (`sync/`, `infrastruktura/update-server`, skrypty wdrożenia), nie przeglądarkę | otwarte: bramka przeglądarki (lint, `pnpm -C webui test`, `nexus_unittests`, `export-patches.sh --check`) do odtworzenia |
| — | lint i typy | 30.09–1.10: DS, WebUI, serwer aktualizacji czyste; Account, Cloud i Copilot dotyczą wycofanych usług. Nie powtórzone 11.10 | sprawdzone 1.10 (bez wycofanych usług) |
| F13 | dokumentacja zgodna z kodem | Audyt 11.10 znalazł 23 niezgodności (D-01…D-23). Poprawione w dokumentach 11.10: D-01…D-21 i D-23. D-22 (poprawka service workera Nexusa, B-13) wymaga sprawdzenia na żywo i zostaje w `BLOCKERS.md`. Statusy ADR-0013, 0016, 0017, 0020 były już oznaczone | częściowo (D-22 i dokumenty usuwane razem z `chmura/` i `asystent/`) |
| F14 Sync po ponownym uruchomieniu | Sync „Active” po restarcie | 1.10 w maszynie Windows poprawiono odrzucanie `Authorization: OAuth` w userinfo | sprawdzone 1.10; test dwóch przeglądarek zablokowany (B-13) |
| F14 E2E całości | rejestracja, Cloud ze skanem, model, axe | `stack.spec.ts` i `browser.spec.ts` zależą od usuniętych portali, Mailpit, rejestracji i usług Cloud/asystenta (ADR-0043, ADR-0051); cytowany wynik „5/5 (30.09)” dotyczy tamtej architektury. `nexus-staging-smoke.py` (przez bramę, konto testowe) zostaje jako test dymny wydania | nieaktualne; E2E na obecną architekturę (Home → przeglądarka → Sync, aktualizacje, API Nexusa) otwarte |
