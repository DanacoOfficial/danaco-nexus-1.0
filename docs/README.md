<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Dokumentacja Danaco Nexus 1.0

## Układ
| Katalog | Zawartość |
|---|---|
| `architecture/platform/` | opis platformy: aplikacje, adresy, konta, układ repozytorium, wydania (`overview.md`) |
| `architecture/nexus/` | Nexus: moduły, integracje, płatności, poczta, zgodność, lejek sprzedaży (`overview.md`) |
| `architecture/nexus-home/` | Nexus Home: konta, sesje, OIDC, płatności, poczta systemowa, rodziny i firmy (`overview.md`) |
| `architecture/nexus-mail/` | Nexus Mail: klient, administracja, asystent, serwer poczty, wdrożenie, bezpieczeństwo, badania |
| `architecture/nexus-one/` | Nexus One: przeglądarka, Sync, serwer aktualizacji, integracja, instalacja, bezpieczeństwo, badania, walidacja |
| `adr/<produkt>/` | decyzje architektoniczne (ADR) i rejestr decyzji produktu |
| `runbooks/` | procedury operacyjne: cofnięcie po migracji, incydenty i izolacja narzędzi Nexusa (`nexus/`), wydania i aktualizacje Chromium Nexus One (`nexus-one/`) |

Historia zmian składników jest w `CHANGELOG.md` w korzeniu repozytorium (sekcje „Składnik”). Treści czytane przez usługę Nexus (nowości dla klientów, materiały portalu) leżą w `services/nexus-api/content/`.

## Zasady
- Dokument opisuje stan działający; ograniczenia i brakujące elementy są w jego osobnej sekcji.
- Dokumenty leżą obok kodu i są wersjonowane razem z nim; nie ma kopii dokumentów poza repozytorium.
- Odwołania między dokumentami są względne. Zasoby hosta wskazują zmienne środowiska z `.env.example` w korzeniu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
