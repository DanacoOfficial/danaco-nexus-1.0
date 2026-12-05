<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-one-sync/src/keys/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# sync/services/nexus-one-sync/src/keys — Klucze podpisu tokenów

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

Klucze Ed25519 podpisujące tokeny fasady, z zaplanowaną rotacją (klucz podpisuje 30 dni, następca jest publikowany dzień wcześniej, wycofane klucze zostają w JWKS do wygaśnięcia ich tokenów), i punkt JWKS
([Tokeny uwierzytelniające](../../../../docs/adr/nexus-one/0015-auth-tokens.md)).

## Kto korzysta

Moduł `tokens` i weryfikatory tokenów.

## Wykaz

| Plik/katalog              | Rola                                                              | Kto tworzy | Trwały |
| ------------------------- | ----------------------------------------------------------------- | ---------- | ------ |
| `README.md`               | ten wykaz                                                         | człowiek   | tak    |
| `signing-keys.service.ts` | generowanie, szyfrowanie i rotacja kluczy (tabela `signing_keys`) | człowiek   | tak    |
| `jwks.controller.ts`      | `GET /.well-known/jwks.json`                                      | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. sync/services/nexus-one-sync/src/keys — Klucze podpisu tokenów — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
