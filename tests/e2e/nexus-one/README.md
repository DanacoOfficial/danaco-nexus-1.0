<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/e2e/nexus-one/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# tests/e2e/nexus-one — Testy end-to-end Nexus One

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

## Cel
Testy na żywo na etapie Danaco Nexus (przedsionek albo staging) z kontem testowym: logowanie, Sync, asystent, pliki. Dawne testy end-to-end portali (`stack.spec.ts`, `browser.spec.ts`, `helpers.ts`) i lokalny stos
`compose/` usunięto 2026-10-11; wynik „5 z 5 (2026-09-30)” cytowany w starych dokumentach nie opisuje obecnego systemu ([Konta wyłącznie w Nexus Home](../../../docs/adr/nexus-one/0051-accounts-only-in-nexus-home.md)).

## Kto korzysta
Autorzy testów Nexus One i właściciel przy wydaniu. Dane konta testowego: `$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/<etap>-konto-testowe.env` (`DANACO_NEXUS_1_ONE_TEST_ADDRESS`, `DANACO_NEXUS_1_ONE_TEST_EMAIL`,
`DANACO_NEXUS_1_ONE_TEST_PASSWORD`); inny plik wskazuje `DANACO_NEXUS_1_ONE_TEST_ENV`.

## Uruchomienie
`pnpm install && pnpm test` w tym katalogu (pod `xvfb-run`; panele boczne istnieją tylko w przeglądarce z oknem). Zmienne: `DANACO_NEXUS_1_BROWSER` (wymagana: ścieżka pliku wykonywalnego zbudowanej przeglądarki
Nexus One; bez niej albo ze ścieżką do nieistniejącego pliku testy przeglądarki kończą się czytelnym błędem, a domyślnej ścieżki nie ma) i `DANACO_NEXUS_1_E2E_LOOPBACK=1` (na serwerze produkcyjnym: przeglądarka łączy się
z etapem przez `127.0.0.1`, bez hasła Basic). Testy API wymagają etapu, na którym konto testowe ma plan z asystentem i chmurą.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus-one.spec.ts` | Playwright: logowanie przeglądarki kontem Home (PKCE), Sync „Active”, panel asystenta, rozmowa z SSE i pliki przez API Nexusa (`/api/cloud`); napisany 2026-10-11, nieuruchomiony | autor testów | tak |
| `sync-two-browsers.mjs` | Sync między dwiema przeglądarkami: zakładka, kolekcja i przestrzeń robocza (preferencje) oraz historia (ostrzeżenie, gdy profil nie ma włączonej synchronizacji historii); haseł z hasłem synchronizacji nie obejmuje, bo ustawienie hasła wymaga okna ustawień Chromium; napisany, nieuruchomiony | autor testów | tak |
| `side-panel.ts` | otwieranie panelu bocznego skrótem (`xdotool` pod Xvfb) i sterowanie przez CDP | autor testów | tak |
| `nexus-staging-smoke.py` | test dymny przez serwer Caddy etapu (część testu dymnego wydania, [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md)) | autor testów | tak |
| `playwright.config.ts` | konfiguracja Playwright | autor testów | tak |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | zależności i polityki łańcucha dostaw pnpm | pnpm | tak |
| `.prettierrc.json`, `.gitignore` | konfiguracja formatowania i wyłączenia z gita | człowiek | tak |

## Sprzątanie
Pliki testowe w plikach konta usuwa sam test (kosz konta testowego czyści właściciel). Raporty Playwright trafiają do `$TMPDIR`.

---

*Koniec dokumentu. tests/e2e/nexus-one — Testy end-to-end Nexus One — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
