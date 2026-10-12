# przegladarka/build/args — Argumenty GN wariantów

## Cel
Argumenty GN każdego wariantu budowy. Wspólne wartości (brak kluczy Google API i funkcji z marką Google, [Brak kluczy Google API i usług Google](../../../docs/adr/0010-no-google-services.md)) leżą w `common.gni`, konfiguracja
wydaniowa w `release.gni`.

## Kto korzysta
`scripts/build.sh` (`gn gen` wariantu).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `common.gni` | argumenty wspólne dla wszystkich wariantów | człowiek | tak |
| `release.gni` | konfiguracja wydaniowa (`is_official_build=true`) | człowiek | tak |
| `testing.gni` | konfiguracja szybkich prób (budowa komponentowa, `DCHECK`) | człowiek | tak |
| `staging.gni` | adresy przedsionka Danaco Nexus dla budów testowych | człowiek | tak |
| `linux-x64.gn`, `linux-x64-testing.gn`, `linux-arm64.gn` | warianty Linux | człowiek | tak |
| `win-x64.gn`, `win-arm64.gn` | warianty Windows (budowa krzyżowa) | człowiek | tak |
| `mac.gni`, `mac-x64.gn`, `mac-arm64.gn` | warianty macOS | człowiek | tak |
| `android.gni`, `android-arm64.gn`, `android-x64.gn` | warianty Android | człowiek | tak |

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

*Koniec dokumentu. przegladarka/build/args — Argumenty GN wariantów

## Cel
Argumenty GN każdego wariantu budowy. Wspólne wartości (brak kluczy Google API i funkcji z marką Google, [Brak kluczy Google API i usług Google](../../../docs/adr/0010-no-google-services.md)) leżą w `common.gni`, konfiguracja
wydaniowa w `release.gni`.

## Kto korzysta
`scripts/build.sh` (`gn gen` wariantu).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `common.gni` | argumenty wspólne dla wszystkich wariantów | człowiek | tak |
| `release.gni` | konfiguracja wydaniowa (`is_official_build=true`) | człowiek | tak |
| `testing.gni` | konfiguracja szybkich prób (budowa komponentowa, `DCHECK`) | człowiek | tak |
| `staging.gni` | adresy przedsionka Danaco Nexus dla budów testowych | człowiek | tak |
| `linux-x64.gn`, `linux-x64-testing.gn`, `linux-arm64.gn` | warianty Linux | człowiek | tak |
| `win-x64.gn`, `win-arm64.gn` | warianty Windows (budowa krzyżowa) | człowiek | tak |
| `mac.gni`, `mac-x64.gn`, `mac-arm64.gn` | warianty macOS | człowiek | tak |
| `android.gni`, `android-arm64.gn`, `android-x64.gn` | warianty Android | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
