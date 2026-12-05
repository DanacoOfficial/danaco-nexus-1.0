<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/oauth/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/oauth — OAuth fasady Gaia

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

Punkty końcowe, których oczekuje Chromium od Gaia. Token endpoint przyjmuje wyłącznie wymianę tokenu (`token-exchange`, RFC 8693) i odnowienie (`refresh_token`); przeglądarka wymienia token Nexus Home na sesję Sync
([Konta wyłącznie w Nexus Home](../../../../docs/adr/nexus-one/0051-accounts-only-in-nexus-home.md), [Logowanie OIDC Nexus w przeglądarce](../../../../docs/adr/nexus-one/0045-nexus-oidc-in-the-browser.md)).

## Kto korzysta

Przeglądarka Nexus One (przez serwer Caddy) i dewelopersi usług konta.

## Wykaz

| Plik/katalog                    | Rola                                                  | Kto tworzy | Trwały |
| ------------------------------- | ----------------------------------------------------- | ---------- | ------ |
| `README.md`                     | ten wykaz                                             | człowiek   | tak    |
| `oauth.controller.ts`           | trasy OAuth i Gaia                                    | człowiek   | tak    |
| `oauth.service.ts`              | wymiana tokenu, zakresy sesji i możliwości konta Gaia | człowiek   | tak    |
| `backchannel-logout.service.ts` | przyjęcie wylogowania zgłoszonego przez Home          | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/oauth — OAuth fasady Gaia — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
