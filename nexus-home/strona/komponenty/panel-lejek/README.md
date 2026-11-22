<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# panel-lejek

## Cel
Panel „Lejek” administracji Nexus Home: rejestracje, aktywacje (pierwsze zalogowanie do aplikacji), zakupy planów, zmiany planu, rezygnacje (także cofnięte) i końce planu w dniach, tygodniach albo miesiącach (czas UTC), zakupy według planu, przejścia między planami i stan bieżący (konta, aktywowane, płatne plany, plany z rezygnacją). Stany: ładowanie, błąd z ponowieniem (bez ponowienia przy braku dostępu), brak zdarzeń w zakresie, dane. Dane: `GET /api/konto/administracja/lejek` (`nexus_home/api/administracja.py`, `nexus_home/lejek.py`); zestawienie nie zawiera adresów ani innych danych kont.

## Kto korzysta
`js/administracja.js` montuje komponent w kontenerze `[data-komponent="panel-lejek"]` strony `administracja.html`, dostępnej kontom z `NEXUS_HOME_ADMINISTRATORZY`. Ten sam zestaw danych wypisuje `nexus-home-cli lejek`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `panel-lejek.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odswiez }`; kontekst: `wylogowano()` | ręcznie | tak |
| `panel-lejek.css` | reguły z przedrostkiem `panel-lejek-` | ręcznie | tak |

## Sprzątanie
Brak plików tymczasowych; wspólne klasy (`pole`, `komunikat`, `stan-listy`, `przycisk`) pochodzą z `css/strona.css` i `css/konto.css`.
