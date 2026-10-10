# ADR-0043: Nexus One jako część pakietu połączonych aplikacji Nexus

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
Właściciel (1.10.2026): „Ma być tym samym asystentem. Użytkownik, zakładając konto Nexus (tak jak
robi to m.in. Microsoft), ma wszystkie aplikacje spięte w ramach połączonego pakietu — ta sama
chmura, ten sam asystent; każda aplikacja łączy się i przenika z pozostałymi aplikacjami Nexus.
To ma być zespół naczyń połączonych.” Uzupełnia ADR-0041 (jedno konto, pliki przez API Nexusa).

Danaco Nexus (sprawdzone 1.10) udostępnia: konta i sesje (`/api/auth`, `/api/portal/konto`),
tokeny urządzeń (`/api/urzadzenia`, `DeviceToken`), pliki (`/api/cloud`), rozmowy z asystentem
(`/api/conversations`, wiadomość → przebieg `/api/runs/{id}/events` w SSE), kalendarz, pocztę,
badania i szybkie akcje rozszerzenia przeglądarki (`/api/rozszerzenie`).

## Decyzja
Nexus One nie ma własnych odpowiedników usług, które ma Nexus; jest kolejnym klientem tych samych
usług, jak aplikacja Nexus na telefonie czy rozszerzenie przeglądarki.
- **Asystent:** pole rozmowy na nowej karcie i panel asystenta korzystają z rozmów Nexusa — ta sama
  historia, te same modele, narzędzia i wiedza konta. Rozmowa zaczęta w przeglądarce jest widoczna
  w Nexusie i odwrotnie. Zadania na stronie (streszczenie, tłumaczenie, wyjaśnienie) idą jako
  wiadomości do rozmowy Nexusa z treścią strony.
- **Bez trybu lokalnego, z incognito** (właściciel 1.10): Nexus jest aplikacją chmurową — wszystko
  zapisuje się na serwerze. Tryb lokalny (Ollama na urządzeniu) zostaje usunięty z przeglądarki.
  Rozmowy, które mają się nie zapisywać, prowadzi się w trybie incognito: rozmowa bez zapisu historii
  na serwerze. Okno incognito przeglądarki używa go zawsze; w zwykłym oknie użytkownik włącza go
  przełącznikiem przy polu rozmowy. Nexus nie ma dziś rozmów incognito — do dodania w Nexusie
  (dla wszystkich aplikacji pakietu, nie tylko przeglądarki).
- **Pliki:** API plików Nexusa (ADR-0041).
- **Konto:** konto Nexusa; przeglądarka dostaje token urządzenia Nexusa.
- **Zostaje po stronie Nexus One** tylko to, czego Nexus nie ma, bo wynika z protokołów Chromium:
  serwer Sync (zakładki, hasła, karty — protokół Chromium Sync), endpointy OAuth/Gaia, przez które
  Chromium loguje profil, serwer aktualizacji przeglądarki. Wszystkie trzy uwierzytelniają kontem
  Nexusa i nie przechowują haseł.
- **Wycofane usługi:** `nexus-cloud` (magazyn plików) i `nexus-copilot` (brama modeli, rozmowy).
  `nexus-account` zostaje zredukowany do Sync, OAuth/Gaia dla Chromium i powiązania danych
  przeglądarki (urządzenia, rodzina, MFA/passkeys — o ile Nexus ich nie przejmie) z kontem Nexusa.
- **Przenikanie:** linki i akcje między aplikacjami — z przeglądarki „otwórz w Nexusie”, „dodaj do
  kalendarza”, „zapisz w plikach”; z Nexusa „otwórz w Nexus One”. Lista akcji — w projekcie
  integracji z zespołem Danaco Nexus.

## Konsekwencje
- Prace wymagają zmian w repozytorium Danaco Nexus (plan „Nexus One”, weryfikacja tokenu urządzenia
  dla usług przeglądarki, CORS dla originów WebUI przeglądarki, ewentualnie edycja przez link) —
  inny projekt; zmiany uzgadniane z właścicielem i sesją Nexusa.
- Bramki F6/F7 (Cloud, Copilot) przestają dotyczyć własnych usług; testy E2E F14 przechodzą na
  usługi Nexusa (środowisko testowe: przedsionek `test.danaco-nexus.pl`).
- ADR-0022 (wspólny service-kit), ADR-0024, ADR-0025, ADR-0037 — do oznaczenia jako zastąpione po
  przeniesieniu funkcji.

## Uzupełnienie 2026-10-01 — kontrakt z Nexusem już istnieje
Sesja Danaco Nexus odpowiedziała, że logowanie przeglądarki jest uzgodnione z obszarem
`/danaco/nexus-one1` i zbudowane w PR DanacoGroup/danaco-nexus#54 (gałąź `nexus-one/e1-oidc`,
kontrakt `docs/integracje/nexus-one.md` w repozytorium Nexusa): Nexus jest dostawcą OIDC (PKCE,
access token JWT ES256 15 min, JWKS — Sync i serwer aktualizacji weryfikują tokeny bez endpointu),
klient `nexus-one-desktop`, zakresy `nexus.assistant`, `nexus.cloud`, `nexus.sync`, uprawnienia
`GET /api/nexus-one/uprawnienia`, rozmowy z kontekstem strony (`kontekst_strony`), `zrodlo: "nexus-one"`.
W przeglądarce działają tylko aktywne plany płatne (decyzja właściciela z 30.09; próbne i gość → 402)
— punkt „plan tylko Nexus One” z ADR-0041 odpada. Ten obszar nie buduje drugiego mechanizmu; podział
prac między `/danaco/nexus-one1` i `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus-one` — do decyzji właściciela.


## Uzupełnienie 2026-10-01 — nazwa asystenta
Panel boczny i teksty nazywają asystenta „Asystent Nexus” (en „Nexus Assistant”), a w rozmowie
„Nexus” — jak na nowej karcie („Zapytaj Nexus”). Nazwa „Nexus Copilot” (ADR-0009, tylko zasoby
tekstowe) wypada: to ten sam asystent co w aplikacji Nexus. Identyfikatory w kodzie bez zmian
(`assistant`).
