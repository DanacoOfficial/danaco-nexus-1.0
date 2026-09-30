# ADR-0034: Przełączniki adresów usług Nexus w czasie uruchomienia

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
Adresy usług (Account, Sync, portale, API Cloud i asystenta) są wkompilowane argumentami GN
(`nexus_services.gni`, ADR-0019). Upstream `--gaia-config` i `--sync-url` nadpisują tylko stos
tożsamości i Sync, a nie logowanie PKCE Nexus, panele WebUI ani ich CSP. Kroki F14 w przeglądarce
(logowanie, Sync, panele Cloud i asystenta na lokalnym stosie) wymagałyby osobnej pełnej budowy
Chromium z adresami `localhost` tylko po to, żeby zmienić pięć napisów.

## Decyzja
- `//nexus/services:service_endpoints` zwraca adresy usług: wartości GN z nałożonymi
  przełącznikami `--nexus-account-origin`, `--nexus-sync-url`, `--nexus-portal-origin`,
  `--nexus-assistant-api`, `--nexus-cloud-api`.
- Przyjmowany jest tylko adres `https://…` albo `http://` hosta pętli zwrotnej (`localhost`,
  `127.0.0.1`, `[::1]`); inna wartość jest pomijana z błędem w logu. Pomyłka w przełączniku nie
  wyśle więc tokenów otwartym tekstem do zdalnego hosta.
- Z adresów korzysta wbudowana konfiguracja Gaia (więc `--nexus-account-origin` i
  `--nexus-sync-url` przestawiają też stos tożsamości i Sync), logowanie PKCE, konfiguracja
  paneli (`ServiceConfig`) i `connect-src` ich CSP.

## Konsekwencje
- Jedna binarka testowa obsługuje stos lokalny i produkcyjny; F14 w przeglądarce bez dodatkowej
  budowy.
- Przełączniki są dostępne także w wydaniach (jak upstream `--gaia-config`). Kto może zmienić
  wiersz poleceń przeglądarki, ma już dostęp do profilu użytkownika, więc nie powstaje nowa
  granica zaufania; wpis w modelu zagrożeń (`docs/security/threat-model.md`).
- Polityka przedsiębiorstwa może w przyszłości zablokować przełączniki w profilach biznesowych.
