<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0132-pages-panels-with-components-system.md -->
<!-- Responsibility:   Documents 0132-pages-panels-with-components-system.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0132: Strony paneli składane z komponentów systemu projektowego

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/packages/design-system/src/web` (`Card`, `DataTable`, `LinkButton`, `SignInFailure`, `SkipLink`), `aplikacja/apps/account-center`, `aplikacja/apps/admin`
- Uzupełnia: ADR-0009 (system projektowy), ADR-0090 (potwierdzenia operacji nieodwracalnych)

## Kontekst

Przyciski, pola, listy wyboru, nagłówek, rekordy DNS i potwierdzenia były już z systemu projektowego, ale panele zachowały lokalne wzory: ramka karty wpisana klasami w kilkunastu miejscach,
cztery odnośniki ostylowane na przyciski, cztery tabele z lokalnym układem, dwa prawie identyczne ekrany błędu logowania i dwa odnośniki pomijające nawigację. Ta sama ramka, tabela i ekran
powstałyby w każdej kolejnej aplikacji osobno.

## Rozważone warianty

| Kryterium | A. Zostawić lokalne klasy w panelach | B. Komponenty w systemie projektowym |
|---|---|---|
| Jedno miejsce zmiany wyglądu ramki, tabeli i ekranu błędu | nie | tak |
| Dostępność tabel (nagłówki `scope`, nazwa tabeli) | zależy od autora tabeli | w komponencie |
| Koszt | zero | pięć komponentów z historią w Storybooku i testami |

## Decyzja

Wybrany wariant: komponenty w systemie projektowym. Panele nie mają własnych klas ramek, tabel, przycisków ani ekranu błędu logowania:

1. `Card` — ramka grupująca zadanie; element `section`, `li`, `div` albo `article`, ton `surface` albo `subtle`.
2. `DataTable` — tabela rekordów z kolumnami opisanymi danymi (nagłówek, komórka, łamanie długich wartości, ukryty nagłówek kolumny działań), nazwą tabeli dla czytnika i przewijaniem poziomym.
3. `LinkButton` — odnośnik z klasami przycisku, do przejścia na inną stronę.
4. `SignInFailure` — strona nieudanego logowania: znak, nagłówek, komunikat, ponowienie, opcjonalnie odnośnik do rejestracji.
5. `SkipLink` — odnośnik pomijający nawigację, widoczny po fokusie.
6. Kolor tekstu awatara pochodzi z tokenu `--nm-color-neutral-0`, nie z wartości wpisanej w arkuszu.

## Konsekwencje

- Zmiany są addytywne: komponenty webmaila i klientów natywnych nie zmieniają się; webmail może przejąć `Card`, `DataTable` i `SkipLink` osobno.
- Lokalne klasy `inputClass`, `buttonClass`, `primaryButtonClass` i `cardClass` zniknęły z panelu administratora.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
