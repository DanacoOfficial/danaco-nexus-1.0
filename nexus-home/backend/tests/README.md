<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Testy Nexus Home

## Cel

Testy pytest usługi Nexus Home.

## Kto korzysta

Zespół Nexus Home (programiści i agenci) oraz kontrola wydań Nexus Home.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `test_administracja_kont.py` | Administracja kontami: blokada, odblokowanie, plan bez limitów, podgląd, polecenia `konto` i `kontrola` | zespół (git) | tak |
| `test_aplikacja.py` | Konfiguracja, uruchomienie aplikacji (dzienniki) i polecenia schematu oraz kluczy | zespół (git) | tak |
| `test_aplikacje.py` | Usługi Home dla serwerów aplikacji: klient OIDC witryny Nexusa, rozliczenie i kredyty | zespół (git) | tak |
| `test_ceny_stripe.py` | Ceny brutto w Stripe i przeniesienie subskrypcji z cen netto: tryb próbny, wykonanie, idempotencja, subskrypcje nietypowe i obce, dziennik, brak danych osobowych (atrapa Stripe) | zespół (git) | tak |
| `test_dokumenty_platformy.py` | Dokumenty platformy: strony `strona/*.html` są wynikiem generatora z `deploy/dokumenty/tresc.json` | zespół (git) | tak |
| `test_dostep.py` | Pytanie aplikacji o konto: dostęp tokenem konta i kluczem aplikacji, klucze, roszczenie ``nexus_apps`` | zespół (git) | tak |
| `test_klienci_poczty.py` | Klienci Nexus Mail: adresy powrotu i wylogowania z konfiguracji etapu, zakres i odbiorca ``nexus-mail`` | zespół (git) | tak |
| `test_klucze.py` | Klucze podpisu przeniesione z Nexusa: tokeny wydane przez Nexusa są ważne w Nexus Home | zespół (git) | tak |
| `test_komunikaty_stripe.py` | Błędy Stripe w komunikatach dla klienta: bez treści wyjątku, klucza i komunikatów dla programisty | zespół (git) | tak |
| `test_accounts_database.py` | Baza programu kont: podział tabel, migracja pustej bazy do rewizji zgodnej z modelami (SQLite, PostgreSQL), przeniesienie danych z bazy Home, `nexus-accounts-cli schemat` i `przenies-dane` | zespół (git) | tak |
| `test_nexus_accounts.py` | Program kont `nexus_accounts`: trasy, brak planów i płatności w procesie, konto i sesja, `nexus-accounts-cli` | zespół (git) | tak |
| `test_konto.py` | Konta Nexus Home: rejestracja, logowanie, profil, hasło, limity prób i sesje | zespół (git) | tak |
| `test_konto_dane.py` | Konta: zgody przy rejestracji, plan w profilu, dane nabywcy, zmiana adresu e-mail, eksport danych, formularz kontaktowy i wykaz aplikacji | zespół (git) | tak |
| `test_kredyty.py` | Kredyty konta: księga, przydział z planu, obciążenie za pracę i zatrzymanie pustego konta | zespół (git) | tak |
| `test_dwuetapowe.py` | Drugi składnik: TOTP, kody zapasowe, klucze dostępu, trwałe limity prób, captcha, `prompt`/`max_age`/`acr`/`amr` | zespół (git) | tak |
| `test_dziennik.py` | Sesje w przeglądarkach i dziennik bezpieczeństwa konta, blokada konta i wiadomości za przełącznikiem | zespół (git) | tak |
| `test_sso.py` | Logowanie Google i Microsoft: przebieg, powiązania, konta nowe i istniejące | zespół (git) | tak |
| `test_saml.py` | SAML organizacji: konfiguracja, metadane, wyłączony odbiór odpowiedzi | zespół (git) | tak |
| `test_wylogowanie_zaplecza.py` | Wylogowanie jednokrotne: tokeny, kolejka, ponowienia, polecenie kontroli | zespół (git) | tak |
| `test_lejek.py` | Lejek: zdarzenia rejestracji, aktywacji, zakupu, zmiany planu, rezygnacji i końca planu bez danych osoby, zestawienie w okresach, trasa administracji z listą administratorów, polecenie `lejek` | zespół (git) | tak |
| `test_marza.py` | Raport marży planów: parametry kosztu, zestawienie tygodniowe, polecenie `marza` | zespół (git) | tak |
| `test_podpis.py` | Podpis webhooka Stripe: okno czasu, wiele podpisów, treść surowa | zespół (git) | tak |
| `test_oidc.py` | Dostawca OIDC Nexus Home: authorize z PKCE, token z rotacją, userinfo, revoke, end-session | zespół (git) | tak |
| `test_plan_wlasciciela.py` | Plan właściciela: bez limitów, ale poza cennikiem, Stripe i zakupem | zespół (git) | tak |
| `test_konta_startowe.py` | Konta startowe wydania i plan `pro_goscinny`: lista kont, hasła początkowe, wymuszona zmiana hasła | zespół (git) | tak |
| `test_konto_nexus_mail.py` | Konto jako skrzynka Nexus Mail: rejestracja z adresem `@nexus.mail.pl`, natychmiastowe usunięcie, zdarzenia do aplikacji, zachowanie danych po braku opłaty | zespół (git) | tak |
| `test_platnosci.py` | Testy planów i płatności Nexus Home: cennik, zakup ze zgodami, dane nabywcy w Stripe, portal, kupony, faktury, webhook, wiadomości o planie i płatnościach oraz limity planów | zespół (git) | tak |
| `test_platnosci_wyscig.py` | Wyścig zapisu subskrypcji (V15): równoległy webhook i powrót z kasy albo dwa webhooki naraz | zespół (git) | tak |
| `test_poczta.py` | Poczta systemowa kont: wysyłka przez lokalny serwer SMTP (aiosmtpd, TLS), kolejka, szablony i API | zespół (git) | tak |
| `test_przeniesienie_kont.py` | Przeniesienie kont z bazy Nexusa do bazy Nexus Home (SQLite i PostgreSQL) | zespół (git) | tak |
| `test_przeniesienie_planow.py` | Przejście bazy na plany platformy z 07.10.2026: ``nexus-home-cli plany-platformy`` | zespół (git) | tak |
| `test_rodzina_firma.py` | Panel konta: rodzina, organizacja i dane Sync (Home jako proxy do Nexusa i Sync, atrapy usług) | zespół (git) | tak |
| `test_usuwanie_sync.py` | Usuwanie danych Sync Nexus One po usunięciu konta (``nexus_home.sync_usuwanie``) | zespół (git) | tak |
| `test_wykaz_nexus_one.py` | Kopiowanie wykazu pobrań Nexus One na stronę (`deploy/wykaz-nexus-one.py`): apk i sklep, odrzucenie błędnych wpisów, sprawdzenie zgodności | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
