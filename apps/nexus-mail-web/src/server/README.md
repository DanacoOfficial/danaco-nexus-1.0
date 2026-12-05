<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/server/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Serwer aplikacji webmaila (BFF)

## Cel

Funkcje po stronie serwera Next.js: logowanie kontem Nexus Home i rejestracja (przez wspólny pakiet `@nexus-mail/bff`), przejście do serwera poczty z tokenem, który nie trafia do przeglądarki, pośrednicy obrazów, kalendarzy i katalogów kluczy, trasy asystenta Nexus oraz stron rezerwacji.

## Kto korzysta

Trasy `../app/**/route.ts`; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `config.ts` | konfiguracja z zmiennych środowiska, sprawdzana raz na proces (ADR-0021) | zespół (git) | tak |
| `runtime.ts` | współpracujące obiekty procesu (klient OIDC, sesje, tokeny poczty) budowane przy pierwszym użyciu | zespół (git) | tak |
| `handlers.ts` | funkcje tras: `login`, `register`, `callback`, `signOut`, `me`, `jmap`, `assistant`, `control`, `render`, `imageProxy`, `keyDirectory`, `calendarFeed`, strony rezerwacji | zespół (git) | tak |
| `proxy.ts` | przejście do serwera poczty (`/bff/jmap/…`) z własnym przedrostkiem proxy | zespół (git) | tak |
| `control-plane.ts` | trasy płaszczyzny sterowania (`/v1/me/…`), do których webmail ma dostęp dla zalogowanej osoby | zespół (git) | tak |
| `assistant.ts` | przekazanie zadania do usługi `assistant` z tokenem o zakresie `nexus.assistant` (ADR-0073) | zespół (git) | tak |
| `render.ts` | strona oczyszczonej wiadomości do ramki i druku (ADR-0020) | zespół (git) | tak |
| `image-proxy.ts` | pobieranie zdalnych obrazów wiadomości z ochroną przed SSRF | zespół (git) | tak |
| `signed-image.ts` | podpisane odnośniki obrazów w wyrenderowanej wiadomości i czas ich ważności | zespół (git) | tak |
| `feed-proxy.ts` | pobieranie kalendarzy z adresu | zespół (git) | tak |
| `key-directory.ts` | pobieranie kluczy OpenPGP z katalogów (WKD), z granicą rozmiaru (ADR-0098) | zespół (git) | tak |
| `booking.ts`, `booking-store.ts` | strony rezerwacji: właściciel, terminy dla gościa, rezerwacja, zgoda właściciela (ADR-0061, ADR-0076) | zespół (git) | tak |
| `test-support/` | atrapy testów: `owner-calendar.ts` (kalendarz właściciela strony rezerwacji) | zespół (git) | tak |
| `*.test.ts` | testy jednostkowe obok kodu | zespół (git) | tak |

## Zmienne środowiska (`config.ts`)

Wartość sekretu można podać w pliku: zmienna `<NAZWA>_FILE` wskazuje plik z wartością (`withFileSecrets`).

| Zmienna | Znaczenie | Domyślnie |
|---|---|---|
| `PUBLIC_URL` | publiczny adres webmaila, na przykład `https://poczta.danaco-nexus.pl` | wymagana |
| `HOME_ISSUER` | wystawca tokenów Nexus Home, na przykład `https://danaco-nexus.pl` | wymagana |
| `OIDC_CLIENT_ID` | identyfikator klienta OIDC webmaila | `nexus-mail-web` |
| `CONTROL_PLANE_URL` | płaszczyzna sterowania: wymiana tokenu Home na token serwera poczty (ADR-0031) | wymagana |
| `ACCOUNT_CENTER_URL` | Account Center — ustawienia skrzynki (adresy, aliasy, grupy); nie zakłada skrzynek (decyzja 34) | wymagana |
| `JMAP_URL` | adres nasłuchu HTTP Stalwarta (JMAP) osiągalny z serwera | wymagana |
| `VALKEY_URL` | Valkey sesji i liczników limitów | wymagana |
| `SESSION_KEY` | klucz 32 bajtów (base64) szyfrujący sesje w Valkey | wymagana |
| `SESSION_TTL_DAYS` | ważność sesji w dniach, 1–90 | `14` |
| `ASSISTANT_URL` | adres usługi asystenta (ADR-0024); bez niej webmail nie oferuje asystenta | brak |
| `MAIL_PUBLIC_HOST` | publiczny host serwera poczty dla programów spoza Nexusa (IMAP, SMTP, CalDAV, CardDAV) | `mail.` i domena skrzynki |
| `BOOKING_SERVICE_TOKEN` | token usługi webmaila dla tras rezerwacji płaszczyzny sterowania (ADR-0076); bez niego strony rezerwacji nie są oferowane | brak |
| `REQUEST_LIMITS` | `on` — limity tempa tras BFF według adresu klienta (ADR-0081, `bff:login` 20 na 5 min); `off` — bez limitów, dozwolone wyłącznie przy `PUBLIC_URL` na adresie pętli (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`); używa go stos e2e (`tests/e2e/stack.sh`), w którym wszystkie scenariusze logują się z jednego adresu | `on` |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Sekretów (klucz sesji, hasło Valkey) nie umieszcza się w kodzie ani w repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
