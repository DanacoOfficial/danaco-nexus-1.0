# przegladarka/app — Zasoby tekstowe i ikony wektorowe

## Cel
Teksty interfejsu Nexus One w formacie GRIT (`strings.json` jest źródłem dla `nexus_strings.grd` i tłumaczeń `.xtb`) oraz ikony wektorowe modułów.

## Kto korzysta
Budowa przeglądarki i strony WebUI (teksty generowane do `strings.generated.ts`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `strings.json` | źródło tekstów interfejsu | człowiek | tak |
| `nexus_strings.grd` | zasoby GRIT wygenerowane z `strings.json` | `generate-strings.py` | tak |
| `BUILD.gn` | cel zasobów | człowiek | tak |
| `resources/` | tłumaczenia `.xtb` | `generate-strings.py` | tak |
| `vector_icons/` | ikony wektorowe modułów Nexus | człowiek | tak |

## Sprzątanie
Pliki generowane powstają tylko z `scripts/generate-strings.py`; nie formatuje się ich ani nie przywraca poleceniem `git checkout`.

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

*Koniec dokumentu. przegladarka/app — Zasoby tekstowe i ikony wektorowe

## Cel
Teksty interfejsu Nexus One w formacie GRIT (`strings.json` jest źródłem dla `nexus_strings.grd` i tłumaczeń `.xtb`) oraz ikony wektorowe modułów.

## Kto korzysta
Budowa przeglądarki i strony WebUI (teksty generowane do `strings.generated.ts`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `strings.json` | źródło tekstów interfejsu | człowiek | tak |
| `nexus_strings.grd` | zasoby GRIT wygenerowane z `strings.json` | `generate-strings.py` | tak |
| `BUILD.gn` | cel zasobów | człowiek | tak |
| `resources/` | tłumaczenia `.xtb` | `generate-strings.py` | tak |
| `vector_icons/` | ikony wektorowe modułów Nexus | człowiek | tak |

## Sprzątanie
Pliki generowane powstają tylko z `scripts/generate-strings.py`; nie formatuje się ich ani nie przywraca poleceniem `git checkout`. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
