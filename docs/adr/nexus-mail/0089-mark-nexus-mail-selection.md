<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0089-mark-nexus-mail-selection.md -->
<!-- Responsibility:   Documents 0089-mark-nexus-mail-selection.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0089: Znak Nexus Mail — wybór kierunku (następca ADR-0013)

- Status: **przyjęta** — znak Nexus Mail: „Wysyłka” w palecie „Głębia” (decyzja właściciela z 12.10.2026)
- Data: 2026-10-11 (przyjęta 2026-10-12)
- Dotyczy: `aplikacja/packages/brand`, `aplikacja/packages/design-system`, `docs/architecture/nexus/design-system/brand-book.md`, `docs/architecture/nexus/design-system/mark-directions.md`
- Zastępuje: ADR-0013

## Kontekst

Właściciel stwierdził, że Nexus Mail nie ma logotypu. Gradient Aurora jest zatwierdzony wyłącznie dla znaku Danaco Nexus (koncepcja „Przestrzeń”), więc znak z ADR-0013
(dwa łuki jako m na Aurorze) nie obowiązywał. Zlecenie (faza marki) wymagało wyboru według kryteriów: czytelność 16 px, ikona mobilna, jeden kolor, spójność z Nexusem,
odrębność. Do czasu decyzji w aplikacjach był w użyciu kierunek tymczasowy `neutralny` (litery NM na jednolitym szarym kaflu, bez gradientu i symbolu), który nie był kandydatem; po zatwierdzeniu znaku został usunięty ([W aplikacjach tylko zatwierdzony kierunek znaku](0130-only-approved-direction-mark.md)).

## Przebieg wyboru

| Runda | Zestaw | Wynik |
|---|---|---|
| pięć kierunków | `aplikacja/packages/brand/documentation/kierunki-2026-10/` | odrzucone: właściciel zażądał znaku w postaci litery m |
| cztery warianty litery m | zestaw usunięty z repozytorium | odrzucone (kształt litery, kolory gradientów) |
| cztery konstrukcje litery m | zestaw usunięty z repozytorium | odrzucone: odejście od tożsamości rodziny Nexus; spójne mają być kształt linii, jej grubość i pole ochronne, a różnić się gradient i forma pomysłu |
| cztery pomysły w gramatyce rodziny | `kierunki-2026-10-m3/` | wybrany pomysł 4 „Wysyłka” w palecie „Głębia” |

## Decyzja

**Przyjęty znak: „Wysyłka” w palecie „Głębia”.** Małe m z dwóch łuków o osi R 10 na trzech nogach; prawa noga kończy się wcześniej, a punkt r 6,5 stoi na miejscu jej stopy.
Linia 12 j., zakończenia półkoliste r 6, kafel superelipsa n = 4,6, gradient liniowy 135° Głębia (`#0F8F8A`, `#0C7A7E`, `#0A6070`, `#08475C`), pole ochronne 1/4 boku kafla.
Definicja: `aplikacja/packages/brand/directions/dispatch-depth.json` (status „zatwierdzony”, aktywny w `active.txt`). Zasady użycia: [Księga znaku](../../../design/brand/nexus-mail/design-system/brand-book.md).

Akcent interfejsu wynika z gradientu (skala `teal` w tokenach `design-system`); paleta tymczasowa (fiolet) została zastąpiona, a kontrast ról tekstu w czterech motywach policzono według WCAG 2.2 AA.

## Konsekwencje

- Kierunki odrzucone i zestawy z wcześniejszych rund zostają jako historia wyboru (status „odrzucony przez właściciela”); generator ich nie buduje do aplikacji.
- Aplikacje pobierają zasoby aktywnego kierunku własnymi skryptami; komponent `Logo` przyjmuje znak jako parametr, więc nie wymaga zmian.
- Komplet zasobów jest w `aplikacja/packages/brand/assets/dispatch-depth`; wdrożenie w webmailu, aplikacji desktopowej i mobilnej należy do prac nad tymi aplikacjami, a publikacja BIMI i grafik sklepów wymaga certyfikatu VMC i kont sklepów.
- Znak z ADR-0013 jest zastąpiony; kierunek tymczasowy `neutralny` został usunięty.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
