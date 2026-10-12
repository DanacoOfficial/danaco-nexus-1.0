# przegladarka/browser/ui/color — Kolory ramy

## Cel
Mikser kolorów ramy z tokenów projektowych i preferencje motywu. Nagłówek `nexus_design_tokens.h` jest kopią wyniku budowy tokenów (`scripts/sync-design-tokens.sh`); źródłem prawdy jest `system-projektowy`
([Tokeny](../../../../system-projektowy/docs/design-system/tokens.md)).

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



---

*Koniec dokumentu. przegladarka/browser/ui/color — Kolory ramy

## Cel
Mikser kolorów ramy z tokenów projektowych i preferencje motywu. Nagłówek `nexus_design_tokens.h` jest kopią wyniku budowy tokenów (`scripts/sync-design-tokens.sh`); źródłem prawdy jest `system-projektowy`
([Tokeny](../../../../system-projektowy/docs/design-system/tokens.md)).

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
`nexus_design_tokens.h` odtwarza `scripts/sync-design-tokens.sh`; nie edytuje się go ręcznie. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
