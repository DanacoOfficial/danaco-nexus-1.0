<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Dokumentacja monorepo klientów

## Cel

Odsyłacze do dokumentacji aplikacji klienckich. Treść decyzji, interfejsu i testów leży w repozytorium koordynacji (`dokumentacja/`), a w tym katalogu jest tylko ten spis.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten spis | zespół (git) | tak |

## Spis tematów

| Temat | Miejsce |
|---|---|
| Architektura klientów, BFF, uwierzytelnianie | ADR-0007, ADR-0021; `dokumentacja/architektura/README.md` w repozytorium koordynacji |
| Rejestracja konta z aplikacji i brak zakładania skrzynki | ADR-0108; [ux.md](../../dokumentacja/ux.md) |
| Poczta bez limitów w klientach | ADR-0109 |
| Design system (cztery motywy, tokeny, komponenty) | ADR-0009, `packages/design-system` |
| Marka i generowanie zasobów | ADR-0089 (znak „Wysyłka”, paleta „Głębia”), `packages/brand` (`scripts/build-logos.py`, `build-assets.py`) |
| Renderowanie HTML wiadomości i proxy obrazów | ADR-0020, `apps/web/src/server/image-proxy.ts` |
| Desktop (Tauri 2) | ADR-0005, `apps/desktop` |
| Mobile (Expo) | ADR-0006, `apps/mobile` (scenariusze Maestro: `.maestro/`) |
| Testy E2E | [testy-e2e.md](../../dokumentacja/testy-e2e.md), `tests/e2e` |
| Dostępność (axe-core, WCAG 2.2 AA) | [ux.md](../../dokumentacja/ux.md) rozdz. 7; `tests/setup/accessibility.ts` (`accessibilityViolations`), testy „axe” w `pnpm test`: webmail (drzewo folderów, motyw, czytnik, reguły), Account Center (skrzynka), panel administratora (wszystkie sekcje), desktop (okno wydarzenia); kontrast sprawdzają testy tokenów `packages/design-system` |

Polecenia: [README.md](../README.md) tego repozytorium.

## Sprzątanie

Odsyłacz usuwa się razem z dokumentem, do którego prowadzi. Treści decyzji i opisów nie powiela się w tym katalogu.
