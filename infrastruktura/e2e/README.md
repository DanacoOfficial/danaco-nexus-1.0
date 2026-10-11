# E2E Nexus One (F14)

## Cel
Testy na żywo na etapie Danaco Nexus (przedsionek albo staging) z kontem testowym. Dawne E2E portali
(`stack.spec.ts`, `browser.spec.ts`, `helpers.ts`) i lokalny stos `compose/` usunięto 11.10.2026
(ADR-0043, ADR-0051); wynik „5/5 (30.09)” cytowany w starych dokumentach nie opisuje obecnego systemu.

## Kto korzysta
Autorzy testów Nexus One i właściciel przy wydaniu. Dane konta testowego:
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` (`NEXUS_ONE_TEST_ADRES`, `_EMAIL`, `_HASLO`);
inny plik wskazuje `NEXUS_ONE_TEST_ENV`.

## Wykaz
| Plik | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `nexus-one.spec.ts` | Playwright: logowanie przeglądarki kontem Home (PKCE), Sync „Active”, panel asystenta, rozmowa z SSE i pliki przez API Nexusa (`/api/cloud`); napisany 11.10.2026, jeszcze nie uruchomiony | autor testów | tak |
| `sync-two-browsers.mjs` | Sync między dwiema przeglądarkami: zakładka, kolekcja i przestrzeń robocza (preferencje, ADR-0027) oraz historia (ostrzeżenie, gdy profil nie ma włączonej synchronizacji historii); haseł z hasłem synchronizacji nie obejmuje, bo ustawienie hasła wymaga okna ustawień Chromium (do dopisania po sprawdzeniu przepływu w zbudowanej przeglądarce); napisany, nieuruchomiony | autor testów | tak |
| `side-panel.ts` | otwieranie panelu bocznego skrótem (`xdotool` pod Xvfb) i sterowanie przez CDP | autor testów | tak |
| `nexus-staging-smoke.py` | test dymny przez bramę etapu (wchodzi w skład testu dymnego wydania, `../deploy/stos/README.md`) | autor testów | tak |

## Uruchomienie
`pnpm install && pnpm test` w tym katalogu (pod `xvfb-run`; panele boczne istnieją tylko w przeglądarce z oknem).
Zmienne: `NEXUS_BROWSER` (wymagana: ścieżka pliku wykonywalnego zbudowanej przeglądarki Nexus One; bez niej albo ze ścieżką do nieistniejącego pliku testy przeglądarki kończą się czytelnym błędem, a domyślnej ścieżki nie ma),
`NEXUS_E2E_LOOPBACK=1` (na danaco-nexus: przeglądarka łączy się z etapem przez 127.0.0.1, bez Basic Auth).
Testy API wymagają etapu, na którym konto testowe ma plan z asystentem i chmurą.

## Sprzątanie
Pliki testowe w chmurze konta usuwa sam test (kosz konta testowego czyści właściciel). Raporty Playwright trafiają do `$TMPDIR`.
