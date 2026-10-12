# przegladarka/browser/protection — Ochrona przed zagrożeniami

## Cel
Lista zagrożeń pobierana z serwera aktualizacji raz na dobę oraz preferencje ochrony ([Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](../../../docs/adr/0044-protection-open-threat-lists.md)).

## Kto korzysta
Warstwa interfejsu ochrony (`browser/ui/protection`) i strona ostrzeżenia.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `threat_list.cc`, `threat_list.h`, `threat_list_unittest.cc` | pobieranie i dopasowanie listy zagrożeń oraz testy | człowiek | tak |
| `protection_prefs.cc`, `protection_prefs.h` | preferencje ochrony (w tym przełącznik Google Safe Browsing) | człowiek | tak |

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

*Koniec dokumentu. przegladarka/browser/protection — Ochrona przed zagrożeniami

## Cel
Lista zagrożeń pobierana z serwera aktualizacji raz na dobę oraz preferencje ochrony ([Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](../../../docs/adr/0044-protection-open-threat-lists.md)).

## Kto korzysta
Warstwa interfejsu ochrony (`browser/ui/protection`) i strona ostrzeżenia.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `threat_list.cc`, `threat_list.h`, `threat_list_unittest.cc` | pobieranie i dopasowanie listy zagrożeń oraz testy | człowiek | tak |
| `protection_prefs.cc`, `protection_prefs.h` | preferencje ochrony (w tym przełącznik Google Safe Browsing) | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
