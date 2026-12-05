<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/platform/0052-linux-package-repository-not-public.md -->
<!-- Responsibility:   Documents 0052-linux-package-repository-not-public.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0052: Repozytorium pakietów Linuksa Nexus One jest niepubliczne w bramie

- Status: przyjęta 12.10.2026 (decyzja Danaco Official: repozytorium apt i dnf niedostępne publicznie do wydania Linuksa); strona Nexus One tej samej decyzji: ADR-0078 Nexus One (`nexus-one/docs/adr/0078-package-repository-not-public.md`)
- Data: 2026-10-12 (przeniesienie z gałęzi `realizacja-caddy` i aktualizacja ścieżek: 2026-11-15)
- Dotyczy: `platforma/caddy/00-nexus-common.caddy` (fragment `danaco-nexus-one2`, dopasowanie `@repo_linux`), `testy-e2e/scenariusze_platformy.py` (wiersz tabeli domen)

## Kontekst

Serwer aktualizacji Nexus One (`nexus-one/infrastruktura/update-server`) wystawia pod `/repo/` katalog `releases/nexus-one/repo`:
repozytorium apt (`dists/`, `pool/`), repozytorium dnf (`rpm/`), archiwum Linuksa (`linux/`), klucz i plik repozytorium
(`nexus-one.asc`, `nexus-one.repo`) oraz instalatory Windows (`windows/`) i katalog wydań (`wydania.json`). Brama przekazywała cały
`/nexus-one2/update/*` do tego serwera, więc 12.10.2026 odpowiadały 200 między innymi `…/repo/dists/stable/Release` i `InRelease`.
Pierwsze wydanie to Windows x64 i Android; Linux dopiero później.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Brama odpowiada 404 na ścieżki Linuksa: `/nexus-one2/update/repo` (i `…/`), `…/dists`, `…/pool`, `…/rpm`, `…/linux` z poddrzewami oraz `…/nexus-one.asc` i `…/nexus-one.repo` | pakiety zostają na serwerze do wydania Linuksa |
| 2 | Zamknięcie jest w bramie, nie w serwerze aktualizacji | serwer aktualizacji i jego katalog `repo` są częścią wydania Nexus One; brama decyduje o tym, co jest publiczne, i obejmuje `api.` (produkcja) oraz `test.` (staging) jednym fragmentem |
| 3 | Zamknięte są wyłącznie ścieżki Linuksa; `…/repo/windows/…` i `…/repo/wydania.json` nie są objęte odmową | instalatory Windows i aktualizacje pierwszego wydania leżą pod tym samym przedrostkiem |
| 4 | Odmowa zapada przed zdjęciem przedrostka i przed proxy (blok `route`), dopasowaniem `path` | `path` Caddy normalizuje ścieżkę (wielkość liter, podwójne ukośniki, `.` i `..`, kodowanie procentowe), więc warianty zapisu nie omijają odmowy |
| 5 | Scenariusz `tabela-domen` testów end-to-end oczekuje 404 na `https://api.danaco-nexus.pl/nexus-one2/update/repo/dists/stable/InRelease` | zamknięcie jest wykrywalne po zmianie bramy (na gałęzi `realizacja-caddy` była to sonda, której `main` nie ma) |

## Konsekwencje

- Pliki repozytorium nadal powstają przez `publish-packages.sh` i leżą w `releases/nexus-one/repo`; nic nie jest kasowane ani kopiowane.
- Instrukcje instalacji Nexus One (`nexus-one/docs/instalacja-uzytkownik.md`, `nexus-one/docs/instalacja-wlasciciel.md`) opisują
  adres zamknięty do wydania Linuksa; zapis po stronie Nexus One prowadzi ADR-0078.
- Wydanie Linuksa wymaga osobnej decyzji: wtedy usuwa się dopasowanie `@repo_linux` i odmowę z fragmentu `danaco-nexus-one2`, a wiersz
  tabeli domen zmienia się na oczekiwanie 200.

## Kryteria odbioru

| Warunek | Sprawdzenie |
|---|---|
| Brama zamyka repozytorium Linuksa | `curl -s -o /dev/null -w '%{http_code}' https://api.danaco-nexus.pl/nexus-one2/update/repo/dists/stable/InRelease` → `404` |
| Dopasowanie jest w źródle bramy | `rg -n '@repo_linux' platforma/caddy/00-nexus-common.caddy` prowadzi do 2 trafienia |
| Wiersz tabeli domen istnieje | `rg -n 'update/repo/dists/stable/InRelease' testy-e2e/scenariusze_platformy.py` prowadzi do 1 trafienie |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
