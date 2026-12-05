<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0077-proxy-images-and-calendars.md -->
<!-- Responsibility:   Documents 0077-proxy-images-and-calendars.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0077: Proxy obrazów zdalnych i kalendarzy publikowanych dla klientów natywnych

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `serwer/apps/control-plane/src/proxy/`, `GET /v1/me/proxy/image`, `GET /v1/me/proxy/calendar-feed`

## Kontekst

Webmail pobiera obrazy wiadomości i kalendarze z sieci własnym proxy (ADR-0020, `aplikacja/apps/web/src/server/image-proxy.ts`,
`feed-proxy.ts`). Klienci natywni nie mają serwera: mobile ładuje obrazy wprost z serwera nadawcy (ujawnia adres IP i otwarcie wiadomości),
a desktop odrzuca subskrypcje kalendarzy. Dotąd bez usuwania działającej funkcji (rejestr decyzji, pozycja 8 planu 5.2).

## Rozważone warianty

| Kryterium | Pobieranie w kliencie | Proxy w webmailu (BFF) | Proxy w płaszczyźnie sterowania |
|---|---|---|---|
| Ukrycie adresu IP odbiorcy | nie | tak | tak |
| Dostępny dla aplikacji natywnych | tak | nie (sesja cookie webmaila) | tak (token Home) |
| Ochrona sieci wewnętrznej serwera | brak | tak | tak |
| Jedno miejsce reguł | nie | częściowo | tak |

## Decyzja

Płaszczyzna sterowania udostępnia dwie trasy z tokenem Home (`UserTokenGuard`): `GET /v1/me/proxy/image?url=` i
`GET /v1/me/proxy/calendar-feed?url=` (adres `webcal:` jest czytany jako `https:`). Reguły jak w proxy webmaila, z jednym zaostrzeniem: tylko adresy `http` i `https`
bez danych logowania i tylko na portach 80 i 443 (także po przekierowaniu; adres bez portu używa 80 lub 443), bez ciasteczek i nagłówka Referer, adres nigdy w sieci prywatnej (sprawdzany także po przekierowaniach, najwyżej trzy) i
połączenie wyłącznie z adresem sprawdzonym (zabezpieczenie przed zmianą odpowiedzi DNS między sprawdzeniem a połączeniem), obraz najwyżej 10 MiB
i typ `image/*` z listy, kalendarz najwyżej 5 MiB, typ tekstowy i treść zaczynająca się od `BEGIN:VCALENDAR`. Odpowiedź ma
`x-content-type-options: nosniff` i `content-security-policy: default-src 'none'`.

## Konsekwencje

- Klient natywny wstawia obraz po pobraniu z nagłówkiem `Authorization` (na przykład jako adres danych), bo ramka wiadomości nie wysyła nagłówków.
- Trasy nie mają jeszcze osobnych limitów tempa (część bezpieczeństwa A2).
- Produkcyjny serwer Caddy musi przekazywać `/v1/me/proxy/*` do płaszczyzny sterowania (Compose: `infrastruktura/compose/caddy/Caddyfile`; produkcja: `platforma/caddy`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
