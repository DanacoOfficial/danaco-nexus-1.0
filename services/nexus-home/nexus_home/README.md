<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/nexus_home/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Pakiet nexus_home

## Cel

Kod usługi Nexus Home: konta i logowanie, dostawca OpenID Connect dla aplikacji platformy, plany i płatności Stripe, kredyty, poczta systemowa kont oraz zdarzenia konta wysyłane do aplikacji. Moduły w tym katalogu to logika dziedziny; trasy HTTP leżą w `api/`, tabele w `models/`. Program kont przenosi się do pakietu `services/nexus-api/nexus_accounts` porcjami (plan wykonawczy, P1 krok 4): moduły kont i sesji (`accounts.py`, `browser_sessions.py`, `admin.py`, `api/account.py`, `api/sessions.py`, `api/auth.py`) oraz OIDC, SSO i SAML (`oidc/`, `sso.py`, `saml.py`, `backchannel_logout.py`, `api/oidc.py`, `api/sso.py`, `api/saml.py`) oraz drugi składnik, zgody, dziennik bezpieczeństwa, limity prób i captcha (`two_factor/`, `api/two_factor.py`, `consents.py`, `security_log.py`, `login_events.py`, `attempt_limits.py`, `captcha.py`) oraz eksport danych, zdarzenia konta dla aplikacji, usunięcia w Sync, skrzynki, konta startowe i poczta systemowa (`data_export.py`, `app_events.py`, `sync_deletion.py`, `mailboxes.py`, `account_apps.py`, `starter_accounts.py`, `account_migration.py`, `mail/`) są już tam; aplikacja `api.app` Nexus Home nadal włącza ich trasy, dopóki program kont nie działa jako osobna usługa.

## Kto korzysta

Usługa `danaco-nexus-home` (uruchamia `api.app`), polecenie `nexus-home-cli` (`cli.py`, wywoływane przez `tools/nexus-home/nexus-home-cli.sh`) oraz testy z `services/nexus-api/tests/`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `__init__.py` | znacznik pakietu | zespół (git) | tak |
| `api/` | trasy HTTP | zespół (git) | tak |
| `models/` | tabele bazy danych | zespół (git) | tak |
| `payments/` | plany, subskrypcje, faktury, kredyty i zdarzenia Stripe | zespół (git) | tak |
| `account_directory.py` | interfejs kont dla planów, płatności i tras Home: dane konta (identyfikator, adres, nazwa, dane nabywcy), sesja konta po ciasteczku (`wymagaj_konta`), token dostępu, akceptacja powierzenia, zgody zakupu, hasło z limitem prób, wiadomość do konta, zdarzenia dla aplikacji; plany, płatności, `dostep`, `aplikacje` i trasy `api/{platnosci,rodzina_firma,administracja,dostep}` nie importują modułów kont | zespół (git) | tak |
| `account_events.py` | interfejs zdarzeń konta: obsługi rejestrowane przez płatności (usunięcie, aktywacja, rejestracja, eksport, profil, podsumowanie administratora, plany startowe, organizacja konta) | zespół (git) | tak |
| `account_tables_removal.py` | usunięcie tabel kont z bazy Home po przeniesieniu do programu kont: kontrola zgodności liczby wierszy z bazą programu kont, osobny łańcuch Alembic `migrations/account_tables` (tabela rewizji `alembic_version_tabele_kont`, poza hakiem wydania), odtworzenie pustych tabel; polecenie `nexus-home-cli schemat --usun-tabele-kont\|--odtworz-tabele-kont` | zespół (git) | tak |
| `app_keys.py` | klucze serwerów aplikacji (`nxa_…`): rozpoznanie aplikacji po kluczu; wspólne dla programu kont i Nexus Home | zespół (git) | tak |
| `service_auth.py` | wewnętrzne API Home ↔ program kont: podpis HMAC-SHA256 kluczem usługi (`internal_key_file`), zależność tras `/internal/…`, klient z podpisem |
| `admin_actions.py` | wspólne elementy czynności administratora: wykonawca, wpis w `administracja_czynnosci`, błąd czynności | zespół (git) | tak |
| `aplikacje.py` | usługi dla serwerów aplikacji (klucz aplikacji): rozliczenie konta, kredyty, wiadomość o wyczerpanym dostępie | zespół (git) | tak |
| `cli.py` | polecenia `nexus-home-cli` | zespół (git) | tak |
| `config.py` | konfiguracja ze zmiennych `DANACO_NEXUS_1_HOME_*` | zespół (git) | tak |
| `db.py` | dostęp do bazy (SQLAlchemy, asyncio), tworzenie tabel i kolumn | zespół (git) | tak |
| `documents.py` | wersje regulaminu i polityki prywatności zapisywane przy zgodzie | zespół (git) | tak |
| `documents_versions.json` | wersje dokumentów z `deploy/documents/content.json` | generator dokumentów | tak |
| `dostep.py` | odpowiedź na pytanie aplikacji, kto to jest i czy ma dostęp | zespół (git) | tak |
| `message_format.py` | formatowanie wiadomości (daty, kwoty w czasie polskim) i kody wiadomości planów i płatności; czyste funkcje wspólne z pocztą programu kont | zespół (git) | tak |
| `logging_setup.py` | dziennik zdarzeń: konsola i plik z rotacją, bez pełnych adresów e-mail | zespół (git) | tak |
| `plans_manual.py` | plany nadawane ręcznie (`bez_limitu`, `pro_goscinny`): nadanie (`nexus-home-cli konto plan`, konta startowe) i przydziały kredytów | zespół (git) | tak |
| `lejek.py` | zdarzenia lejka (rejestracja, aktywacja, zakup, zmiana planu, rezygnacja, koniec planu) i zestawienie dla administracji | zespół (git) | tak |
| `move_plans.py` | przejście bazy na plany z 07.10.2026 | zespół (git) | tak |
| `rodzina_firma.py` | wywołania Nexusa (rodziny, organizacje) i serwera Sync w imieniu zalogowanego konta | zespół (git) | tak |
| `behavior_data.py` | 30 dni zachowania danych po braku opłaty i zdarzenie o danych ponad plan bezpłatny | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia; katalogi `__pycache__` ignoruje `.gitignore`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
