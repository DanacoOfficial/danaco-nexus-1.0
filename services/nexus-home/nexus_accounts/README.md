<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_accounts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pakiet nexus_accounts

## Cel

Program kont Nexus Home (plan wykonawczy Danaco Nexus 1.0, P1 krok 4; decyzje D4 i D5): konta klientów, logowanie, sesje, drugi składnik, dostawca OpenID Connect, logowanie SSO i SAML. Docelowo działa jako osobna usługa na koncie systemowym `danaco-nexus-auth` (UID 1070) z własną bazą `nexus_accounts`; Nexus Home zostaje programem planów, płatności i strony.

Pakiet nie importuje planów ani płatności (`nexus_home.platnosci`, `lejek`, `plany_reczne`, `przeniesienie_planow`, `zachowanie_danych`, `rodzina_firma`, `dostep`). Płatności rejestrują obsługę zdarzeń konta w `nexus_home.account_events`, gdy działają w tym samym procesie; plany i płatności czytają konta przez `nexus_home.account_directory`.

## Kto korzysta

- usługa programu kont: `uvicorn --factory nexus_accounts.app:create_app` (szablony jednostek `danaco-nexus-accounts*.service` — P1 krok 5),
- polecenie `nexus-accounts-cli` (`cli.py`): `konto pokaz|blokuj|odblokuj|mfa-wylacz <adres> [--powod …]`, `schemat --stan|--migruj|--sql`, `przenies-dane`; kody wyjścia 0 (powodzenie), 1 (odmowa czynności albo nieaktualny schemat), 2 (błąd użycia),
- aplikacja Nexus Home `nexus_home.api.app` (włącza trasy kont do czasu uruchomienia osobnej usługi),
- testy `services/nexus-api/tests/test_nexus_accounts.py`, `services/nexus-api/tests/test_accounts_database.py` i `services/nexus-api/tests/test_account_boundary.py`.

## Stan przeniesienia (porcje kroku 4)

| Porcja | Zakres | Stan |
|---|---|---|
| a | moduły kont i sesji, punkt wejścia ASGI i CLI | w pakiecie |
| b | OIDC, SSO, SAML, wylogowanie zaplecza | w pakiecie |
| c | drugi składnik, zgody, dziennik bezpieczeństwa, limity prób, captcha | w pakiecie |
| d | eksport danych, zdarzenia konta dla aplikacji, poczta systemowa kont | w pakiecie |
| e | własna baza `nexus_accounts`, rewizja początkowa Alembic, przeniesienie danych | wykonana w kodzie: konfiguracja `DANACO_NEXUS_1_ACCOUNTS_*` (`config.py`), podział tabel (`schema.py`), migracje (`migrations/`, rewizja `0001`), `nexus-accounts-cli schemat --stan\|--migruj\|--sql` i `przenies-dane` (`data_transfer.py`); wewnętrzne API między programami (część 2a: `directory.py`, `home_link.py`, `api/internal.py`, po stronie Home `service_auth.py`, `api/internal.py`, `account_directory.py`); moduły Home czytające konta przez wewnętrzne API (część 2b: sesja po ciasteczku, token dostępu, powierzenie, zgody zakupu, hasło — trasy `/internal/accounts-program/{sesja,token-dostepu,konta/<id>/…}`); usunięcie tabel kont z bazy `nexus_home` (część 2c: osobny łańcuch Alembic `nexus_home/migrations/account_tables`, `nexus_home/account_tables_removal.py`, `nexus-home-cli schemat --usun-tabele-kont\|--odtworz-tabele-kont`); poza kodem zostaje wdrożenie (`deploy/program-kont.md`) i przeniesienie pozostałych poleceń kont `nexus-home-cli` do `nexus-accounts-cli` |

Pakiet korzysta z modeli `nexus_home.models` (wspólny `Base`), `nexus_home.db` i mechaniki `nexus_home.migrations`; własne są konfiguracja (`DANACO_NEXUS_1_ACCOUNTS_*`, pola jak w `nexus_home.config.Settings`), baza `nexus_accounts` i jej rewizje. Dopóki program kont nie ma wewnętrznego API do Nexus Home, usługą etapów pozostaje `nexus_home.api.app` (wszystkie trasy, baza `nexus_home`); `nexus_accounts.app` bez Home nie kończy subskrypcji przy usunięciu konta i nie zapisuje zdarzeń lejka.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `accounts.py` | rejestracja, logowanie, sesje, profil, hasło, odzyskiwanie i usunięcie konta (dawniej `nexus_home/konta.py`) | zespół (git) | tak |
| `admin.py` | czynności administratora na kontach: pokaz, blokada, odblokowanie, zdjęcie drugiego składnika (dawniej `nexus_home/administracja_kont.py`) | zespół (git) | tak |
| `attempt_limits.py` | trwałe limity nieudanych prób logowania, odzyskiwania hasła i kodów (dawniej `nexus_home/limity_prob.py`) | zespół (git) | tak |
| `captcha.py` | kontrola Cloudflare Turnstile przy zakładaniu konta (dawniej `nexus_home/captcha.py`) | zespół (git) | tak |
| `consents.py` | zapis zgód konta z wersjami dokumentów, w tym warunków usługi z umowami powierzenia przy rejestracji (dawniej `nexus_home/zgody.py`) | zespół (git) | tak |
| `login_events.py` | zdarzenia logowania i drugiego składnika zapisywane w dzienniku bezpieczeństwa (dawniej `nexus_home/zdarzenia_logowania.py`) | zespół (git) | tak |
| `security_log.py` | zapis i odczyt dziennika bezpieczeństwa konta (180 dni) (dawniej `nexus_home/dziennik_bezpieczenstwa.py`) | zespół (git) | tak |
| `two_factor/` | drugi składnik logowania: aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu (dawniej `nexus_home/dwuetapowe/`; opis w `two_factor/README.md`) | zespół (git) | tak |
| `account_apps.py` | wykaz aplikacji platformy i ich stan w panelu konta (dawniej `nexus_home/aplikacje_konta.py`) | zespół (git) | tak |
| `account_migration.py` | przeniesienie kont z bazy Nexusa do bazy Nexus Home (dawniej `nexus_home/przeniesienie_kont.py`) | zespół (git) | tak |
| `app_events.py` | kolejka zdarzeń konta do Nexusa, Sync i Mail z ponowieniami (dawniej `nexus_home/zdarzenia_aplikacji.py`) | zespół (git) | tak |
| `data_export.py` | eksport danych konta w JSON (RODO art. 20) (dawniej `nexus_home/eksport_danych.py`) | zespół (git) | tak |
| `mail/` | poczta systemowa kont: kolejka, szablony, wysyłka SMTP (dawniej `nexus_home/poczta/`; opis w `mail/README.md`) | zespół (git) | tak |
| `mailboxes.py` | adres konta jako skrzynka Nexus Mail: nazwa, dostępność, rezerwacja, założenie konta ze skrzynką (dawniej `nexus_home/skrzynki_kont.py`) | zespół (git) | tak |
| `starter_accounts.py` | konta startowe wydania z listy etapu (`nexus-home-cli konta-startowe`) (dawniej `nexus_home/konta_startowe.py`) | zespół (git) | tak |
| `sync_deletion.py` | kolejka usunięć danych kont w serwerze Sync Nexus One (dawniej `nexus_home/sync_usuwanie.py`) | zespół (git) | tak |
| `app.py` | aplikacja FastAPI programu kont: trasy kont, sesji, drugiego składnika, OIDC, SSO, SAML; pętle poczty systemowej, usunięć Sync, wylogowania zaplecza i zdarzeń konta | zespół (git) | tak |
| `backchannel_logout.py` | wylogowanie jednokrotne wywołaniem zwrotnym klientów OIDC (dawniej `nexus_home/wylogowanie_zaplecza.py`) | zespół (git) | tak |
| `browser_sessions.py` | lista i zakończenie sesji konta w przeglądarkach (dawniej `nexus_home/sesje_przegladarki.py`) | zespół (git) | tak |
| `cli.py` | polecenie `nexus-accounts-cli` | zespół (git) | tak |
| `config.py` | konfiguracja ze zmiennych `DANACO_NEXUS_1_ACCOUNTS_*` (baza `nexus_accounts`, źródło przeniesienia `DANACO_NEXUS_1_ACCOUNTS_HOME_DATABASE_URL`) | zespół (git) | tak |
| `directory.py` | katalog kont dla planów i płatności na bazie programu kont (konto, adres, liczba kont, usunięcie, wiadomość, zdarzenie dla aplikacji); w osobnych programach Home woła go przez `api/internal.py` |
| `home_link.py` | obsługi `nexus_home.account_events` wołające Nexus Home (`/internal/home/…`), gdy program kont działa osobno (`DANACO_NEXUS_1_ACCOUNTS_HOME_URL` i klucz wewnętrznego API) |
| `data_transfer.py` | jednorazowe przeniesienie tabel kont z bazy `nexus_home` do pustej bazy `nexus_accounts` | zespół (git) | tak |
| `migrations/` | migracje Alembic bazy programu kont: `env.py`, `script.py.mako`, rewizje `versions/` (`0001_initial_accounts.py`) | zespół (git) | tak |
| `schema.py` | podział tabel: `ACCOUNT_TABLES` (baza programu kont), `HOME_TABLES` (baza Nexus Home), metadane tabel kont | zespół (git) | tak |
| `oidc/` | dostawca OpenID Connect: klienci, klucze ES256, oświadczenia tożsamości, kody, rodziny tokenów (dawniej `nexus_home/oidc/`; opis w `oidc/README.md`) | zespół (git) | tak |
| `saml.py` | konfiguracja dostawcy tożsamości SAML organizacji i metadane usługodawcy (dawniej `nexus_home/saml.py`) | zespół (git) | tak |
| `sso.py` | logowanie kontem Google lub Microsoft (OpenID Connect z PKCE) (dawniej `nexus_home/sso.py`) | zespół (git) | tak |
| `api/__init__.py` | znacznik pakietu tras | zespół (git) | tak |
| `api/account.py` | `/api/account/*`: rejestracja, dostępność adresu, logowanie, profil, hasło, adres, usunięcie, eksport, kontakt (dawniej `nexus_home/api/account.py`) | zespół (git) | tak |
| `api/oidc.py` | dostawca OIDC: `/.well-known/*`, `/oauth/*` (dawniej `nexus_home/api/oidc.py`) | zespół (git) | tak |
| `api/saml.py` | SAML organizacji: konfiguracja i metadane (dawniej `nexus_home/api/saml.py`) | zespół (git) | tak |
| `api/sso.py` | `/api/account/sso/*`: logowanie Google i Microsoft (dawniej `nexus_home/api/sso.py`) | zespół (git) | tak |
| `api/auth.py` | Argon2, skróty tokenów, adres IP klienta, ochrona przed żądaniami z obcych witryn, limity prób (dawniej `nexus_home/api/auth.py`) | zespół (git) | tak |
| `api/two_factor.py` | `/api/account/mfa/*`: aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu (dawniej `nexus_home/api/dwuetapowe.py`) | zespół (git) | tak |
| `api/internal.py` | `/internal/accounts-program/*`: wewnętrzne API dla Nexus Home z podpisem kluczem usługi (`nexus_home.service_auth`) |
| `api/sessions.py` | lista i zakończenie sesji, dziennik bezpieczeństwa (dawniej `nexus_home/api/sessions.py`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w repozytorium `nexus-home`. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w tym wykazie; katalogi `__pycache__` ignoruje `.gitignore`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
