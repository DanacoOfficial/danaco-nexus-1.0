# przegladarka/webui/src/pages/assistant — Panel asystenta

|               |                                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Produkt**   | Nexus One                                                                                                                                                                                          |
| **Rodzaj**    | Przeglądarka internetowa z asystentem Nexus                                                                                                                                                        |
| **Opis**      | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o.                                                                                                                                                                    |
| **Twórca**    | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz)                                                                                                                                              |
| **Wersja**    | 1.0                                                                                                                                                                                                |
| **Status**    | Deweloperski                                                                                                                                                                                       |
| **Data**      | 2026-10-12                                                                                                                                                                                         |

## Cel

Panel boczny z rozmową z asystentem Nexusa: odpowiedzi w kartach, pytania w dymkach, pole „Napisz do Nexusa…” ([Asystent w przeglądarce: modele wybiera Nexus, dokumenty jako pliki, plan z uprawnień](../../../../../../docs/adr/nexus-one/0054-assistant-models-documents-plan.md)).

## Kto korzysta

Użytkownik przeglądarki; dewelopersi stron WebUI.

## Wykaz

| Plik/katalog                        | Rola                    | Kto tworzy | Trwały |
| ----------------------------------- | ----------------------- | ---------- | ------ |
| `README.md`                         | ten wykaz               | człowiek   | tak    |
| `index.html`, `main.ts`             | punkt wejścia panelu    | człowiek   | tak    |
| `assistant-app.ts`, `assistant.css` | komponent i styl panelu | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. przegladarka/webui/src/pages/assistant — Panel asystenta — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../../LICENSE). Kontakt: support@danaco-group.pl_
