<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/plan-selection/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# plan-selection

## Cel
Wybór planu i okresu rozliczeniowego (miesiąc albo rok, dla planu płatnego) w formularzu zakładania konta: plany z cennika serwera (`GET /api/account/payments/pricing`), wybór w ukrytych polach `plan` i `okres`
żądania `POST /api/account/registration`. Strona planów (`/account/plans?plan=…&okres=…`) podświetla wybrany plan
i zaznacza wybrany okres. Plan płatny nie obciąża karty przy
rejestracji: konto działa na planie bezpłatnym, a odpowiedź niesie `platnosc_url` i `dalej` na stronę planów, gdzie
użytkownik akceptuje zgody zakupu i płaci przez Stripe.

## Kto korzysta
`js/create-account.js` montuje komponent w kontenerze `[data-komponent="plan-selection"]`. Bez odpowiedzi cennika (albo
z jednym planem) kontener zostaje ukryty, a rejestracja zakłada konto na planie bezpłatnym.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `plan-selection.js` | `zamontuj(korzen, { zadanie })`; dopisuje pola `plan` i `okres` | ręcznie | tak |
| `plan-selection.css` | reguły z przedrostkiem `wybor-planu-` | ręcznie | tak |

## Punkty styku
Używa ogólnej klasy `podpowiedz` z `css/page.css` i zmiennych motywu.

## Sprzątanie
Brak plików tymczasowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
