<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/nexus-home-page-reference/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Wzorzec wyglądu strony produktu

## Cel
Zrzuty strony głównej (strona produktu Nexusa, `https://nexus.danaco-nexus.pl`) w wersji zaakceptowanej
przez właściciela. Kontrola wydania (`tools/nexus/release-checks/aplikacja.sh`, krok „wygląd strony produktu”) porównuje
z nimi każdą budowaną wersję i zatrzymuje wydanie, gdy wygląd się zmienił, chyba że commit od wydania
produkcyjnego niesie wiersz `Zgoda-wlasciciela: strona-produktu`.

Źródło akceptacji: wersja z 01.10.2026 (znacznik `witryna-zaakceptowana-2026-10-01`), wystawiona ponownie
pod `nexus.` 07.10.2026; wzorzec zrobiony z wydania produkcyjnego `2026-10-07_0922_nr-8` (commit `5074e812`).

Różnica wobec znacznika (porównanie zrzutów: przy 1440 px strona wyższa o 61 px; 4% pikseli różnych już
w pierwszej części, 14–26% w dalszych) ma dwa źródła. W pierwszej części mapa różnic pokazuje wyłącznie
krawędzie liter na całej szerokości, bez przesunięcia elementów: zrzut znacznika powstał z budowy bez
prerenderu, a wzorzec z wydania z prerenderem i hydratacją. Dalej dochodzi przesunięcie o 61 px przez
treść dodaną po 01.10, bez zmian układu ani oprawy:
- 02.10: nowa pozycja w katalogu narzędzi (`srodowisko`, maszyny Windows i Android) i nowe opisy dwóch
  pozycji w `frontend/src/data/tools.ts`; „82 narzędzia” w polskiej odmianie;
- 07.10: wiersz „plik do …” w kartach cennika tylko przy znanym limicie (wcześniej „NaN GB”);
  „Załóż konto” i „Konto” w nawigacji prowadzą do Nexus Home.
Zrzut wersji ze znacznika nie nadaje się na wzorzec kontroli, bo nie odpowiada dzisiejszym danym (katalog
narzędzi i cennik czytane przy budowie).

## Kto korzysta
Kontrola wydania Nexusa; koordynator wydań przy odbiorze zmian strony przez właściciela.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | ręcznie | tak |
| `strona-glowna-1440-NN.png` | zrzut strony przy 1440 px, części po 4000 px | `frontend/scripts/pattern-pages.mjs zrob` | tak |
| `strona-glowna-390-NN.png` | zrzut strony przy 390 px, części po 4000 px | `frontend/scripts/pattern-pages.mjs zrob` | tak |
| `strona-glowna-*.png` | zrzuty wzorcowe strony głównej przy szerokości 1440 i 390 px | zespół (git) | tak |

## Sprzątanie
Pliki wymienia się wyłącznie po odbiorze nowej wersji strony przez właściciela:
`cd frontend && node scripts/pattern-pages.mjs zrob --dist dist` (stare części usunąć przez `rm` przed
zapisem, gdy liczba części się zmienia), commit z wierszem `Zgoda-wlasciciela: strona-produktu`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
