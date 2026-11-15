# captcha-turnstile

## Cel
Widżet Cloudflare Turnstile w formularzu zakładania konta. Klucz witryny podaje zaplecze (`GET /api/konto/stan`, pole
`captcha_klucz`, z `NEXUS_HOME_TURNSTILE_KLUCZ_WITRYNY`); bez klucza widżet się nie pokazuje, a rejestracja nie wymaga
captcha. Odpowiedź widżetu idzie w polu `captcha` żądania `POST /api/konto/rejestracja` i jest sprawdzana po stronie
zaplecza (`nexus_accounts/captcha.py`).

## Kto korzysta
`js/zaloz-konto.js` montuje komponent w kontenerze `[data-komponent="captcha-turnstile"]`.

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
