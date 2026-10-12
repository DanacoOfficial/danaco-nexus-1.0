# przegladarka/overrides — Nadpisania plików Chromium

## Cel
Pliki kopiowane na drzewo Chromium w tych samych ścieżkach, w których leżą tutaj: ikony i znak produktu, nazwa produktu (`BRANDING`), wersja (`VERSION`), ikony wektorowe i zasoby Androida. `scripts/apply-patches.sh`, `scripts/export-patches.sh`
i `scripts/update-chromium.py` pomijają pliki `README.md`, więc opisy katalogów nie trafiają do drzewa Chromium. Zasoby graficzne generuje `@nexus/brand` ([Marka](../../system-projektowy/docs/design-system/brand.md)).

## Kto korzysta
Skrypty nakładania i eksportu oraz autorzy wydań; generator marki zapisuje tu ikony (`pnpm -C system-projektowy/packages/brand build`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `chrome/` | nadpisania ścieżki `chrome/` Chromium: wersja produktu, motyw marki, zasoby Androida, strona domyślnej przeglądarki | człowiek i generator marki | tak |
| `components/` | nadpisania ścieżki `components/` Chromium: ikony wektorowe produktu | generator marki | tak |

## Sprzątanie
Pliki generowane odtwarza generator marki; ręcznie edytuje się tylko `chrome/VERSION` (przez `update-chromium.py bump` i numer wydania).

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

*Koniec dokumentu. przegladarka/overrides — Nadpisania plików Chromium

## Cel
Pliki kopiowane na drzewo Chromium w tych samych ścieżkach, w których leżą tutaj: ikony i znak produktu, nazwa produktu (`BRANDING`), wersja (`VERSION`), ikony wektorowe i zasoby Androida. `scripts/apply-patches.sh`, `scripts/export-patches.sh`
i `scripts/update-chromium.py` pomijają pliki `README.md`, więc opisy katalogów nie trafiają do drzewa Chromium. Zasoby graficzne generuje `@nexus/brand` ([Marka](../../system-projektowy/docs/design-system/brand.md)).

## Kto korzysta
Skrypty nakładania i eksportu oraz autorzy wydań; generator marki zapisuje tu ikony (`pnpm -C system-projektowy/packages/brand build`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `chrome/` | nadpisania ścieżki `chrome/` Chromium: wersja produktu, motyw marki, zasoby Androida, strona domyślnej przeglądarki | człowiek i generator marki | tak |
| `components/` | nadpisania ścieżki `components/` Chromium: ikony wektorowe produktu | generator marki | tak |

## Sprzątanie
Pliki generowane odtwarza generator marki; ręcznie edytuje się tylko `chrome/VERSION` (przez `update-chromium.py bump` i numer wydania). — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
