<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0042-limit-mailboxes-on-przegladarke.md -->
<!-- Responsibility:   Documents 0042-limit-mailboxes-on-przegladarke.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0042: Limit zakładania skrzynek na przeglądarkę (urządzenie)

- Status: nieaktualna — traci przedmiot, zastąpiona przez ADR-0105 (12.10.2026): Account Center nie zakłada skrzynek, więc ciasteczko urządzenia, dzienne limity zakładania, sprawdzanie dostępności adresu i CAPTCHA w tej aplikacji zostały usunięte; zapis poniżej jest historyczny
- Data: 2026-10-11
- Dotyczy: `aplikacja/apps/account-center/src/server/device.ts`, `rate-limit.ts`, `handlers.ts`, `proxy.ts`

## Kontekst

Samoobsługowe zakładanie skrzynek (ADR-0022) było ograniczone na adres sieciowy (10 na dobę) i na sesję logowania (3 na dobę). Sesja powstaje
od nowa przy każdym logowaniu, więc ta sama przeglądarka, logując się kolejnymi kontami Nexus Home, omijała limit sesji. Zlecenie (faza Account Center) wymaga limitu
„na urządzenie”.

## Rozważone warianty

| Kryterium | Trwałe ciasteczko z podpisanym identyfikatorem | Odcisk przeglądarki (fingerprint) | Tylko adres i sesja (stan wcześniejszy) |
|---|---|---|---|
| Zlicza tę samą przeglądarkę między kontami | tak | tak | nie |
| Odporność na wyczyszczenie ciasteczek | brak | częściowa | brak |
| Dane osobowe i zgoda (RODO, dyrektywa ePrivacy) | losowy identyfikator bez cech urządzenia; ciasteczko niezbędne do ochrony usługi | cechy urządzenia pozwalają je rozpoznać, ryzyko prawne | brak |
| Fałszowanie identyfikatora przez klienta | podpis HMAC, sfałszowana wartość jest odrzucana | trudne do oceny | nie dotyczy |
| Koszt i złożoność | mały | duży, skrypt w przeglądarce | brak |

## Decyzja

1. Proxy Account Center nadaje każdej przeglądarce bez ważnego ciasteczka `__Host-nm_ustawienia_device`: 128 bitów losowych i podpis HMAC-SHA256 kluczem
   pochodnym od klucza sesji (nie samym kluczem sesji); `HttpOnly`, `Secure`, `SameSite=Lax`, ważne 400 dni.
2. Zakładanie skrzynki (`POST /api/mailboxes`) zlicza próby w Valkey: na adres (10/dobę), na sesję (3/dobę) i na przeglądarkę (3/dobę,
   klucz = identyfikator z ciasteczka). Przeglądarka bez ważnego ciasteczka (brak, uszkodzone, sfałszowane) jest liczona po adresie sieciowym,
   ostrzej (2/dobę), osobnym licznikiem.
3. Nie zbieramy odcisków ani cech urządzenia. Identyfikator nie służy do niczego poza tym limitem i nie jest przekazywany innym usługom.

## Konsekwencje

- Wyczyszczenie ciasteczek daje nową przeglądarkę. Przed nadużyciem chronią wtedy limity adresowy i „niższy limit nowych kont” (ADR-0022); limit na
  przeglądarkę ogranicza zwykłe, niezłośliwe obchodzenie limitu sesji, nie zdeterminowanego napastnika. CAPTCHA należy do ostatniej fali (później wycofana, ADR-0104).
- Użytkownicy za wspólnym adresem sieciowym (sieć firmowa) dzielą limit adresowy; limit na przeglądarkę ich nie dotyka.
- Ciasteczko jest niezbędne do bezpieczeństwa usługi, więc nie wymaga zgody; opis zostaje w polityce prywatności (do uzupełnienia przez właściciela).

## Dopisek 11.10.2026: próby sprawdzania i CAPTCHA (część bezpieczeństwa)

1. Sprawdzanie dostępności adresu pokazuje, czy adres jest zajęty, więc jest liczone jak próba: 120 na sesję i 600 na adres sieciowy w oknie 10 minut
   (dość na pisanie, za mało na skrypt). Dodanie i weryfikacja domeny własnej: 30 na sesję na godzinę (odczyt listy i rekordów nie jest liczony).
   Po wyczerpaniu BFF odpowiada 429 z nagłówkiem `Retry-After` (czas do końca okna z Valkey) i problemem `too-many-attempts`; strona pokazuje
   „Spróbuj ponownie za …”, wstrzymuje sprawdzanie do tego czasu i nie pyta serwera.
2. CAPTCHA to Cloudflare Turnstile w trybie „tylko gdy trzeba”. Czy jest wymagana i jaki jest klucz witryny, mówi płaszczyzna sterowania
   (`GET /v1/me/captcha`, ADR-0094); BFF czyta to przy przeglądzie skrzynek, więc Account Center nie ma zmiennej `CAPTCHA_SITE_KEY`, a bez odpowiedzi „wymagana”
   (także przy 404) widżet jest wyłączony i strona nie wysyła tokenu. Token (`captchaToken`) idzie wyłącznie w treści `POST /api/mailboxes`; sprawdzanie dostępności
   adresu go nie niesie, bo token działa raz i ma zostać na założenie skrzynki. BFF przekazuje go bez oceny, weryfikację wykonuje płaszczyzna sterowania,
   a odmowy (`captcha-required`, `captcha-failed`, `captcha-unavailable`) strona pokazuje jednym zdaniem (ostatnia: zabezpieczenie chwilowo nie działa).
   Widżet rozwiązuje się w tle i po użyciu dostaje nowy token.
3. Polityka CSP strony zostaje ścisła; origin `https://challenges.cloudflare.com` dostaje wyłącznie `script-src`, `connect-src` i `frame-src` przez opcję `turnstile` funkcji
   `contentSecurityPolicy` z `packages/bff` (ADR-0094). Proxy Account Center włącza ją na każdej stronie, bo czy CAPTCHA jest wymagana, wie dopiero płaszczyzna sterowania.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
