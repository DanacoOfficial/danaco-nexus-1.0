<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/webui/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/webui/src — Kod stron WebUI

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

Wspólne moduły stron (most przeglądarki, usługi Nexus, rozmowy SSE, markdown, motyw, teksty) oraz strony w `pages/`.

## Kto korzysta

Strony WebUI i testy.

## Wykaz

| Plik/katalog                                                                               | Rola                                                                                           | Kto tworzy                       | Trwały |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | -------------------------------- | ------ |
| `README.md`                                                                                | ten wykaz                                                                                      | człowiek                         | tak    |
| `pages/`                                                                                   | strony: nowa karta, ustawienia, powitanie, panele boczne, ostrzeżenie ochrony, blokada dostępu | człowiek                         | tak    |
| `ui/`                                                                                      | wspólne części interfejsu stron                                                                | człowiek                         | tak    |
| `assets/`                                                                                  | zasoby statyczne                                                                               | człowiek                         | tak    |
| `browser-bridge.ts`                                                                        | most do przeglądarki (`chrome.send`)                                                           | człowiek                         | tak    |
| `services.ts`                                                                              | adresy i klient usług Nexus                                                                    | człowiek                         | tak    |
| `profile-backup.ts`                                                                        | szyfrowanie i odczyt kopii profilu (PBKDF2 i AES-GCM), zbieranie i przywracanie danych profilu | człowiek                         | tak    |
| `nexus-chat.ts`, `sse.ts`, `assistant-errors.ts`, `document-attachments.ts`, `markdown.ts` | rozmowy z asystentem: strumień zdarzeń, błędy, załączniki, treść                               | człowiek                         | tak    |
| `nexus-cloud.ts`, `nexus-calendar.ts`, `nexus-links.ts`, `entitlements.ts`                 | pliki, kalendarz, odnośniki i uprawnienia z planu                                              | człowiek                         | tak    |
| `theme.ts`, `brand-mark.ts`, `brand.css`, `page.css`, `page.ts`                            | motyw, znak i styl wspólny stron                                                               | człowiek                         | tak    |
| `i18n.ts`, `strings.generated.ts`                                                          | teksty (`strings.generated.ts` wygenerowany z `app/strings.json`)                              | człowiek i `generate-strings.py` | tak    |

## Sprzątanie

`strings.generated.ts` powstaje tylko z `scripts/generate-strings.py`; nie formatuje się go ani nie przywraca poleceniem `git checkout`.

---

_Koniec dokumentu. apps/nexus-one-browser/webui/src — Kod stron WebUI — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
