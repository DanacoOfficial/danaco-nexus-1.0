<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# wybor-planu

## Cel
Wybór planu i okresu rozliczeniowego (miesiąc albo rok, dla planu płatnego) w formularzu zakładania konta: plany z cennika serwera (`GET /api/konto/platnosci/cennik`), wybór w ukrytych polach `plan` i `okres`
żądania `POST /api/konto/rejestracja`. Strona planów (`/konto/plany?plan=…&okres=…`) podświetla wybrany plan
i zaznacza wybrany okres. Plan płatny nie obciąża karty przy
rejestracji: konto działa na planie bezpłatnym, a odpowiedź niesie `platnosc_url` i `dalej` na stronę planów, gdzie
użytkownik akceptuje zgody zakupu i płaci przez Stripe.

## Kto korzysta
`js/zaloz-konto.js` montuje komponent w kontenerze `[data-komponent="wybor-planu"]`. Bez odpowiedzi cennika (albo
z jednym planem) kontener zostaje ukryty, a rejestracja zakłada konto na planie bezpłatnym.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `wybor-planu.js` | `zamontuj(korzen, { zadanie })`; dopisuje pola `plan` i `okres` | ręcznie | tak |
| `wybor-planu.css` | reguły z przedrostkiem `wybor-planu-` | ręcznie | tak |

## Punkty styku
Używa ogólnej klasy `podpowiedz` z `css/strona.css` i zmiennych motywu.

## Sprzątanie
Brak plików tymczasowych.
