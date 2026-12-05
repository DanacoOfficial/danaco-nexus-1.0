<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/field-address/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# field-address

## Cel
Pole „Nazwa adresu” w formularzu zakładania konta: część przed `@<domena kont>` (domyślnie `@nexus.mail.pl`), podgląd
pełnego adresu i sprawdzanie dostępności w tle (`GET /api/account/address/availability?nazwa=…`, odpowiedź `dostepny`
i `powod`: `zajety`, `zastrzezony`, `zla_nazwa`). Adres konta jest jednocześnie loginem, skrzynką w Nexus Mail
i kontem przeglądarki Nexus One. Odpowiedź dostępności jest podpowiedzią; o zajęciu rozstrzyga zaplecze
przy rejestracji (409).

## Kto korzysta
`js/create-account.js` montuje komponent w kontenerze `[data-komponent="field-address"]`, gdy `GET /api/account/state`
zwraca niepuste `domena_kont`. Bez domeny kont (etap bez Nexus Mail) kontener zostaje ukryty, a formularz używa pola
„Adres e-mail”.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `field-address.js` | `zamontuj(korzen, { domena, zadanie })`; buduje pole `nazwa` (`#r-nazwa`) | ręcznie | tak |
| `field-address.css` | reguły z przedrostkiem `pole-adresu-` | ręcznie | tak |

## Punkty styku
Używa ogólnych klas formularza z `css/page.css` (`pole`, `podpowiedz`, `blad`) i zmiennych motywu. Zasady nazwy
(3–40 znaków, nazwy zastrzeżone) powtarza zaplecze (`nexus_accounts/mailboxes.py`) za Nexus Mail.

## Sprzątanie
Brak plików tymczasowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
