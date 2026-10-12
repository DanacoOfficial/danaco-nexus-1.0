# ADR-0108: Rejestracja konta z aplikacji Mail to rejestracja w Nexus Home

- Status: przyjęta
- Data: 2026-10-12
- Dotyczy: `aplikacja/apps/web` (`/auth/register`, strona startowa), `aplikacja/apps/desktop`, `aplikacja/apps/mobile`, `aplikacja/packages/client-core/src/native-auth.ts`, `aplikacja/packages/domain/src/registration.ts`
- Powiązane: decyzje właściciela 33 i 34 (12.10.2026), ADR-0021 (serwer aplikacji, BFF), ADR-0031 (token poczty)

## Kontekst

Konto zaczyna się w Nexus Home: przy rejestracji powstaje konto z adresem `*@nexus.mail.pl`, które jest jednocześnie kontem
użytkownika i skrzynką (decyzja 33). Dotąd osoba bez skrzynki trafiała z webmaila do Account Center, żeby wybrać adres.

## Decyzja

1. Wejście „Utwórz konto Nexus” jest na ekranie startowym webmaila (strona dla niezalogowanych), desktopu i telefonu. Prowadzi
   do rejestracji w Nexus Home (`/zaloz-konto`), a nie do własnego formularza aplikacji.
2. Powrót do aplikacji: adres rejestracji niesie `next` z żądaniem logowania aplikacji (`/oauth/authorize?…`, ścieżka
   serwisu Home, więc przyjmuje ją `bezpieczny_adres`). Po rejestracji Home ma już sesję konta i kontynuuje to żądanie, więc
   aplikacja loguje się na nowe konto bez drugiego logowania. Adres składa `registrationUrl` (`domain`); za długie żądanie (ponad
   500 znaków, limit pola `next` w Home) nie jest ucinane: osoba trafia na samą stronę rejestracji i loguje się potem zwykłą drogą.
3. Webmail: trasa `/auth/register` zakłada transakcję logowania tak jak `/auth/login` (ten sam limit tempa, to samo ciasteczko
   `state`/PKCE) i przekierowuje na adres rejestracji. Desktop i telefon: `NativeAuth.prepare({ register: true })`.
4. Skrzynki nie zakłada się nigdzie w klientach. Konto bez skrzynki (409 przy wymianie tokenu, gdy skrzynka konta jeszcze
   powstaje) pokazuje „Przygotowujemy Twoją skrzynkę” z odświeżeniem zamiast przekierowania do Account Center.
   Kto i kiedy zakłada skrzynkę `@nexus.mail.pl` po stronie serwera, ustalają zespół serwera poczty i zespół Nexus Home (decyzja otwarta PL-020 z rejestru decyzji otwartych planu ukończenia).

## Skutki

- `ACCOUNT_CENTER_URL` w webmailu służy już tylko do ustawień skrzynki (adresy, aliasy, grupy).
- Home musi dopuszczać powrót do `/oauth/authorize` po rejestracji (robi to dla dowolnej ścieżki własnego serwisu).
- Rejestracja wymaga przeglądarki i połączenia; w aplikacjach natywnych otwiera się systemowa przeglądarka.
