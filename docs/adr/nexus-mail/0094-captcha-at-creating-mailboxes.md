<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0094-captcha-at-creating-mailboxes.md -->
<!-- Responsibility:   Documents 0094-captcha-at-creating-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0094: Captcha (Turnstile) przy zakładaniu skrzynek

- Status: zastąpiona przez ADR-0104 (12.10.2026): captcha jest w Nexus Home przy rejestracji konta, a skrzynki osobistej Mail nie zakłada już osoba; kod, trasa `GET /v1/me/captcha` i nakładka `compose.captcha.yaml` usunięte
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/captcha/`, `POST /v1/me/mailboxes`, `GET /v1/me/captcha`, `aplikacja/packages/bff/src/csp.ts`

## Kontekst

Zlecenie (faza kont i faza Account Center) wymaga captcha przy zakładaniu konta i skrzynki; konta są w Nexus Home (ADR-0031), skrzynki zakłada płaszczyzna sterowania. Dostawcą jest Cloudflare Turnstile (zlecenie, rozdział „Uczciwość wykonania i blokady zewnętrzne”);
klucze należą do właściciela i nie ma ich w repozytorium.

## Rozważone warianty

| Kryterium | Weryfikacja w BFF Account Center | Weryfikacja w płaszczyźnie sterowania |
|---|---|---|
| Nie do ominięcia wywołaniem API z tokenem Home | nie | tak |
| Jedno miejsce sekretu | aplikacja web | płaszczyzna sterowania |
| Zmiana dostawcy | w aplikacji | w usłudze |

## Decyzja

1. Weryfikacja w płaszczyźnie sterowania. Sekret w pliku (`TURNSTILE_SECRET_KEY_FILE`), klucz publiczny widżetu w `TURNSTILE_SITE_KEY`; bez sekretu captcha jest wyłączona (nakładka `compose.captcha.yaml`
   dołącza się, gdy istnieje niepusty `turnstile_secret_key`).
2. `GET /v1/me/captcha` zwraca `{ required, provider, siteKey }` dla widżetu.
3. `POST /v1/me/mailboxes` przyjmuje `captchaToken`. Brak tokenu przy włączonej captcha to 400 `captcha-required`, odrzucenie przez Turnstile to 400 `captcha-failed`, brak odpowiedzi usługi
   weryfikującej to 503 `captcha-unavailable` (odmowa, nie przepuszczenie).
4. `GET /v1/me/mailboxes/availability` przyjmuje `captchaToken` i go nie weryfikuje: token Turnstile starcza na jedną weryfikację, a ten sam token ma jeszcze posłużyć przy założeniu skrzynki.
5. Polityka CSP aplikacji (`contentSecurityPolicy(..., { turnstile: true })`) dopuszcza skrypt, ramkę i połączenia do `https://challenges.cloudflare.com`.

## Konsekwencje

- Do włączenia brakuje wyłącznie kluczy Turnstile (`docs/architecture/nexus/blokady.md`).
- Widżet w Account Center został usunięty razem z formularzem zakładania skrzynki (ADR-0105): CAPTCHA jest przy rejestracji konta w Nexus Home. Kontrakt pola `captchaToken`
  serwera nie jest już używany przez żadną aplikację paneli.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
