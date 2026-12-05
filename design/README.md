<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Warstwa projektowa Danaco Nexus 1.0

## Układ
| Katalog | Zawartość |
|---|---|
| `brand/nexus/` | znak, paleta, kroje, ruch i materiały strony Nexusa; źródła, z których budowany jest `apps/nexus-web` |
| `brand/nexus-mail/` | księga znaku i kierunki identyfikacji Nexus Mail (źródła w `packages/nexus-mail-brand`) |
| `mockups/` | makiety identyfikacji wizualnej: sceny Blendera (`packaging`, `stationery`, `merchandise`, `signage`), wspólna biblioteka `shared/` i podstrona produktu `danaco-group-nexus-subpage/` |

## Systemy projektowe
- Nexus: `brand/nexus/design-system`, tokeny w `packages/nexus-design-tokens`;
- Nexus One: `packages/nexus-one-design-system-*` (opis: `docs/architecture/nexus-one/design-system/`);
- Nexus Mail: `packages/nexus-mail-design-system` i `packages/nexus-mail-brand`;
- Nexus Home: własne style w `apps/nexus-home-web/css`, bez osobnego pakietu projektowego.

## Makiety
Podglądy wyrenderowanych scen nie są przechowywane w repozytorium (powstają ze skryptów `scena.py` poleceniem opisanym
w `mockups/shared/BRIEF.md`; render wymaga Blendera i zasobów wskazanych zmienną `DANACO_NEXUS_1_PROGRAMS_DIR`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
