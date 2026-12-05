<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# panel-rodzina

## Cel
Sekcja „Rodzina” panelu konta Nexus Home: założenie rodziny, zaproszenia kodem (dziecko, drugi rodzic), ustawienia dziecka
(strony zablokowane albo dozwolone, bezpieczne wyszukiwanie, blokada trybu incognito, godziny dostępu: do 28 okien
z dniami tygodnia i godzinami od–do w czasie lokalnym przeglądarki dziecka), zdjęcie nadzoru i opuszczenie
rodziny; dziecko widzi swoje ograniczenia tylko do odczytu. Dane: `/api/konto/rodzina…` (Home woła Nexusa,
`umowy/rodzina-firma`).

## Kto korzysta
`js/panel.js` montuje komponent w kontenerze `[data-komponent="panel-rodzina"]` strony `konto.html` po wczytaniu konta.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-rodzina.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `kontoId`, `wylogowano()` | ręcznie | tak |
| `panel-rodzina.css` | reguły z przedrostkiem `panel-rodzina-`, kolory i kroje wyłącznie ze zmiennych `css/strona.css` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych. Wspólne klasy formularzy i przycisków (`pole`, `przycisk`, `wiersze`) pochodzą z `css/strona.css`
i `css/konto.css`; komponent ich nie zmienia.
