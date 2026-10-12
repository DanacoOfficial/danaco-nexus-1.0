# Nexus One — Stan weryfikacji

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Stan weryfikacji |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | właściciel produktu · wydawca przeglądarki · deweloper · tester |
| **Przeznaczenie** | Zapisuje stan weryfikacji każdej bramki jakości Nexus One: wymóg, dowód z jego wiekiem i stan, przepisany według kodu z 2026-10-12. |
| **Zakres** | bramki usług (konto, Sync, pliki, asystent), bramki budowy i platform, wydajność, bezpieczeństwo, wydania, zgodność dokumentacji, testy end-to-end |
| **Poza zakresem** | wymagania — [Wymagania produktu](../architecture/prd.md); szczegóły zgodności ze standardem bezpieczeństwa — [OWASP ASVS 5.0 poziom 2](../security/asvs-l2.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](../architecture/prd.md) · [OWASP ASVS 5.0 poziom 2](../security/asvs-l2.md) · [Bramka wydań](../../infrastruktura/docs/bramka-wydan.md) · [Blokady](../../BLOCKERS.md) |
| **Źródła normatywne** | wyniki uruchomień z dni wskazanych w tabeli · audyt z 2026-10-11 (repozytorium główne, `docs/audyt-2026-10-11/`) |
| **Zasada nadrzędna** | Słowa „spełnione” nie używa się bez dowodu z bieżącego kodu; od 2026-10-11 nie uruchamiano testów ani budów, więc żaden wiersz nie ma wyniku z tej daty. |

---

## Spis treści

1. [Znaczenie stanu](#1-znaczenie-stanu)
2. [Bramki](#2-bramki)

---

## 1. Znaczenie stanu

Wiersze z 2026-09-30 i 2026-10-01 przepisano zgodnie z kodem z 2026-10-11 i 2026-10-12. Od 2026-10-11 obowiązuje zakaz właściciela uruchamiania testów i budów, więc żaden wiersz nie ma wyniku z tych dni.

| Stan | Znaczenie |
|---|---|
| sprawdzone `<data>` | wynik uruchomienia opisany dowodem z tą datą; niepowtórzony po zmianach kodu z późniejszych dni |
| nieaktualne | dowód dotyczy kodu lub usługi, których już nie ma, albo nie dotyczy tego, co bramka wymaga |
| otwarte | brak dowodu |
| tylko kod | kod istnieje i jest powiązany z resztą, nie uruchomiono go |
| niepotwierdzone budową | kod i testy napisane, ale nie zbudowane ani nieuruchomione |

---

## 2. Bramki

| Bramka | Wymóg | Dowód i jego wiek | Stan |
|---|---|---|---|
| Fasada konta | testy, pokrycie co najmniej 95% | pokrycie 98,81% i 95,6% oraz test end-to-end portalu 3 z 3 dotyczyły usługi z logowaniem hasłem, drugim składnikiem, kluczami dostępu i płatnościami, którą usunięto ([Konta wyłącznie w Nexus Home](../adr/0051-accounts-only-in-nexus-home.md)); dziś `sync/` weryfikuje tokeny Nexus Home, a zgodność z Home sprawdza `home-contract.test.ts` | nieaktualne; bieżące pokrycie `sync/` niezmierzone 2026-10-11 |
| Sync | serwer i współpraca z przeglądarką | testy protokołu (dwa klienty); 2026-09-30 test z prawdziwym Chromium znalazł kod 422 na każdym żądaniu (gzip) i poprawiono go; `sync-two-browsers.mjs` sprawdza zakładkę, kolekcję, przestrzeń roboczą i historię (ostrzeżenie, gdy profil nie synchronizuje historii); hasła z hasłem synchronizacji, karty i rozszerzenia nie mają testu między urządzeniami; odbiorca wylogowania i kod 401 `token_revoked` mają testy jednostkowe (`backchannel-logout.test.ts`, `home-plan.test.ts`), nieuruchomione | otwarte: test dwóch przeglądarek napisany, nieuruchomiony; niepotwierdzone budową i przedsionkiem |
| Pliki | testy, pokrycie | usługa plików Nexus One wycofana ([Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](../adr/0041-single-account-with-danaco-nexus.md)); pliki to API Nexusa; panel plików przeglądarki: testy WebUI i `nexus-staging-smoke.py` (lista, wysłanie, link z edycją, 2026-10-01) | tylko kod; test dymny z 2026-10-01 niepowtórzony |
| Asystent | testy, pokrycie | usługa asystenta wycofana ([Nexus One jako część pakietu połączonych aplikacji Nexus](../adr/0043-connected-nexus-suite.md)); asystent to rozmowy Nexusa; na żywo (SSE, kontekst strony, incognito) sprawdzone 2026-10-01 na Linuksie i Windows, przed przejściem na konta Home | sprawdzone 2026-10-01; po przejściu na Home niepowtórzone |
| Asystent: jedna tożsamość i pamięć | każde żądanie do asystenta z tokenem konta Nexus Home, bez wyboru modelu ([Asystent w przeglądarce](../adr/0054-assistant-models-documents-plan.md)) | przegląd kodu 2026-10-12: `authorizedFetch` z tokenem konta w każdym wywołaniu asystenta i plików, lista rozmów jest listą konta, incognito poza historią; wiązanie pamięci z `sub` konta, a nie z klientem tokenu, należy do Nexusa i nie jest sprawdzone | kod zgodny; założenie po stronie Nexusa do potwierdzenia |
| Kopia profilu | szyfrowanie hasłem użytkownika, import z przywracaniem ([Kopia profilu: stan i warianty](../adr/0055-profile-backup-options.md)) | `profile-backup.ts`, karta w ustawieniach i punkt mostka `importWorkspace` w kodzie (2026-10-12); testy `profile-backup.test.ts`, `backup-section.test.ts` i `ImportsWorkspaceFromBackup` napisane i nieuruchomione; sprawdzono tylko typy (`tsc`) | testy niepotwierdzone; budowa C++ niewykonana |
| Pierwsze wydanie | Windows x64 i Android ([Platformy i formaty pierwszego wydania](../adr/0057-first-release-platforms.md)) | decyzja właściciela z 2026-10-12; Linux, ARM64 i macOS po pierwszym wydaniu; repozytorium apt i dnf z wydaniami 154.0.8037.57, 1002 i 1003 jest już opublikowane i dostępne pod adresem aktualizacji (stan 2026-10-12), a w katalogu wydań Omaha i w wykazie pobrań nie ma żadnego wydania | zakres ustalony; wydanie Windows i Android otwarte |
| Budowa Linux x64 (po pierwszym wydaniu) | budowa, uruchomienie, pakiety | wydania 1002 i 1003 (`.deb`, `.rpm`, repozytoria apt i dnf, instalacje w kontenerach Debian i Fedora, `apt upgrade` 1002 do 1003), 2026-10-01; wydanie 1004: pakiety zbudowane tylko jako `.tar.xz`, a `.deb` i `.rpm` 1004 nie istnieją | sprawdzone 2026-10-01 (1002, 1003); 1004 otwarte; poza pierwszym wydaniem |
| Testy przeglądarkowe Nexus | `browser_tests` Nexus | 18 z 18 (2026-09-30); 29 z 30 w pierwszej próbie wydania 1004 (2026-10-01), `OmniboxOffersToAskNexus` poprawiony w łatce `190`, druga próba w toku, bez wyniku; poprawki C++ z 2026-10-10 (`nexus_account_service.cc`, `service_endpoints.cc`) nie były kompilowane; od 2026-10-11 dopisane i niekompilowane: `nonce` w `NexusAccountBrowserTest`, strona ostrzeżenia z okrojonym mostkiem (`nexus_panel_ui.cc`), łatka `040` (skróty), łatka `080` (identyfikatory COM), `NexusAccessWindowBrowserTest` | otwarte; niepotwierdzone budową |
| Testy jednostkowe Nexus | `nexus_unittests` | 76 z 76 (2026-10-01, pierwsza próba wydania 1004); dopisane po tej dacie i nieuruchomione: `RejectsAnIdTokenWithAForeignOrMissingNonce`, `RejectsASignInWithoutAnIdToken` (`nexus_account_core_unittest.cc`), `ThemeOnlyScopeAnswersOnlyTheTheme` (`nexus_bridge_handler_unittest.cc`), `access_windows_unittest.cc`, testy `ProfilePolicyProvider` dla godzin dostępu | sprawdzone 2026-10-01; niepowtórzone po zmianach z 2026-10-10 do 2026-10-12; niepotwierdzone budową |
| Testy interaktywne | `interactive_ui_tests`, skróty panelu bocznego | `NexusSidebarShortcutTest` 2 z 2 (2026-09-30); `ModuleShortcutsOpenModules` (`Alt+Shift+1…5`, `nexus_interactive_uitest.cc`, [Dostęp do modułów panelu bocznego z menu i klawiatury](../adr/0038-sidebar-module-access.md)) dopisany 2026-10-12, nieuruchomiony; macOS bez skrótów modułów | sprawdzone 2026-09-30 (2 testy); nowy test niepotwierdzony budową |
| Profile rodzinne | filtr rodzinny | `FamilyPrefsSyncTest` 2 z 2 z dawnego konta (2026-09-30) dotyczył usuniętej ścieżki; filtr to zasady Chromium z Nexusa ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../adr/0059-families-and-organisations-in-nexus.md)), sprawdzenie na żywo po wydaniu; warunek: kod etapu rodzin i organizacji jest w gałęzi głównej Nexusa dopiero po scaleniu gałęzi `rodzina-firma` (do tego czasu `zasady_profilu` zwraca profil osobisty) | do sprawdzenia po scaleniu etapu i wydaniu |
| Rozszerzenia | Manifest V3 i sklep | `RunsManifestV3ExtensionsFromWebStore` (2026-09-30) | sprawdzone 2026-09-30 |
| Aktualizator Linux | `//chrome/updater` | cel `updater` zbudowany, `updater_tests` 366 z 366 (2026-09-30); serwer aktualizacji 21 testów; katalog wydań Omaha pusty w obu etapach | sprawdzone 2026-09-30; aktualizacja przeglądarki z serwera otwarta |
| Windows x64 | budowa krzyżowa, instalacja, uruchomienie | instalacja i uruchomienie w maszynie `maszyna-windows`: 1001, 1002, 1003 (2026-10-01; zrzuty w `logs/windows`); 1004: instalator zbudowany 2026-10-01, niesprawdzony; bez podpisu Authenticode ([Blokady](../../BLOCKERS.md)); aktualizacje automatyczne: łatki `120` i `180` w `main`, niezbudowane; `UpdaterSetup.exe` z oznaczeniem i identyfikatory COM zmienione w łatce `080` (2026-10-11), niezbudowane i niesprawdzone ([Automatyczne aktualizacje Nexus One na Windows](../adr/0050-windows-auto-update.md)) | sprawdzone 2026-10-01 (1001–1003); aktualizacje automatyczne otwarte |
| macOS | budowa, pakiet, notaryzacja | kod i skrypty gotowe (2026-10-11): `mac-*.gn`, łatka `210`, `package-macos.sh` ([Budowa, podpis i notaryzacja na macOS](../adr/0056-macos-build-and-signing.md)); łatki `090` i `210` pasują do plików 156.0.8078.25 (`update-chromium.py conflicts`; niepotwierdzone budową); nie zbudowano, nie podpisano; brak Maca | otwarte; po pierwszym wydaniu |
| Android | budowa APK i AAB, logowanie, Sync, ekrany | rdzeń konta, JNI, Custom Tab, Keystore, delegat kont, aktywności, skrypty podpisu i Google Play w kodzie (2026-10-11); składnia C++ sprawdzona flagami budowy Linux, kod Java sprawdzony `javac` z atrapami zależności; nie zbudowano, nie uruchomiono na urządzeniu; budowa rdzenia niewykonana ([Android — plan](../android-plan.md)) | otwarte; w pierwszym wydaniu |
| Windows ARM64 i Linux arm64 | budowa i pakiet | argumenty GN i pakowanie (`package-windows.sh --variant win-arm64`, `NEXUS_TARGET_CPU` w `sync.sh`); nie zbudowano; Linux arm64 bez sysrootu w drzewie ([Platformy i formaty pierwszego wydania](../adr/0057-first-release-platforms.md)) | otwarte; po pierwszym wydaniu |
| Aktualność Chromium | najwyżej 7 dni od wydania stabilnego; poprawki bezpieczeństwa najwyżej 48 godzin | przypięte 156.0.8078.25 (2026-10-12, [Przejście na Chromium 156](../adr/0073-chromium-156.md)): najnowsze wydanie linii 156 w kanale stabilnym (Android; Windows i Mac 156.0.8078.12; Linux nadal 155.0.8059.39); sześć łatek (`010`, `040`, `045`, `050`, `070`, `140`) przeniesionych na kontekst 156, pozostałe 16 sprawdzone czytaniem kontekstu, wszystkie hunki dopasowane do plików 156; poprawiony dryf interfejsów (`SidePanelUI::From`, `WriteBehavior`, enum omnibox); niepotwierdzone budową (drzewa 156 na serwerze brak); timer `update-chromium.py check` niezainstalowany | pin zgodny z wymaganiem; łatki niepotwierdzone budową; timer otwarty |
| Windows: zasady i MSI | ADMX, ADML i `.reg` z własnym kluczem `Software\Policies\Danaco\NexusOne`, MSI z aktualizatorem wyłączalnym zasadą grupy | decyzje właściciela z 2026-10-12 ([Własny klucz zasad Windows](../adr/0075-own-windows-policy-key.md), [Instalator MSI instaluje też Nexus One Updater](../adr/0076-msi-with-updater.md)): łatka `090` zmienia klucz zasad, generator zapisuje szablon `nexus-one-updater.admx`, `nexus-one.wxs` instaluje `UpdaterSetup.exe` po przeglądarce (`INSTALL_UPDATER=0`); nie zbudowano ani nie sprawdzono na Windowsie | otwarte; niepotwierdzone budową |
| Kontrola czasu dziecka | godziny dostępu ([Kontrola czasu u dziecka](../adr/0060-child-screen-time-control.md)) | filtr nawigacji, strona `access-blocked`, przechowywanie w profilu i testy napisane (2026-10-12); Nexus nie ma jeszcze pola `access_windows` (zgłoszone zespołom Nexusa i Nexus Home); niezbudowane i nieuruchomione | otwarte; niepotwierdzone budową |
| Linux: formaty | `.deb` i `.rpm` z repozytoriów z aktualizacjami, `.tar.xz` dla innych dystrybucji | bez AppImage: decyzja właściciela z 2026-10-12 ([Brak formatu AppImage](../adr/0052-no-appimage.md)); `package.sh` nie wytwarza AppImage | zgodne z decyzją; pakiety 1004 niezbudowane (patrz Budowa Linux x64) |
| Widoki WebUI | widoki, axe, cztery motywy, polski i angielski, wygląd | 2026-10-11: strony `settings`, `welcome`, `history`, `notes`, `collections` i ostrzeżenie ochrony mają projekt wizualny według wzorca nowej karty ([Wzorzec wizualny stron WebUI, motywy na stronach i strona ostrzeżenia ochrony](../adr/0053-webui-visual-pattern.md)); asystent i pliki dopracowane; zrzuty wszystkich stron w czterech motywach i dwóch językach: `docs/design/zrzuty-2026-10/` (serwer podglądu, dane pokazowe, nie zbudowana przeglądarka); motywy AMOLED i Północ docierają do stron (`theme.ts`); testy DOM (Vitest i axe) dopisane dla nowych części, nieuruchomione; kontrast tekstu na gradiencie karty znaczków nowej karty nie jest sprawdzony przez axe (tło gradientowe); strony upstream z motywem wystarczają jako widoki (decyzja właściciela z 2026-10-12, [Widoki WebUI](../architecture/strony-webui.md)) | częściowo: kod i zrzuty z podglądu gotowe; niepotwierdzone budową: zrzuty zbudowanych zasobów, axe i wygląd stron upstream w AMOLED i Północ |
| Skany bezpieczeństwa | skany kodu i zależności | 2026-09-30 Semgrep, gitleaks, osv-scanner, Trivy, ZAP portali i CodeQL na usługach, które dziś są wycofane; 2026-10-01 Semgrep `p/default`, `p/c`, `p/typescript` na nakładce: 0 wyników; CodeQL C++ bez budowy: 0 wyników bezpieczeństwa; CodeQL ze śledzeniem budowy nieuruchomiony | sprawdzone 2026-10-01 (nakładka); usługi i portale nieaktualne |
| Wydajność | start poniżej 2 s, nowa karta poniżej 300 ms | 2026-10-01, `logs/f11-measure.log`, wydanie 1002 na hoście obciążonym budowami: start 336 ms, nowa karta 102 ms, 5 stron 412 MB (Edge 366 ms, 140 ms, 473 MB) | sprawdzone 2026-10-01, orientacyjnie |
| Wydania | wydania przez lokalną bramkę skryptów wydań (bez GitHub Actions: decyzja właściciela z 2026-10-12, [Wydania Nexus One przez lokalną bramkę skryptów wydań](../adr/0074-releases-through-the-local-gate.md)) | przepływy CI usunięto 2026-10-07 (`8aaa239`); w repozytorium nie ma katalogów `.github/workflows`, a Dependabot pilnuje tylko pakietów npm; bramka (`zbuduj.sh nexus-one`, `infrastruktura/deploy/wydania/aplikacja.sh`, opis w [Bramka wydań](../../infrastruktura/docs/bramka-wydan.md)) obejmuje `sync/`, `infrastruktura/update-server`, WebUI przeglądarki (lint, typy, testy z pokryciem), skrypty wdrożenia i stos Compose; Chromium (`nexus_unittests`, `browser_tests`, `export-patches.sh --check`) sprawdza się na maszynach budujących; polityki łańcucha dostaw pnpm ([Polityki łańcucha dostaw pnpm](../adr/0036-pnpm-supply-chain-policies.md)) są w `webui/`, `update-server/`, `e2e/`, `sync/` i `system-projektowy/`, a `pnpm install --frozen-lockfile` przeszedł w każdym z pięciu obszarów 2026-10-12 | bramka WebUI dopisana do skryptu wydań 2026-10-12, nieuruchomiona; część Chromium niepotwierdzona budową |
| Lint i typy | lint i sprawdzanie typów | 2026-09-30 do 2026-10-01: system projektowy, WebUI i serwer aktualizacji czyste; usługi plików i asystenta dotyczą wycofanych usług; niepowtórzone 2026-10-11 | sprawdzone 2026-10-01 (bez wycofanych usług) |
| Zgodność dokumentacji | dokumentacja zgodna z kodem i standardem redakcyjnym Danaco | audyt z 2026-10-11 znalazł 23 niezgodności, poprawione w dokumentach 2026-10-11 z wyjątkiem poprawki service workera Nexusa (czeka na sprawdzenie na żywo, [Blokady](../../BLOCKERS.md)); dokumentację przebudowano według standardu redakcyjnego Danaco 2026-10-12 | częściowo: poprawka service workera i dokumenty usuwane razem z usługami plików i asystenta |
| Sync po ponownym uruchomieniu | Sync „Active” po restarcie | 2026-10-01 w maszynie Windows poprawiono odrzucanie `Authorization: OAuth` w `userinfo`; kod fasady: `sync/apps/api/src/oauth/oauth.controller.ts`; test `nexus-one.spec.ts` czeka na stan „Active”, nieuruchomiony; po zmianie `nonce` (2026-10-11) niepotwierdzone budową i przedsionkiem | sprawdzone 2026-10-01; test dwóch przeglądarek zablokowany poprawką service workera Nexusa |
| Test end-to-end całości | logowanie Home (PKCE), Sync, asystent i pliki przez API Nexusa | 2026-10-11 usunięto `stack.spec.ts`, `browser.spec.ts` i `helpers.ts` (zależały od portali, rejestracji i usług plików i asystenta); wynik „5 z 5 (2026-09-30)” dotyczył tamtej architektury; napisano `infrastruktura/e2e/nexus-one.spec.ts` (Playwright, konto testowe przedsionka, 284 wiersze) i rozszerzono `sync-two-browsers.mjs` (2026-10-12), oba nieuruchomione; `nexus-staging-smoke.py` zostaje jako test dymny wydania | napisane, nieuruchomione; przebieg na przedsionku i w zbudowanej przeglądarce otwarty |

---

*Koniec dokumentu. Stan weryfikacji — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
