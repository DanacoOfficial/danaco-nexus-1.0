<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/browser/ui/color/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/browser/ui/color — Kolory ramy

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
Mikser kolorów ramy z tokenów projektowych i preferencje motywu. Nagłówek `nexus_design_tokens.h` jest kopią wyniku budowy tokenów (`scripts/sync-design-tokens.sh`); źródłem prawdy jest `system-projektowy`
([Tokeny](../../../../../design/brand/nexus-one/design-system/tokens.md)).

## Kto korzysta
Rama okna przeglądarki (łatka `050-color-mixers.patch`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus_color_mixer.cc`, `nexus_color_mixer.h`, `nexus_color_mixer_unittest.cc` | mikser kolorów i jego testy | człowiek | tak |
| `nexus_design_tokens.h` | kolory i wymiary dla czterech motywów | `sync-design-tokens.sh` | tak |
| `nexus_theme_prefs.cc`, `nexus_theme_prefs.h`, `nexus_theme_prefs_unittest.cc` | preferencje motywu i testy | człowiek | tak |

## Sprzątanie
`nexus_design_tokens.h` odtwarza `scripts/sync-design-tokens.sh`; nie edytuje się go ręcznie.

---

*Koniec dokumentu. apps/nexus-one-browser/browser/ui/color — Kolory ramy — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
