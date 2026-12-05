<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-web/src/app/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Trasy webmaila

## Cel

Drzewo tras Next.js (App Router). Strony wyświetlają interfejs, a trasy `route.ts` są cienkimi wejściami do funkcji serwera aplikacji z `../server/handlers.ts`.

## Kto korzysta

Programiści i agenci Nexus Mail oraz serwer Caddy, który kieruje do tych tras ruch z domeny poczty.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `layout.tsx` | układ strony: język, motyw (skrypt wczesnego ustawienia), metadane, nagłówek `viewport` | zespół (git) | tak |
| `globals.css` | style globalne i tokeny motywów | zespół (git) | tak |
| `manifest.ts` | manifest aplikacji instalowalnej (ikony, które istnieją w `public/icons`) | zespół (git) | tak |
| `page.tsx` | strona główna: niezalogowany widzi `Welcome`, konto bez skrzynki widzi `MailboxPending`, reszta aplikację pocztową (`MailApp`) | zespół (git) | tak |
| `welcome.tsx` | `Welcome` (przyciski „Zaloguj się kontem Nexus” i „Utwórz konto Nexus”) oraz `MailboxPending` („Przygotowujemy Twoją skrzynkę”, „Odśwież”) | zespół (git) | tak |
| `signed-out/` | strona „Nie udało się zalogować” z przyciskiem „Zaloguj ponownie” | zespół (git) | tak |
| `book/[slug]/` | publiczna strona rezerwacji terminu osoby | zespół (git) | tak |
| `auth/login/` | początek logowania kontem Nexus Home (OIDC z PKCE) | zespół (git) | tak |
| `auth/register/` | początek rejestracji: logowanie OIDC z przekierowaniem na stronę rejestracji Home (ADR-0108) | zespół (git) | tak |
| `auth/callback/` | powrót z Home: wymiana kodu na tokeny, założenie sesji | zespół (git) | tak |
| `auth/external/callback/` | powrót z logowania do konta zewnętrznego | zespół (git) | tak |
| `auth/logout/` | wylogowanie: koniec sesji webmaila i Home | zespół (git) | tak |
| `api/me/` | tożsamość zalogowanej osoby dla przeglądarki | zespół (git) | tak |
| `api/control/[...path]/` | przejście do tras płaszczyzny sterowania (`/v1/me/…`) dla zalogowanej osoby | zespół (git) | tak |
| `api/assistant/[task]/` | zadania asystenta Nexus (strumień do usługi `assistant`) | zespół (git) | tak |
| `api/render/` | oczyszczona wiadomość do ramki czytnika i do druku (ADR-0020) | zespół (git) | tak |
| `api/image-proxy/` | proxy zdalnych obrazów wiadomości (ADR-0020, ADR-0077) | zespół (git) | tak |
| `api/calendar-feed/` | kalendarz z adresu przez serwer aplikacji (ADR-0077) | zespół (git) | tak |
| `api/key-directory/` | klucze OpenPGP rozmówców z katalogów WKD (ADR-0098) | zespół (git) | tak |
| `api/booking/`, `api/booking/[slug]/` | strony rezerwacji: zarządzanie przez właściciela i terminy dla gościa (ADR-0061, ADR-0076) | zespół (git) | tak |
| `bff/jmap/[[...path]]/` | przejście do serwera poczty: sesja JMAP, wywołania, przesył, strumień zdarzeń | zespół (git) | tak |

## Sprzątanie

Zbędną trasę usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
