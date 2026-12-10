<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/webui/src/pages/settings/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/webui/src/pages/settings — Ustawienia Nexus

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

Strona `chrome://nexus-settings` z sekcjami: konto i plan, synchronizacja, asystent, ochrona, układ, język, domyślna przeglądarka i wersja.

## Kto korzysta

Użytkownik przeglądarki; dewelopersi stron WebUI.

## Wykaz

| Plik/katalog                                                                                                                                                                          | Rola                                                                                                                   | Kto tworzy | Trwały |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------- | ------ |
| `README.md`                                                                                                                                                                           | ten wykaz                                                                                                              | człowiek   | tak    |
| `index.html`, `main.ts`                                                                                                                                                               | punkt wejścia strony                                                                                                   | człowiek   | tak    |
| `settings-app.ts`, `settings.css`                                                                                                                                                     | komponent główny i styl strony                                                                                         | człowiek   | tak    |
| `plan-section.ts`, `sync-section.ts`, `assistant-section.ts`, `protection-section.ts`, `layout-section.ts`, `language-section.ts`, `default-browser-section.ts`, `version-section.ts` | sekcje ustawień                                                                                                        | człowiek   | tak    |
| `backup-section.ts`, `backup-section.css`                                                                                                                                             | sekcja kopii zapasowej profilu: zapis pliku szyfrowanego hasłem i przywracanie z pliku; styl z przedrostkiem `backup-` | człowiek   | tak    |

## Sprzątanie

Katalog nie zawiera plików tymczasowych.

---

_Koniec dokumentu. apps/nexus-one-browser/webui/src/pages/settings — Ustawienia Nexus — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
