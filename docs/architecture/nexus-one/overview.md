<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/overview.md -->
<!-- Responsibility:   Documents overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Przegląd repozytorium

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
Nexus One to przeglądarka internetowa z asystentem Nexus, zbudowana jako nakładka na Chromium. Repozytorium zawiera nakładkę (łatki i własny kod), serwery konta i Sync, serwer aktualizacji, stos wdrożeniowy, system projektowy
oraz dokumentację: wymagania, architekturę, decyzje i stan weryfikacji. Konta, hasła i plany prowadzi Nexus Home; asystent, pliki i kalendarz to usługi Danaco Nexus ([Część pakietu połączonych aplikacji Nexus](../../adr/nexus-one/0043-connected-nexus-suite.md)).

## Kto korzysta
Właściciel produktu, dewelopersi przeglądarki i usług, administratorzy usług, autorzy wydań i projektanci. Początek lektury: [Dokumentacja Nexus One](README.md); zasady pracy w tym obszarze: Zasady obszaru roboczego.

## Wykaz

Składniki Nexus One w repozytorium (ścieżki od korzenia):

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `apps/nexus-one-browser/` | nakładka na Chromium: łatki, nadpisania, kod `//nexus`, strony WebUI, skrypty budowy i pakowania ([Przeglądarka Nexus One](../../../apps/nexus-one-browser/README.md)) | człowiek | tak |
| `services/nexus-one-sync/`, `packages/nexus-one-service-kit/` | fasada konta Chromium (Gaia) z wymianą tokenu Nexus Home i serwer Sync ([Konto i Sync Nexus One](sync-overview.md)) | człowiek | tak |
| `packages/nexus-one-design-system-*/`, `apps/nexus-one-design-system-storybook/` | tokeny, motywy, ruch, komponenty Lit i React, zasoby marki ([System projektowy Nexus One](design-system-overview.md)) | człowiek | tak |
| `services/nexus-one-update-server/` | serwer aktualizacji (Omaha) | człowiek | tak |
| `tools/nexus-one-stack/` | stos Compose etapu, skrypty publikacji wydań, monitoring ([Usługi i wydania Nexus One](../../../tools/nexus-one-stack/README.md)) | człowiek | tak |
| `tests/e2e/nexus-one/` | testy end-to-end usług i przeglądarki | człowiek | tak |
| `tools/nexus-one/` | narzędzia kontroli dokumentacji i środowisko deweloperskie ([Narzędzia repozytorium](../../../tools/nexus-one/README.md)) | człowiek | tak |
| `docs/architecture/nexus-one/`, `docs/runbooks/nexus-one/`, `docs/adr/nexus-one/` | wymagania, architektura, badania, bezpieczeństwo, wydania, projekt wizualny, procedury i [Rejestr decyzji](../../adr/nexus-one/decisions.md) | człowiek | tak |

## 1. Składniki i polecenia

Polecenia wydaje się w korzeniu repozytorium.

| Składnik | Budowa i testy |
|---|---|
| przeglądarka | `apps/nexus-one-browser/scripts/sync.sh`, `apply-patches.sh`, `build.sh`, `package.sh` (maszyna budująca Chromium); strony WebUI: `pnpm -C apps/nexus-one-browser/webui test` |
| system projektowy | `pnpm run lint:nexus-one-design-system`, `pnpm run test:nexus-one-design-system` |
| konto i Sync | `pnpm run lint:nexus-one-sync`, `pnpm run test:nexus-one-sync` |
| serwer aktualizacji | `pnpm -C services/nexus-one-update-server test` |
| stos etapu | `tools/nexus-one-stack/stack.sh` |
| całość | `bash tools/run-tests.sh one` |

Wydania usług (element `one`: obrazy `nexus-account-api` i `nexus-update-server` ze stosem Compose) prowadzi
`danaco-release` według `deploy/release.conf` (skrypt `deploy/steps/build-one`), bez GitHub Actions
([Wydania przez lokalną kontrolę skryptów wydań, bez GitHub Actions](../../adr/nexus-one/0074-releases-through-the-local-gate.md)).

## Sprzątanie
Wyniki budowy i pakowania (`chromium/`, `dist/`, `out/`, `node_modules/`, `logs/`) są poza repozytorium (`.gitignore`) i usuwa się je przez kosz. Dokumenty nieaktualne usuwa się razem z odsyłaczami do nich.

---

*Koniec dokumentu. Nexus One — Przegląd repozytorium — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
