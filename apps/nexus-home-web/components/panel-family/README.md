<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-family/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-family

## Cel
Sekcja „Rodzina” panelu konta Nexus Home: założenie rodziny, zaproszenia kodem (dziecko, drugi rodzic), ustawienia dziecka
(strony zablokowane albo dozwolone, bezpieczne wyszukiwanie, blokada trybu incognito, godziny dostępu: do 28 okien
z dniami tygodnia i godzinami od–do w czasie lokalnym przeglądarki dziecka), zdjęcie nadzoru i opuszczenie
rodziny; dziecko widzi swoje ograniczenia tylko do odczytu. Dane: `/api/account/family…` (Home woła Nexusa,
`umowy/rodzina-firma`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-family"]` strony `account.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-family.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `kontoId`, `wylogowano()` | ręcznie | tak |
| `panel-family.css` | reguły z przedrostkiem `panel-rodzina-`, kolory i kroje wyłącznie ze zmiennych `css/page.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy i przycisków (`pole`, `przycisk`, `wiersze`) pochodzą z `css/page.css`
i `css/account.css`; komponent ich nie zmienia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
