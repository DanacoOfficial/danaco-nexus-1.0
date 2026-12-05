<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0104-withdrawal-captchy-and-samoobslugi-mailboxes.md -->
<!-- Responsibility:   Documents 0104-withdrawal-captchy-and-samoobslugi-mailboxes.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0104: Wycofanie captchy i samoobsługowego zakładania skrzynek z płaszczyzny sterowania

- Status: przyjęta (decyzje właściciela z 12.10.2026: konto zaczyna się w Nexus Home, skrzynki nie zakłada się osobno)
- Data: 2026-10-12
- Dotyczy: `serwer/apps/control-plane` (usunięty moduł `captcha/`, `POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability`, `GET /v1/me/captcha`), `aplikacja/packages/bff/src/csp.ts`, `infrastruktura/compose/compose.captcha.yaml`
- Zastępuje: ADR-0094; zastępuje w części zakładania ADR-0022; ADR-0042 (limit zakładania skrzynek na urządzenie) traci przedmiot

## Kontekst

Skrzynkę osobistą zakłada teraz Nexus Home przy rejestracji konta (ADR-0100), a captcha przy rejestracji jest w Home. Account Center ([ADR-0105](0105-account-center-without-creation-mailboxes.md) do [ADR-0107](0107-panels-without-limits-sending-acceptance-and-allocation.md)) nie ma formularza zakładania skrzynki,
sprawdzania dostępności ani widżetu Turnstile.

## Rozważone warianty

| Kryterium | Usunąć kod i trasy (wybrany) | Zostawić trasy wyłączone przełącznikiem | Zostawić captchę dla innych tras |
|---|---|---|---|
| Powierzchnia ataku | najmniejsza | trasy z tokenem Home dalej odpowiadają | sekret Turnstile bez przeznaczenia |
| Zgodność z decyzjami o koncie w Nexus Home | tak | tak, ale martwy kod | częściowo |
| Koszt zmiany | umiarkowany | mały | mały |

## Decyzja

1. Z płaszczyzny sterowania usunięto: `POST /v1/me/mailboxes`, `GET /v1/me/mailboxes/availability`, `GET /v1/me/captcha`, `CaptchaService` i zmienne `TURNSTILE_SECRET_KEY`, `TURNSTILE_SITE_KEY`, a ze stosu nakładkę
   `compose.captcha.yaml`, sekret `turnstile_secret_key` i jego obsługę w `stack.sh`. W BFF usunięto opcję `turnstile` polityki CSP (`contentSecurityPolicy`), więc strony nie ładują nic spoza własnego źródła.
2. Zostają: `GET /v1/me/mailboxes` (lista skrzynek osoby; z niej korzystają panele), `PUT /v1/me/mailboxes/{id}/aliases`, eksport skrzynki. Dla administratorów (token usługowy) zostają `GET /v1/mailboxes/availability`,
   `POST /v1/mailboxes` (skrzynki w domenach klientów) i skrzynki współdzielone.
3. Odpowiedzi skrzynek nie mają już pola `probationUntil` (ADR-0101).
4. Kolejność scalenia: zmiany Account Center (gałąź `realizacja-2-mail-panele`) przed zmianami serwera lub razem z nimi — Account Center z `main` jeszcze przekazuje `{ turnstile: true }` do `contentSecurityPolicy`.

## Konsekwencje

- Nadużycie masową rejestracją jest zadaniem Home (captcha, limity rejestracji); Mail nie ma już własnej kontroli.
- Klucze Turnstile Mail mogą zostać wycofane u Cloudflare po wydaniu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
