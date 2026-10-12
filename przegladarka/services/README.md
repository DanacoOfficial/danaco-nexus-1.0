# przegladarka/services — Wbudowana konfiguracja usług

## Cel
Wbudowana konfiguracja usług Nexus: adresy Gaia (Nexus Account) i Sync oraz przełączniki adresów w czasie uruchomienia ([Przełączniki adresów usług Nexus w czasie uruchomienia](../../docs/adr/0034-service-endpoint-switches.md),
[Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../../docs/adr/0019-browser-authentication.md)).

## Kto korzysta
Kod przeglądarki (`//nexus/services`) i łatka `030-services.patch`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BUILD.gn` | cele biblioteki i testów | człowiek | tak |
| `nexus_services_export.h` | makro eksportu biblioteki | człowiek | tak |
| `gaia_config.cc`, `gaia_config.h` | konfiguracja adresów Gaia i testy `gaia_config_unittest.cc` | człowiek | tak |
| `service_endpoints.cc`, `service_endpoints.h` | adresy usług i przełączniki wiersza poleceń, testy `service_endpoints_unittest.cc` | człowiek | tak |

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

*Koniec dokumentu. przegladarka/services — Wbudowana konfiguracja usług

## Cel
Wbudowana konfiguracja usług Nexus: adresy Gaia (Nexus Account) i Sync oraz przełączniki adresów w czasie uruchomienia ([Przełączniki adresów usług Nexus w czasie uruchomienia](../../docs/adr/0034-service-endpoint-switches.md),
[Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../../docs/adr/0019-browser-authentication.md)).

## Kto korzysta
Kod przeglądarki (`//nexus/services`) i łatka `030-services.patch`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `BUILD.gn` | cele biblioteki i testów | człowiek | tak |
| `nexus_services_export.h` | makro eksportu biblioteki | człowiek | tak |
| `gaia_config.cc`, `gaia_config.h` | konfiguracja adresów Gaia i testy `gaia_config_unittest.cc` | człowiek | tak |
| `service_endpoints.cc`, `service_endpoints.h` | adresy usług i przełączniki wiersza poleceń, testy `service_endpoints_unittest.cc` | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
