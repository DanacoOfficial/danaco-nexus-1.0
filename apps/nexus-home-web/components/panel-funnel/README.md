<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/panel-funnel/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# panel-funnel

## Cel
Panel „Lejek” administracji Nexus Home: rejestracje, aktywacje (pierwsze zalogowanie do aplikacji), zakupy planów, zmiany planu, rezygnacje (także cofnięte) i końce planu w dniach, tygodniach albo miesiącach (czas UTC), zakupy według planu, przejścia między planami i stan bieżący (konta, aktywowane, płatne plany, plany z rezygnacją). Stany: ładowanie, błąd z ponowieniem (bez ponowienia przy braku dostępu), brak zdarzeń w zakresie, dane. Dane: `GET /api/account/administration/funnel` (`nexus_home/api/administration.py`, `nexus_home/funnel.py`); zestawienie nie zawiera adresów ani innych danych kont.

## Kto korzysta
`js/administration.js` montuje komponent w kontenerze `[data-komponent="panel-funnel"]` strony `administration.html`, dostępnej kontom z `DANACO_NEXUS_1_HOME_ADMINISTRATORZY`. Ten sam zestaw danych wypisuje `nexus-home-cli lejek`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-funnel.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-funnel.css` | reguły z przedrostkiem `panel-lejek-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy (`pole`, `komunikat`, `stan-listy`, `przycisk`) pochodzą z `css/page.css` i `css/account.css`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
