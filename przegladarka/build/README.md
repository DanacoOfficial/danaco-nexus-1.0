# przegladarka/build — Konfiguracja budowy i pakietów

## Cel
Argumenty GN wariantów budowy, adresy usług wkompilowane w przeglądarkę, pliki pakietów Linux i wysyłka do Google Play.

## Kto korzysta
`scripts/build.sh`, `scripts/package.sh` i autorzy wydań ([Pakowanie przeglądarki](../docs/packaging.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `args/` | argumenty GN wariantów: Linux x64/arm64, Windows x64/arm64, macOS x64/arm64, Android arm64/x64 | człowiek | tak |
| `config/` | argumenty GN usług Nexus (adresy) | człowiek | tak |
| `linux/` | pliki pakietów `.deb`, `.rpm` i wpis `.desktop` | człowiek | tak |
| `android/` | konfiguracja wysyłki do Google Play | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych.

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

*Koniec dokumentu. przegladarka/build — Konfiguracja budowy i pakietów

## Cel
Argumenty GN wariantów budowy, adresy usług wkompilowane w przeglądarkę, pliki pakietów Linux i wysyłka do Google Play.

## Kto korzysta
`scripts/build.sh`, `scripts/package.sh` i autorzy wydań ([Pakowanie przeglądarki](../docs/packaging.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `args/` | argumenty GN wariantów: Linux x64/arm64, Windows x64/arm64, macOS x64/arm64, Android arm64/x64 | człowiek | tak |
| `config/` | argumenty GN usług Nexus (adresy) | człowiek | tak |
| `linux/` | pliki pakietów `.deb`, `.rpm` i wpis `.desktop` | człowiek | tak |
| `android/` | konfiguracja wysyłki do Google Play | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
