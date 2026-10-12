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
| `proxy.ts` | przejście do serwera poczty (`/bff/jmap/…`) z własnym przedrostkiem pośrednika | zespół (git) | tak |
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

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Sekretów (klucz sesji, hasło Valkey) nie umieszcza się w kodzie ani w repozytorium.
