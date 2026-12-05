<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/nexus-home/tests/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy Nexus Home

## Cel

Testy pytest usługi Nexus Home.

## Kto korzysta

Zespół Nexus Home (programiści i agenci) oraz kontrola wydań Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `test_administration_accounts.py` | Administracja kontami: blokada, odblokowanie, plan bez limitów, podgląd, polecenia `konto` i `kontrola` | zespół (git) | tak |
| `test_app.py` | Konfiguracja, uruchomienie aplikacji (dzienniki) i polecenia schematu oraz kluczy | zespół (git) | tak |
| `test_aplikacje.py` | Usługi Home dla serwerów aplikacji: klient OIDC witryny Nexusa, rozliczenie i kredyty | zespół (git) | tak |
| `test_prices_stripe.py` | Ceny brutto w Stripe i przeniesienie subskrypcji z cen netto: tryb próbny, wykonanie, idempotencja, subskrypcje nietypowe i obce, dziennik, brak danych osobowych (atrapa Stripe) | zespół (git) | tak |
| `test_documents_platform.py` | Dokumenty platformy: strony `strona/*.html` są wynikiem generatora z `deploy/documents/content.json` | zespół (git) | tak |
| `test_access.py` | Pytanie aplikacji o konto: dostęp tokenem konta i kluczem aplikacji, klucze, roszczenie ``nexus_apps`` | zespół (git) | tak |
| `test_clients_mail.py` | Klienci Nexus Mail: adresy powrotu i wylogowania z konfiguracji etapu, zakres i odbiorca ``nexus-mail`` | zespół (git) | tak |
| `test_keys.py` | Klucze podpisu przeniesione z Nexusa: tokeny wydane przez Nexusa są ważne w Nexus Home | zespół (git) | tak |
| `test_messages_stripe.py` | Błędy Stripe w komunikatach dla klienta: bez treści wyjątku, klucza i komunikatów dla programisty | zespół (git) | tak |
| `test_accounts_database.py` | Baza programu kont: podział tabel, migracja pustej bazy do rewizji zgodnej z modelami (SQLite, PostgreSQL), przeniesienie danych z bazy Home, `nexus-accounts-cli schemat` i `przenies-dane` | zespół (git) | tak |
| `test_nexus_accounts.py` | Program kont `nexus_accounts`: trasy, brak planów i płatności w procesie, konto i sesja, `nexus-accounts-cli` | zespół (git) | tak |
| `test_konto.py` | Konta Nexus Home: rejestracja, logowanie, profil, hasło, limity prób i sesje | zespół (git) | tak |
| `test_account_data.py` | Konta: zgody przy rejestracji, plan w profilu, dane nabywcy, zmiana adresu e-mail, eksport danych, formularz kontaktowy i wykaz aplikacji | zespół (git) | tak |
| `test_kredyty.py` | Kredyty konta: księga, przydział z planu, obciążenie za pracę i zatrzymanie pustego konta | zespół (git) | tak |
| `test_two_step.py` | Drugi składnik: TOTP, kody zapasowe, klucze dostępu, trwałe limity prób, captcha, `prompt`/`max_age`/`acr`/`amr` | zespół (git) | tak |
| `test_log.py` | Sesje w przeglądarkach i dziennik bezpieczeństwa konta, blokada konta i wiadomości za przełącznikiem | zespół (git) | tak |
| `test_sso.py` | Logowanie Google i Microsoft: przebieg, powiązania, konta nowe i istniejące | zespół (git) | tak |
| `test_saml.py` | SAML organizacji: konfiguracja, metadane, wyłączony odbiór odpowiedzi | zespół (git) | tak |
| `test_wylogowanie_zaplecza.py` | Wylogowanie jednokrotne: tokeny, kolejka, ponowienia, polecenie kontroli | zespół (git) | tak |
| `test_funnel.py` | Lejek: zdarzenia rejestracji, aktywacji, zakupu, zmiany planu, rezygnacji i końca planu bez danych osoby, zestawienie w okresach, trasa administracji z listą administratorów, polecenie `lejek` | zespół (git) | tak |
| `test_margin.py` | Raport marży planów: parametry kosztu, zestawienie tygodniowe, polecenie `marza` | zespół (git) | tak |
| `test_signature.py` | Podpis webhooka Stripe: okno czasu, wiele podpisów, treść surowa | zespół (git) | tak |
| `test_oidc.py` | Dostawca OIDC Nexus Home: authorize z PKCE, token z rotacją, userinfo, revoke, end-session | zespół (git) | tak |
| `test_plan_owner.py` | Plan właściciela: bez limitów, ale poza cennikiem, Stripe i zakupem | zespół (git) | tak |
| `test_accounts_starter.py` | Konta startowe wydania i plan `pro_goscinny`: lista kont, hasła początkowe, wymuszona zmiana hasła | zespół (git) | tak |
| `test_account_nexus_mail.py` | Konto jako skrzynka Nexus Mail: rejestracja z adresem `@nexus.mail.pl`, natychmiastowe usunięcie, zdarzenia do aplikacji, zachowanie danych po braku opłaty | zespół (git) | tak |
| `test_payments.py` | Testy planów i płatności Nexus Home: cennik, zakup ze zgodami, dane nabywcy w Stripe, portal, kupony, faktury, webhook, wiadomości o planie i płatnościach oraz limity planów | zespół (git) | tak |
| `test_payments_race.py` | Wyścig zapisu subskrypcji (V15): równoległy webhook i powrót z kasy albo dwa webhooki naraz | zespół (git) | tak |
| `test_mail.py` | Poczta systemowa kont: wysyłka przez lokalny serwer SMTP (aiosmtpd, TLS), kolejka, szablony i API | zespół (git) | tak |
| `test_move_accounts.py` | Przeniesienie kont z bazy Nexusa do bazy Nexus Home (SQLite i PostgreSQL) | zespół (git) | tak |
| `test_move_plans.py` | Przejście bazy na plany platformy z 07.10.2026: ``nexus-home-cli plany-platformy`` | zespół (git) | tak |
| `test_family_company.py` | Panel konta: rodzina, organizacja i dane Sync (Home jako proxy do Nexusa i Sync, atrapy usług) | zespół (git) | tak |
| `test_deletion_sync.py` | Usuwanie danych Sync Nexus One po usunięciu konta (``nexus_home.sync_usuwanie``) | zespół (git) | tak |
| `test_index_nexus_one.py` | Kopiowanie wykazu pobrań Nexus One na stronę (`deploy/wykaz-nexus-one.py`): apk i sklep, odrzucenie błędnych wpisów, sprawdzenie zgodności | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
