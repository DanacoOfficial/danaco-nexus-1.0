<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-one-service-kit/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/packages/nexus-one-service-kit — Wspólne elementy usług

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

Biblioteka wspólna usług: walidowana konfiguracja, błędy RFC 9457 (`application/problem+json`), logi pino, OpenTelemetry, weryfikacja JWT, ograniczanie żądań, kontrole zdrowia, szyfrowanie kopertowe kolumn wrażliwych
i opis planów Nexus Home ([Wspólny zestaw usług](../../docs/adr/nexus-one/0022-shared-service-kit.md)).

## Kto korzysta

Aplikacja `services/nexus-one-sync` i dewelopersi usług.

## Wykaz

| Plik/katalog                                           | Rola                             | Kto tworzy | Trwały |
| ------------------------------------------------------ | -------------------------------- | ---------- | ------ |
| `README.md`                                            | ten wykaz                        | człowiek   | tak    |
| `src/`                                                 | kod biblioteki                   | człowiek   | tak    |
| `test/`                                                | testy biblioteki                 | człowiek   | tak    |
| `package.json`, `tsconfig.json`, `tsconfig.build.json` | pakiet i konfiguracja TypeScript | człowiek   | tak    |

## Sprzątanie

`dist/` jest poza repozytorium.

---

_Koniec dokumentu. sync/packages/nexus-one-service-kit — Wspólne elementy usług — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
