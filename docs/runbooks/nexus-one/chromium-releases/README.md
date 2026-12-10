<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/nexus-one/chromium-releases/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# docs/wydania — Wydania Nexus One

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

## Cel
Opisy wydań przeglądarki dla użytkownika i właściciela oraz raporty konfliktów łatek przy przejściu na nowe wersje Chromium. Katalog istnieje osobno, bo dokumenty powstają
przy wydaniu i nie zmieniają się po nim.

## Kto korzysta
Użytkownicy i właściciel (opisy wydań), wydawca przeglądarki i deweloperzy (raporty konfliktów). Opisy wydań pisze człowiek; raporty konfliktów powstają z wyniku
`apps/nexus-one-browser/scripts/update-chromium.py conflicts <wersja>` i są uzupełniane ręcznie o wynik przeniesienia.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `154.0.8037.1003.md` | opis wydania 154.0.8037.1003 | człowiek | tak |
| `154.0.8037.1004.md` | opis wydania 154.0.8037.1004 (spisany w trakcie budowy) | człowiek | tak |
| `chromium-155.0.8059.39-conflicts.md` | raport konfliktów łatek dla Chromium 155.0.8059.39 | `update-chromium.py conflicts` i człowiek | tak |
| `chromium-156.0.8078.25-conflicts.md` | raport konfliktów łatek dla Chromium 156.0.8078.25 i wynik przeniesienia | `update-chromium.py conflicts` i człowiek | tak |
| `chromium-157.0.8103.78-conflicts.md` | raport konfliktów łatek dla Chromium 157.0.8103.78 (bieżący pin), wybór wersji, przeniesienie łatek i przygotowanie drzewa | `update-chromium.py conflicts` i człowiek | tak |

## Sprzątanie
Opisy wydań i raporty zostają jako historia. Plik nowego wydania dopisuje się do wykazu w tej samej zmianie; plików wydań starszych niż dwa lata człowiek usuwa przez kosz
po decyzji właściciela.

---

*Koniec dokumentu. docs/wydania — Wydania Nexus One — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
