<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/overrides/chrome/app/theme/chromium/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/overrides/chrome/app/theme/chromium — Znak i nazwa produktu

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
Nazwa produktu „Nexus One” (`BRANDING`), znak produktu w SVG i PNG oraz ikony systemowe (Linux, macOS, Windows). Pliki generuje `@nexus/brand` ([Marka](../../../../../../../design/brand/nexus-one/design-system/brand.md)).

## Kto korzysta
Budowa przeglądarki i pakowanie.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BRANDING` | nazwa produktu, firma i prawa autorskie | człowiek | tak |
| `product_logo.svg`, `product_logo_animation.svg` | znak produktu i jego animacja | generator marki | tak |
| `product_logo_16.png`, `product_logo_22_mono.png`, `product_logo_24.png`, `product_logo_48.png`, `product_logo_64.png`, `product_logo_128.png`, `product_logo_256.png` | znak produktu w rozmiarach | generator marki | tak |
| `linux/` | ikony Linux | generator marki | tak |
| `mac/` | ikony macOS | generator marki | tak |
| `win/` | ikony Windows | generator marki | tak |

## Sprzątanie
Pliki odtwarza `pnpm -C system-projektowy/packages/brand build`; nie edytuje się ich ręcznie (poza `BRANDING`).

---

*Koniec dokumentu. apps/nexus-one-browser/overrides/chrome/app/theme/chromium — Znak i nazwa produktu — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
