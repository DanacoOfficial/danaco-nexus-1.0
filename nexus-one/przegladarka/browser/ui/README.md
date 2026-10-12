# przegladarka/browser/ui — Interfejs przeglądarki Nexus

## Cel
Elementy interfejsu ramy przeglądarki: kolory z tokenów, układ, szyna modułów, panel boczny, strony WebUI z mostem, logowanie, ochrona i okno blokady dostępu ([Interfejs przeglądarki: rama w Views, strony w WebUI](../../../docs/adr/0002-browser-ui-views-and-webui-lit.md)).

## Kto korzysta
Dewelopersi przeglądarki. Testy przeglądarkowe: `nexus_browsertest.cc`, `nexus_interactive_uitest.cc`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `sources.gni`, `tests.gni` | listy źródeł i testów | człowiek | tak |
| `nexus_browsertest.cc` | testy przeglądarkowe (`browser_tests`) | człowiek | tak |
| `nexus_interactive_uitest.cc` | testy interaktywne (skróty klawiszowe) | człowiek | tak |
| `access/` | okno blokady dostępu poza godzinami | człowiek | tak |
| `account/` | usługa konta w interfejsie, nawigacja logowania | człowiek | tak |
| `color/` | mikser kolorów ramy, tokeny i motyw | człowiek | tak |
| `layout/` | preferencje układu okna | człowiek | tak |
| `protection/` | akcja i strona ostrzeżenia ochrony | człowiek | tak |
| `side_panel/` | rejestracja paneli bocznych | człowiek | tak |
| `signin/` | przebieg logowania | człowiek | tak |
| `views/` | szyna modułów | człowiek | tak |
| `webui/` | strony WebUI Nexus i most przeglądarki | człowiek | tak |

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

*Koniec dokumentu. przegladarka/browser/ui — Interfejs przeglądarki Nexus

## Cel
Elementy interfejsu ramy przeglądarki: kolory z tokenów, układ, szyna modułów, panel boczny, strony WebUI z mostem, logowanie, ochrona i okno blokady dostępu ([Interfejs przeglądarki: rama w Views, strony w WebUI](../../../docs/adr/0002-browser-ui-views-and-webui-lit.md)).

## Kto korzysta
Dewelopersi przeglądarki. Testy przeglądarkowe: `nexus_browsertest.cc`, `nexus_interactive_uitest.cc`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `sources.gni`, `tests.gni` | listy źródeł i testów | człowiek | tak |
| `nexus_browsertest.cc` | testy przeglądarkowe (`browser_tests`) | człowiek | tak |
| `nexus_interactive_uitest.cc` | testy interaktywne (skróty klawiszowe) | człowiek | tak |
| `access/` | okno blokady dostępu poza godzinami | człowiek | tak |
| `account/` | usługa konta w interfejsie, nawigacja logowania | człowiek | tak |
| `color/` | mikser kolorów ramy, tokeny i motyw | człowiek | tak |
| `layout/` | preferencje układu okna | człowiek | tak |
| `protection/` | akcja i strona ostrzeżenia ochrony | człowiek | tak |
| `side_panel/` | rejestracja paneli bocznych | człowiek | tak |
| `signin/` | przebieg logowania | człowiek | tak |
| `views/` | szyna modułów | człowiek | tak |
| `webui/` | strony WebUI Nexus i most przeglądarki | człowiek | tak |

## Sprzątanie
Katalog nie zawiera plików tymczasowych. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
