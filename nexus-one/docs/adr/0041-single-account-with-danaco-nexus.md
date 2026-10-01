# ADR-0041: Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl

- Status: zaakceptowana 2026-10-01 (chmura: wariant A w wersji „przez API Nexusa”)
- Data: 2026-09-30

## Kontekst
Właściciel (ADR-0040 pkt 6): Nexus One zakłada konta tak samo jak Danaco Nexus i klient ma jedno
konto dla usług powiązanych. Stan Danaco Nexus na `danaco-nexus` (sprawdzony 30.09):
- konta klientów: tabela `PortalUser` (e-mail, hasło, plan, potwierdzenie e-mail) w aplikacji
  FastAPI `danaco-nexus-api` (`127.0.0.1:8930`, `danaco-nexus.pl` i `app.danaco-nexus.pl`),
  rejestracja `POST /konto/rejestracja`, sesja w ciasteczku `nexus_session` na domenie nadrzędnej;
- chmura osobista: Nextcloud na FrankenPHP (`cloud.danaco-nexus.pl`, `127.0.0.1:8940`); konto
  z planem obejmującym synchronizację dostaje konto Nextcloud `nexus-<id>` z limitem planu,
  logowanie jednokrotne przez `forward_auth` Caddy (`/api/auth/sso`, nagłówek użytkownika);
- bez MFA i passkeys; usługi jako jednostki systemd, wspólne PostgreSQL (5433) i Valkey.
Nexus One Account (NestJS) ma dziś własną bazę kont, OAuth 2.1/Gaia dla przeglądarki, Sync,
MFA, passkeys i rodzinę; Nexus One Cloud — własny magazyn S3 z szyfrowaniem segmentowym.

## Proponowana decyzja
1. **Źródło kont: Danaco Nexus (`PortalUser`).** Rejestracja i hasło tylko w Nexusie. Nexus One
   Account przestaje przechowywać hasła; wiąże swoje dane (urządzenia, MFA, passkeys, Sync,
   rodzina) z identyfikatorem konta Nexusa. Logowanie przeglądarki (PKCE, Gaia) przechodzi przez
   sesję Nexusa: Account sprawdza ją wewnętrznym wywołaniem do `danaco-nexus-api`.
   Plan „tylko Nexus One” to nowy plan w Nexusie z ograniczonym zakresem.
2. **Adresy:** `danaco-nexus.pl` (konto i logowanie), `sync.danaco-nexus.pl`,
   `assistant.danaco-nexus.pl` (API asystenta), `update.danaco-nexus.pl` (aktualizacje
   i repozytoria apt/yum), `cloud.danaco-nexus.pl` (chmura). Przełączniki ADR-0034 bez zmian,
   zmieniają się wartości domyślne w konfiguracji Gaia/usług.
3. **Chmura — do decyzji właściciela:**
   - (A, rekomendowane) panel Cloud przeglądarki korzysta z Nextcloud użytkownika
     (`cloud.danaco-nexus.pl`, WebDAV); własny magazyn Nexus One Cloud jest wycofywany,
     a jego funkcje (linki z edycją, skan ClamAV) przechodzą na Nextcloud albo odpadają;
   - (B) Nexus One Cloud zostaje jako osobny magazyn, tylko pod adresem w domenie Nexusa.
4. **Uruchomienie:** jednostki `danaco-nexus-one-*.service` (Account, Sync, Assistant, serwer
   aktualizacji; Cloud zależnie od pkt 3) jak `danaco-nexus-api`, pliki witryn Caddy
   w `/etc/caddy/witryny/`, bazy w klastrze `danaco-nexus-postgres`, Valkey wspólny.

## Konsekwencje
- Zmiana w repozytorium Danaco Nexus (plan „Nexus One”, wewnętrzny endpoint weryfikacji sesji)
  — inny projekt; wymaga uzgodnienia z jego sesją.
- Testy E2E F14 (rejestracja → MFA → Sync) przechodzą na rejestrację w Nexusie.
- Nowe poddomeny wymagają zgody Operatora (README Caddy).

## Decyzja właściciela (2026-10-01)
„Ma być spójne z tym, co użytkownik ma w Nexus — nie żadna osobna chmura ani osobne konto, tylko
to samo.” Wynika z tego:
- Konto: wyłącznie konto Danaco Nexus (pkt 1).
- Chmura: pliki użytkownika z Nexusa. Przeglądarka nie łączy się z Nextcloud bezpośrednio, tylko
  przez API plików Nexusa (`/api/cloud/*`: lista, szukaj, pobierz, przesyłanie, wersje, kosz,
  udostępnienia) — to samo API i ta sama przestrzeń konta co moduł Pliki w Nexusie, niezależnie od
  tego, czy plan ma własne konto Nextcloud, czy folder `/Konta/<id>` konta technicznego.
  Uwierzytelnienie przeglądarki: token urządzenia Nexusa (`DeviceToken`, nagłówek Bearer).
- Usługa Nexus One Cloud (`nexus-cloud`: własny magazyn S3, tus, ClamAV) jest wycofywana; panel
  Cloud, „Zapisz w Cloud”, kopia profilu, tryb „Szukaj w plikach” i karta „Ostatnie w Cloud” na
  nowej karcie przechodzą na API Nexusa. Pliki edytuje się bezpośrednio w chmurze Nexusa;
  udostępnianie osobom z zewnątrz (także z prawem edycji, ADR-0037) idzie przez udostępnienia Nexusa.

