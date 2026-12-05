<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/home — Integracja z Nexus Home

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

Odwzorowanie kont Nexus Home na lokalne konta Nexus One: odczyt dostępu i planu z Home, powiązanie `sub` Home z kontem lokalnym oraz obsługa wylogowania kanałem zwrotnym
([Konta wyłącznie w Nexus Home](../../../../docs/adr/nexus-one/0051-accounts-only-in-nexus-home.md), [Odbiornik wylogowania kanałem zwrotnym w Sync](../../../../docs/adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)).

## Kto korzysta

Moduły `oauth` i `sync`; dewelopersi usług konta.

## Wykaz

| Plik/katalog               | Rola                                                                     | Kto tworzy | Trwały |
| -------------------------- | ------------------------------------------------------------------------ | ---------- | ------ |
| `README.md`                | ten wykaz                                                                | człowiek   | tak    |
| `home.client.ts`           | klient interfejsu Home (`/api/access/*`): dostęp i plan                  | człowiek   | tak    |
| `home-identity.service.ts` | odwzorowanie konta Home na lokalne konto właściciela danych przeglądarki | człowiek   | tak    |
| `home-links.ts`            | powiązania `external_identities` z dostawcą Home                         | człowiek   | tak    |
| `home-logout.ts`           | zapisy w Valkey dla wylogowania kanałem zwrotnym (`sid`, `sub`)          | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/home — Integracja z Nexus Home — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
