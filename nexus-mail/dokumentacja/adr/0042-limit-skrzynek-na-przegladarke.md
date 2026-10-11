# ADR-0042: Limit zakładania skrzynek na przeglądarkę (urządzenie)

- Status: przyjęta
- Data: 2026-10-11
- Dotyczy: `aplikacja/apps/account-center/src/server/device.ts`, `rate-limit.ts`, `handlers.ts`, `proxy.ts`; zamyka MS-052

## Kontekst

Samoobsługowe zakładanie skrzynek (ADR-0022) było ograniczone na adres sieciowy (10 na dobę) i na sesję logowania (3 na dobę). Sesja powstaje
od nowa przy każdym logowaniu, więc ta sama przeglądarka, logując się kolejnymi kontami Nexus Home, omijała limit sesji. Zlecenie (F6) wymaga limitu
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
  przeglądarkę ogranicza zwykłe, niezłośliwe obchodzenie limitu sesji, nie zdeterminowanego napastnika. CAPTCHA (MK-124) należy do ostatniej fali.
- Użytkownicy za wspólnym adresem sieciowym (sieć firmowa) dzielą limit adresowy; limit na przeglądarkę ich nie dotyka.
- Ciasteczko jest niezbędne do bezpieczeństwa usługi, więc nie wymaga zgody; opis zostaje w polityce prywatności (do uzupełnienia przez właściciela).

## Dopisek 11.10.2026: próby sprawdzania i CAPTCHA (część bezpieczeństwa)

1. Sprawdzanie dostępności adresu pokazuje, czy adres jest zajęty, więc jest liczone jak próba: 120 na sesję i 600 na adres sieciowy w oknie 10 minut
   (dość na pisanie, za mało na skrypt). Dodanie i weryfikacja domeny własnej: 30 na sesję na godzinę (odczyt listy i rekordów nie jest liczony).
   Po wyczerpaniu BFF odpowiada 429 z nagłówkiem `Retry-After` (czas do końca okna z Valkey) i problemem `too-many-attempts`; strona pokazuje
   „Spróbuj ponownie za …”, wstrzymuje sprawdzanie do tego czasu i nie pyta serwera.
2. CAPTCHA to Cloudflare Turnstile w trybie „tylko gdy trzeba”. Włącza ją zmienna `CAPTCHA_SITE_KEY` (klucz publiczny; bez niej widżet jest wyłączony,
   strona nie wysyła tokenu i zachowanie jest jak przed zmianą). Token (`captchaToken`) idzie w treści `POST /api/mailboxes` i w zapytaniu
   `GET /api/availability`; BFF przekazuje go dalej bez oceny, weryfikację kluczem tajnym wykonuje płaszczyzna sterowania (W1), a odmowy (`captcha-required`,
   `captcha-failed`) strona pokazuje jednym zdaniem. Token działa raz, więc każde żądanie pobiera nowy, a widżet rozwiązuje się w tle; ten sam adres nie jest sprawdzany
   ponownie tylko dlatego, że przyszedł nowy token.
3. Polityka CSP strony zostaje ścisła; przy ustawionym kluczu `frame-src` dostaje wyłącznie `https://challenges.cloudflare.com` (`server/captcha.ts`).
   Skrypt widżetu ładuje własny skrypt strony z nonce, któremu ufa `strict-dynamic`.
