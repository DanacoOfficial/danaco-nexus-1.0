# przegladarka/browser/ui/webui — Strony WebUI i most przeglądarki

## Cel
Obsługa stron WebUI Nexus po stronie przeglądarki: most `NexusBridgeHandler` (konfiguracja usług, tokeny, treść karty, logowanie, kolekcje, historia), interfejs panelu i teksty ([Panel boczny](../../../docs/sidebar.md)).

## Kto korzysta
Strony WebUI (`webui/`) i panele boczne.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus_bridge_handler.cc`, `nexus_bridge_handler.h`, `nexus_bridge_handler_unittest.cc` | most przeglądarki: wiadomości od stron i testy | człowiek | tak |
| `chrome_nexus_bridge_delegate.cc`, `chrome_nexus_bridge_delegate.h` | delegat mostu w warstwie Chrome | człowiek | tak |
| `nexus_panel_ui.cc`, `nexus_panel_ui.h` | kontroler stron paneli | człowiek | tak |
| `nexus_webui_strings.h` | teksty stron WebUI wygenerowane z `strings.json` | `generate-strings.py` | tak |

## Sprzątanie
`nexus_webui_strings.h` powstaje tylko z `scripts/generate-strings.py`; nie formatuje się go ani nie przywraca poleceniem `git checkout`.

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

*Koniec dokumentu. przegladarka/browser/ui/webui — Strony WebUI i most przeglądarki

## Cel
Obsługa stron WebUI Nexus po stronie przeglądarki: most `NexusBridgeHandler` (konfiguracja usług, tokeny, treść karty, logowanie, kolekcje, historia), interfejs panelu i teksty ([Panel boczny](../../../docs/sidebar.md)).

## Kto korzysta
Strony WebUI (`webui/`) i panele boczne.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `nexus_bridge_handler.cc`, `nexus_bridge_handler.h`, `nexus_bridge_handler_unittest.cc` | most przeglądarki: wiadomości od stron i testy | człowiek | tak |
| `chrome_nexus_bridge_delegate.cc`, `chrome_nexus_bridge_delegate.h` | delegat mostu w warstwie Chrome | człowiek | tak |
| `nexus_panel_ui.cc`, `nexus_panel_ui.h` | kontroler stron paneli | człowiek | tak |
| `nexus_webui_strings.h` | teksty stron WebUI wygenerowane z `strings.json` | `generate-strings.py` | tak |

## Sprzątanie
`nexus_webui_strings.h` powstaje tylko z `scripts/generate-strings.py`; nie formatuje się go ani nie przywraca poleceniem `git checkout`. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
