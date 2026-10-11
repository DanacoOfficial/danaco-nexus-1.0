---
status: superseded by ADR-0051 (2026-10-07)
date: 2026-09-30
decision-makers: Nexus One Engineering
refines: ADR-0004, ADR-0015
---

# ADR-0023. Portale na wspólnym originie i tokeny usług wydawane przez Account

## Kontekst i problem

Portale Cloud i Copilot (osobne SPA w repozytoriach usług, ADR-0004) wywołują API z
`aud=cloud` i `aud=assistant`. Sesja portalu to ciasteczko refresh `__Host-nx_rt` Account
(`SameSite=Strict`, ADR-0015) — dostępne tylko na originie Account. Trzeba ustalić, jak portal
usługi uzyskuje token dla swojego API bez przechowywania długotrwałych sekretów w przeglądarce.

## Rozważane warianty

| Kryterium | A. Osobne originy + OAuth PKCE dla każdego portalu | B. Wspólny origin portali + wymiana tokenu w Account | C. Jedno SPA dla wszystkich portali |
|---|---|---|---|
| Długotrwały sekret w JS | refresh token w pamięci lub storage każdego portalu | brak — ciasteczko HttpOnly, tokeny 10 min w pamięci | brak |
| Jedno logowanie dla wszystkich portali | wymaga przekierowań przy każdym wejściu | tak (wspólne ciasteczko) | tak |
| Niezależne wdrażanie portali | tak | tak (osobne katalogi statyczne) | nie |
| Zgodność ze strukturą repozytoriów (portal w repozytorium usługi) | tak | tak | nie |

## Decyzja

Wariant B.

1. Portale są serwowane z jednego originu `https://my.<domena>`: Account pod `/`, Cloud pod
   `/cloud/`, Copilot pod `/assistant/` (ingress Nginx, osobne katalogi statyczne i obrazy).
   Na tym samym originie ingress udostępnia API: Account pod `/v1`, `/oauth2`, `/.well-known`,
   Cloud pod `/cloud-api/`, asystenta pod `/assistant-api/` (prefiks usuwany przed przekazaniem).
   Portale nie potrzebują więc CORS; przeglądarka Nexus One używa originów usług
   (`cloud.<domena>`, `assistant.<domena>`), a linki generowane przez API (udostępnienia,
   pobrania) wskazują `PUBLIC_ORIGIN` usługi.
2. Account udostępnia `POST /v1/auth/service-token` (token portalu `aud=account` w nagłówku
   `Authorization`) z ciałem `{ "audience": "cloud" | "assistant" }` i zwraca token dostępu
   tej samej sesji (`sid`, `amr`, `plan`) z `aud` usługi i zakresem `nexus.cloud` lub
   `nexus.assistant`, ważny 10 minut. Unieważnienie sesji unieważnia także te tokeny (lista
   odwołań w Valkey, ADR-0015).
3. Przeglądarka Nexus One uzyskuje tokeny usług standardowo: odświeżenie OAuth z zakresem
   `nexus.cloud` / `nexus.assistant` (ADR-0019).

## Konsekwencje

- Dobre: jedno logowanie, brak refresh tokenów w JavaScript, API usług weryfikują wyłącznie JWT.
- Dobre: portal usługi potrzebuje tylko klienta sesji Account (odtworzenie sesji + wymiana tokenu).
- Złe: portale dzielą origin, więc XSS w jednym dotyczy wszystkich — łagodzone ścisłym CSP z nonce
  (F10) i wspólnymi komponentami bez `dangerouslySetInnerHTML`.

## Uzupełnienie 2026-09-30: logowanie przeglądarki na originie portalu

Ciasteczko sesji portalu (`__Host-nx_rt`) istnieje tylko na originie portalu, więc żądanie
autoryzacji przeglądarki (`/oauth2/authorize`) musi trafiać tam, a nie na origin Account — inaczej
zalogowany użytkownik nie byłby rozpoznany, a po logowaniu portal nie miałby dokąd wrócić (SPA nie
obsługuje ścieżek API). Decyzja:
- brama portali (`my.<domena>`, compose `portal`) przekazuje `= /oauth2/authorize` do Account API;
- przeglądarka buduje adres autoryzacji na originie portalu, kod odbiera i wymienia na originie
  Account (`redirect_uri` = `PUBLIC_ORIGIN/browser-signin/complete`, przechwytywany przez kartę);
- portal po zalogowaniu ładuje `next` zaczynające się od `/oauth2/` pełną nawigacją.
Korekta: CSP portali jest stała, bez nonce (portale są statyczne) — `technical-architecture.md` 4.3a.
