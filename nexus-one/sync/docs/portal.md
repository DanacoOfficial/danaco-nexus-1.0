# Portal Nexus Account

Portal (`apps/portal`) jest jedyną webową powierzchnią konta. Działa pod tym samym originem co API
(ingress kieruje `/v1`, `/.well-known`, `/oauth2` do API, resztę do statycznego portalu), dzięki
czemu ciasteczko sesji `__Host-nx_rt` jest pierwszej strony i nie wymaga CORS.

## Sesja w przeglądarce

| Element                    | Miejsce                                           | Uzasadnienie                                                                                  |
| -------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Access token (JWT, 15 min) | pamięć karty (`createApi`)                        | niedostępny dla skryptów po przeładowaniu i dla innych kart; XSS nie wykrada trwałego sekretu |
| Refresh token              | ciasteczko `HttpOnly; Secure; SameSite=Strict`    | przeżywa przeładowanie; niewidoczny dla JavaScriptu                                           |
| Token CSRF                 | pamięć; po przeładowaniu z `GET /v1/auth/session` | wymagany przy `refresh` i `logout` (ADR-0015)                                                 |

Odpowiedź 401 na żądanie poza `/v1/auth/*` wywołuje jedno wspólne odświeżenie i ponowienie
żądania; nieudane odświeżenie kończy sesję w portalu.

## Widoki

| Ścieżka                                                             | Zawartość                                                                                  | Stany                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `/signin`                                                           | hasło, klucz dostępu, dostawcy OIDC/GitHub, wykrywanie SSO po domenie e-mail               | błąd z API lub z przekierowania (`?error=`)                            |
| `/signin/mfa`                                                       | kod TOTP, kod zapasowy, klucz dostępu — wg `methods` z API                                 | błąd kodu, wygaśnięcie wyzwania                                        |
| `/register`, `/verify-email`, `/forgot-password`, `/reset-password` | zakładanie konta i odzyskiwanie dostępu                                                    | błędy pól (JSON Pointer), link nieważny                                |
| `/`                                                                 | profil, zdjęcie, język, ponowne wysłanie potwierdzenia                                     | zapis, błędy walidacji                                                 |
| `/security`                                                         | hasło, aplikacja uwierzytelniająca z kodami zapasowymi, klucze dostępu, połączeni dostawcy | pusty, ładowanie, błąd z ponowieniem, wymóg ponownego uwierzytelnienia |
| `/sessions`                                                         | aktywne sesje, urządzenia przeglądarki                                                     | bieżąca sesja oznaczona, brak urządzeń                                 |
| `/subscription`                                                     | plan, limity, zakup i zarządzanie u dostawcy płatności                                     | brak dostawcy płatności, wynik płatności                               |
| `/privacy`                                                          | eksport danych (RODO art. 20), usunięcie konta z okresem karencji 14 dni (art. 17)         | zaplanowane usunięcie z możliwością anulowania                         |
| `/organizations`                                                    | organizacje, weryfikacja domeny rekordem TXT, konfiguracja SSO (OIDC, SAML 2.0)            | brak organizacji, domena niezweryfikowana, rola członka bez akcji      |
| `/activity`                                                         | dziennik zdarzeń bezpieczeństwa ze stronicowaniem                                          | brak zdarzeń                                                           |

Każdy widok: tytuł `h1` otrzymuje fokus po nawigacji, sekcje są regionami z nazwą, formularze
walidują po stronie API (błędy pól przy polach), komunikaty błędów pochodzą z kodów Problem
Details tłumaczonych w `src/i18n.tsx` (pl, en). Motyw wynika z `prefers-color-scheme`
(tokeny Nexus Design System); komponenty pochodzą z `@nexus/react`.

## Testy

- `test/*.test.ts(x)` — komponenty i przepływy w Chromium (Vitest browser mode) na atrapie API
  zgodnej z kontraktem; wchodzą do progu pokrycia 95%.
- `e2e/account.spec.ts` — Playwright na prawdziwym stosie (`e2e/stack.ts`): rejestracja, link
  z e-maila, logowanie, włączenie TOTP, logowanie z drugim składnikiem, sesje, aktywność oraz
  audyt axe (zero naruszeń `serious` i `critical`) na każdym odwiedzonym widoku.
