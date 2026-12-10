<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/webui/src/pages/protection-warning/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/webui/src/pages/protection-warning — Ostrzeżenie o zagrożeniu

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

Strona ostrzeżenia przed niebezpieczną stroną z listy zagrożeń: wyjście, przejście mimo ostrzeżenia i zgłoszenie błędu. Strona ma okrojony most i `connect-src 'self'`
([Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](../../../../../../docs/adr/nexus-one/0044-protection-open-threat-lists.md)).

## Kto korzysta

Użytkownik przeglądarki; dewelopersi stron WebUI.

## Wykaz

| Plik/katalog                                          | Rola                    | Kto tworzy | Trwały |
| ----------------------------------------------------- | ----------------------- | ---------- | ------ |
| `README.md`                                           | ten wykaz               | człowiek   | tak    |
| `index.html`, `main.ts`                               | punkt wejścia strony    | człowiek   | tak    |
| `protection-warning-app.ts`, `protection-warning.css` | komponent i styl strony | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. apps/nexus-one-browser/webui/src/pages/protection-warning — Ostrzeżenie o zagrożeniu — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
