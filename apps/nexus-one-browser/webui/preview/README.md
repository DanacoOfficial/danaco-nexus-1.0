<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/webui/preview/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/nexus-one-browser/webui/preview — Podgląd stron WebUI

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

Oglądanie stron Nexus One w zwykłej przeglądarce, bez budowy Chromium: strony działają na zastępczym moście z danymi pokazowymi i na odpowiedziach usług podstawionych w `window.fetch`. Służy do przeglądu wyglądu
i do zrzutów w [Zrzuty stron WebUI z października 2026](../../../../design/mockups/nexus-one-screens/README.md); nie jest testem ani częścią wydania.

## Kto korzysta

Projektant i wykonawca stron WebUI.

## Wykaz

| Plik/katalog         | Rola                                                  | Kto tworzy | Trwały |
| -------------------- | ----------------------------------------------------- | ---------- | ------ |
| `README.md`          | ten wykaz i sposób użycia                             | człowiek   | tak    |
| `vite.config.ts`     | serwer deweloperski Vite na porcie 5199               | człowiek   | tak    |
| `index.html`         | punkt montowania podglądu                             | człowiek   | tak    |
| `page.ts`          | wybór strony, języka i motywu z adresu, montaż strony | człowiek   | tak    |
| `most-demo.ts`   | most przeglądarki z danymi pokazowymi                 | człowiek   | tak    |
| `data-demo.ts`   | dane pokazowe w polskim i angielskim                  | człowiek   | tak    |
| `service-demo.ts` | odpowiedzi usług Nexus podstawione w `fetch`          | człowiek   | tak    |

## 1. Użycie

`pnpm exec vite --config preview/vite.config.ts`, potem `http://localhost:5199/?page=settings&lang=pl&theme=amoled`.

Parametry: `page` (`settings`, `welcome`, `history`, `notes`, `collections`, `assistant`, `cloud`, `newtab`, `protection-warning`), `lang` (`pl`, `en`), `theme` (`light`, `dark`, `amoled`, `midnight`),
`plan` (`pro`, `none`, `down`), `signed` (`1`, `0`), `sync` (`active`, `off`, `paused`, `error`), `data` (`full`, `empty`). Motyw jasny wymaga jasnego schematu przeglądarki, pozostałe ciemnego.

## Sprzątanie

Katalog zostaje w repozytorium; nic w nim nie jest generowane.

---

_Koniec dokumentu. apps/nexus-one-browser/webui/preview — Podgląd stron WebUI — Nawigacja, wersja 1.0, 2026-10-12._

---

_Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski_
_© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz._
_Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl_

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
