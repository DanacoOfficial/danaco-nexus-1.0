<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/webui/test/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/webui/test — Testy stron WebUI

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

Testy Vitest w Chromium (z kontrolą axe) stron i modułów WebUI; próg pokrycia 95%.

## Kto korzysta

Dewelopersi stron WebUI i kontrola wydań (`pnpm -C webui test`).

## Wykaz

| Plik/katalog                                                                                                                                                                | Rola                                                              | Kto tworzy | Trwały |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------- | ------ |
| `README.md`                                                                                                                                                                 | ten wykaz                                                         | człowiek   | tak    |
| `support.ts`                                                                                                                                                                | wspólne wsparcie testów (most zastępczy, montaż stron)            | człowiek   | tak    |
| `access-blocked.test.ts`, `assistant.test.ts`, `cloud.test.ts`, `collections.test.ts`, `history.test.ts`, `newtab.test.ts`, `protection-warning.test.ts`, `welcome.test.ts` | testy poszczególnych stron                                        | człowiek   | tak    |
| `settings.test.ts`, `settings-sections.test.ts`, `backup-section.test.ts`                                                                                                   | testy strony ustawień i jej sekcji, w tym kopii zapasowej profilu | człowiek   | tak    |
| `profile-backup.test.ts`                                                                                                                                                    | testy szyfrowania, odczytu i przywracania kopii profilu           | człowiek   | tak    |
| `appearance.test.ts`, `workspaces.test.ts`, `layout.test.ts`, `theme.test.ts`                                                                                               | testy wyglądu, przestrzeni roboczych, układu i motywu             | człowiek   | tak    |
| `document-attachments.test.ts`, `entitlements.test.ts`, `nexus-links.test.ts`, `units.test.ts`                                                                              | testy modułów wspólnych                                           | człowiek   | tak    |

## Sprzątanie

Testy nie zostawiają plików.

---

_Koniec dokumentu. apps/nexus-one-browser/webui/test — Testy stron WebUI — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
