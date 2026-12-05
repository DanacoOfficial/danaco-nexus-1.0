<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-home-web/components/captcha-turnstile/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# captcha-turnstile

## Cel
Widżet Cloudflare Turnstile w formularzu zakładania konta. Klucz witryny podaje zaplecze (`GET /api/account/state`, pole
`captcha_klucz`, z `DANACO_NEXUS_1_HOME_TURNSTILE_KEY_SITES`); bez klucza widżet się nie pokazuje, a rejestracja nie wymaga
captcha. Odpowiedź widżetu idzie w polu `captcha` żądania `POST /api/account/registration` i jest sprawdzana po stronie
zaplecza (`nexus_accounts/captcha.py`).

## Kto korzysta
`js/create-account.js` montuje komponent w kontenerze `[data-komponent="captcha-turnstile"]`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `captcha-turnstile.js` | `zamontuj(korzen, kontekst)`; zwraca `{ odpowiedz(), odswiez() }`; kontekst: `klucz` | ręcznie | tak |
| `captcha-turnstile.css` | reguły z przedrostkiem `captcha-turnstile-` | ręcznie | tak |

## Punkty styku
Skrypt widżetu pochodzi z `https://challenges.cloudflare.com`; nagłówek Content-Security-Policy serwera Caddy musi go dopuszczać
w `script-src`, `frame-src` i `connect-src`, gdy captcha jest włączona.

## Sprzątanie
Brak plików tymczasowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
