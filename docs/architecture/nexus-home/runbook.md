<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/runbook.md -->
<!-- Responsibility:   Documents runbook.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Runbook administratora

| | |
|---|---|
| **Produkt** | Danaco Nexus Home |
| **Rodzaj** | Konta, logowanie, plany i płatności platformy Danaco Nexus |
| **Opis** | Nexus Home prowadzi konta użytkowników platformy Danaco Nexus, loguje je do aplikacji jako dostawca OpenID Connect oraz obsługuje plany, płatności Stripe i kredyty. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| Pole | Wartość |
|---|---|
| **Tytuł** | Runbook administratora |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | administrator (konto `danaco-official`, `sudo`) |
| **Przeznaczenie** | Wskazuje czynności administratora na działającym etapie Nexus Home: klucze, kolejki, konta, dokumenty, raporty i kontrole. |
| **Zakres** | polecenia `nexus-home-cli` i skutki każdego z nich |
| **Poza zakresem** | awarie serwera Caddy, bazy i wydań (dokumentacja platformy `danaco-nexus-1.0`), wdrożenie etapu (Wdrożenie) |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [Konta i sesje](accounts-and-sessions.md) · [OIDC](oidc.md) · [Poczta systemowa](mail-system.md) · [Plany i płatności](payments/README.md) · Wdrożenie |
| **Źródła normatywne** | `services/nexus-api/nexus_home/cli.py`, `tools/nexus-home/nexus-home-cli.sh`, `deploy/wdrozenie.md` |
| **Zasada nadrzędna** | Wartości sekretów nie pojawiają się w poleceniach, wynikach ani plikach spoza katalogu sekretów (0600). |

W przykładach `CLI` oznacza `sudo tools/nexus-home/nexus-home-cli.sh production` uruchomione z katalogu aktualnej
wersji etapu (`environments/production/home/current`); dla stagingu ostatni argument to `staging`.
`tools/nexus-home/nexus-home-cli.sh ETAP POLECENIE` wybiera wersję i konfigurację etapu oraz konto usług.

## Spis treści

1. [Kontrole stanu](#1-kontrole-stanu)
2. [Klucze podpisu OIDC](#2-klucze-podpisu-oidc)
3. [Klucze aplikacji](#3-klucze-aplikacji)
4. [Poczta systemowa](#4-poczta-systemowa)
5. [Płatności i zdarzenia Stripe](#5-płatności-i-zdarzenia-stripe)
6. [Usuwanie danych Sync i zdarzenia konta](#6-usuwanie-danych-sync-i-zdarzenia-konta)
7. [Konto użytkownika: blokada, plan, podgląd](#7-konto-użytkownika-blokada-plan-podgląd)
8. [Konta startowe wydania](#8-konta-startowe-wydania)
9. [Zmiana regulaminu lub polityki prywatności](#9-zmiana-regulaminu-lub-polityki-prywatności)
10. [Wydanie aplikacji w panelu konta](#10-wydanie-aplikacji-w-panelu-konta)
11. [Raport marży](#11-raport-marży)
12. [Schemat bazy](#12-schemat-bazy)
13. [Bezpieczeństwo kont](#13-bezpieczeństwo-kont)
14. [Czego runbook nie obejmuje](#14-czego-runbook-nie-obejmuje)

---

## 1. Kontrole stanu

`CLI kontrola` uruchamia po kolei kontrole: płatności, usuwania danych Sync, poczty systemowej,
wylogowań zaplecza, zdarzeń do aplikacji i zachowania danych. Kod 1 znaczy, że któraś wymaga uwagi, a
wynik wskazuje którą. Cykliczne uruchamianie (co godzinę) i powiadomienie e-mail o niepowodzeniu należą do konfiguracji
środowiska; poza nią kontrolę uruchamia się ręcznie.

| Kontrola pojedyncza | Polecenie |
|---|---|
| płatności | `CLI platnosci kontrola` |
| usuwanie danych Sync | `CLI usuwanie-sync kontrola` |
| poczta systemowa | `CLI poczta kontrola` |
| wylogowanie zaplecza | `CLI wylogowania-zaplecza kontrola` |
| zdarzenia do aplikacji | `CLI zdarzenia-aplikacji kontrola` |
| zachowanie danych | `CLI zachowanie-danych kontrola` |

Zdrowie zaplecza: `GET /api/account/state` (test dymny wydania).

---

## 2. Klucze podpisu OIDC

| Cel | Polecenie |
|---|---|
| podgląd (zakłada pierwszy klucz, gdy nie ma żadnego) | `CLI oidc-klucze pokaz` |
| rotacja | `CLI oidc-klucze rotuj`; nowy klucz jest aktywny, poprzednie zostają w JWKS 31 dni |
| sprzątanie przeterminowanych | `CLI oidc-klucze sprzataj` |
| przejęcie kluczy Nexusa (ważność wydanych tokenów) | `CLI oidc-klucze przenies --z <katalog kluczy Nexusa>` |

Po rotacji aplikacje pobierają JWKS same (pamięć podręczna 5 minut), bez restartu. Klucze nie opuszczają
katalogu `oidc-klucze/` (0700); usługa czyta je tylko do odczytu.

---

## 3. Klucze aplikacji

`CLI klucz-aplikacji nexus|nexus-one|nexus-mail` drukuje nowy klucz jeden raz i skrót do wpisu
`DANACO_NEXUS_1_HOME_KEYS_APP`. Klucz przekazuje się wyłącznie przez plik 0600 serwera aplikacji.
Rotacja: nowy skrót do konfiguracji etapu, przeładowanie etapu, zmiana klucza u aplikacji, usunięcie
starego skrótu.

---

## 4. Poczta systemowa

| Sytuacja | Działanie |
|---|---|
| sprawdzenie konta SMTP i kolejki | `CLI poczta kontrola` |
| wiadomości czekają po naprawie SMTP | `CLI poczta ponow` (wszystkie oczekujące od razu) |
| nowe hasło konta `noreply` | podmiana pliku `poczta-systemowa.json` w `sekrety/` etapu (0600, konto usług); proces czyta plik przy każdej wysyłce |
| wiadomość nie wychodzi po 8 próbach | stan `blad` w `poczta_kolejka`, wpis w dzienniku (adres zamaskowany); po naprawie przyczyny użytkownik prosi o nowy odsyłacz |

Bez pliku konta wiadomości czekają do końca terminu ważności (odsyłacz odzyskiwania hasła: 60 minut).
Wiadomości o planie i płatnościach żyją 3 doby. Wiadomość z formularza kontaktowego idzie do
`support@danaco-nexus.pl` (`DANACO_NEXUS_1_HOME_MAIL_REPLY_DO`), a odpowiedź — na adres nadawcy.

---

## 5. Płatności i zdarzenia Stripe

`CLI platnosci kontrola` podaje liczby zdarzeń z błędem, porzuconych i osieroconych oraz płatności
starsze niż godzina bez przydziału kredytów. `CLI platnosci ponow` przetwarza od razu zdarzenia z
błędem i osierocone (to samo robi co 5 minut każdy proces usługi). Zdarzenie `porzucone` (8 prób)
wymaga wyjaśnienia ręcznego: ładunek leży w `platnosci_zdarzenia`. Przydziału kredytów za opłaconą
fakturę nie wpisuje się ręcznie: klucz `klucz_stripe` czyni go idempotentnym, więc po usunięciu
przyczyny wystarcza `platnosci ponow`. Potwierdzenie ustawień po stronie Stripe (adres webhooka,
zdarzenia, klucz, ceny) wykonuje właściciel w panelu Stripe.

### 5.1 Przeniesienie subskrypcji na ceny brutto bez Stripe Tax

Subskrypcje założone, gdy Stripe liczył VAT (cena netto z `automatic_tax`), przechodzą na ceny brutto
tego samego planu i okresu, bez Stripe Tax: `CLI subskrypcje-brutto` (`--wykonaj` wykonuje zmiany; bez niego
jest tryb próbny). Polecenie jest idempotentne i robi kolejno:

1. zakłada brakujące produkty i ceny brutto planów płatnych (`nexus_<plan>_month_brutto`,
   `nexus_<plan>_year_brutto`; ta sama funkcja co `deploy/stripe-zaloz-produkty.py`, ceny netto Nexus 2.0 na
   wspólnym koncie zostają nietknięte); doładowania nie mają cen w Stripe (kwotę składa kasa w locie),
2. bierze z bazy Home konta z płatnym planem i identyfikatorem subskrypcji (nigdy z listy subskrypcji
   Stripe, bo wspólne konto ma subskrypcje innych produktów), pobiera każdą ze Stripe i sprawdza ją: jedna
   pozycja, okres miesiąc albo rok, kwota równa cenie netto albo brutto z katalogu, brak harmonogramu,
3. przenosi subskrypcję na cenę brutto tego planu i okresu, wyłącza `automatic_tax`,
   `proration_behavior=none`; termin odnowienia zostaje ten sam, a po zmianie polecenie porównuje koniec
   okresu przed zmianą i po niej. Subskrypcja już na cenie brutto z włączonym podatkiem dostaje tylko
   wyłączenie podatku; na cenie brutto bez podatku jest pomijana,
4. wpisuje do `administracja_czynnosci` czynność `ceny_brutto` (identyfikatory subskrypcji i cen, bez adresów).

Wynik podaje liczby i identyfikatory Stripe (`sub_…`, `price_…`), bez danych osobowych; kod wyjścia 1 oznacza
subskrypcje do ręcznego sprawdzenia (nietypowa kwota, harmonogram, kilka pozycji) albo błąd Stripe. Klucz
Stripe czytany jest wyłącznie z pliku `DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE` i nie trafia na ekran.

**Kolejność.** Wdrożenie Home z `main` prowadzi do `CLI subskrypcje-brutto` (próbny) prowadzi do przejrzenie wyniku prowadzi do
`CLI subskrypcje-brutto --wykonaj` prowadzi do `CLI platnosci kontrola`. Powód wynika z kodu wersji działającej dziś na
production (`927a35f6`): plan z subskrypcji i faktury rozpoznaje ona po kluczu wyszukiwania ceny z `KLUCZE_CEN`,
wtedy tylko cen netto (`zdarzenia.py:188-190`, `:462-466`, `uslugi.py:567-575`), a gdy klucza nie zna — po
zapamiętanym identyfikatorze ceny i na końcu po metadanych `plan` albo planie zapisanym w koncie
(`uslugi.py:615-619`, `zdarzenia.py:347`). Cena `_brutto` jest dla niej nieznana, więc po przeniesieniu przed
wdrożeniem plan trzymałby się wyłącznie na tych zapasowych źródłach. Wersja z `main` zna klucze `_brutto`,
zapamiętuje identyfikatory cen i po wdrożeniu rozpoznaje subskrypcje przeniesione. Wdrożenie nie wymaga, żeby
ceny brutto istniały wcześniej, a sama kasa działa dopiero po ich założeniu (bez nich: „Ten plan nie jest
jeszcze w sprzedaży”), więc polecenie z `--wykonaj` zakłada je w tym samym przebiegu.

Przed pierwszym uruchomieniem sprawdź w pliku konfiguracji etapu, że `DANACO_NEXUS_1_HOME_PAYMENTS_PRICES` nie zmienia
kluczy cen planów; polecenie ostrzega, gdy zmienia. Zmiany w Stripe skutkują zdarzeniami
`customer.subscription.updated`, które Home przyjmuje webhookiem; do sprawdzenia po przebiegu służy
`CLI platnosci kontrola`.

**Powrót.** `CLI subskrypcje-brutto --cofnij` (tryb próbny) i `CLI subskrypcje-brutto --cofnij --wykonaj` przywracają
subskrypcje przeniesione tym poleceniem na cenę netto i ustawienie `automatic_tax` sprzed zmiany (`proration_behavior=none`,
ten sam okres, sprawdzany po zmianie). Dane bierze wyłącznie z dziennika (`administracja_czynnosci`, czynność `ceny_brutto`:
identyfikatory subskrypcji i cen oraz dawny podatek; najstarszy wpis subskrypcji to stan sprzed pierwszej zmiany), więc
subskrypcje spoza dziennika nie są ruszane. Polecenie jest idempotentne: subskrypcja w dawnym stanie jest pomijana. Do ręcznego
sprawdzenia (kod 1) trafia subskrypcja z ceną zmienioną od przeniesienia, z harmonogramem albo kilkoma pozycjami; błąd
zgłasza dawna cena nieaktywna w Stripe (przywróć ją w panelu Stripe i ponów). Cofnięcie zostawia wpis `ceny_brutto_cofniete`.
Cofnięcie przywraca też płatności z Stripe Tax, więc ma sens tylko do czasu, gdy Home z `main` jest wdrożony: jeśli kasa
Home wróciła do wersji sprzed cen brutto, to jest jedyny krok powrotu subskrypcji.

### 5.2 Lejek i panel administracji

`CLI lejek [--okres dzien|tydzien|miesiac] [--liczba N]` wypisuje rejestracje, aktywacje (pierwsze zalogowanie do
aplikacji), zakupy planów, zmiany planu, rezygnacje, cofnięte rezygnacje i końce planu w okresach (UTC), zakupy według
planu, przejścia między planami i stan bieżący; te same dane pokazuje strona `/administracja` (panel „Lejek”,
`GET /api/account/administration/funnel`). Dostęp do strony mają konta z adresami w `DANACO_NEXUS_1_HOME_ADMINISTRATORZY`
(po przecinku, w `nexus-home.env`); przy pustej wartości panel jest wyłączony. Zestawienie nie zawiera adresów ani
innych danych kont (tabela `lejek_zdarzenia` nie ma identyfikatora konta). Zdarzenia są zapisywane od wdrożenia
wersji z lejkiem; pole „zdarzenia zapisujemy od” podaje początek danych.

---

## 6. Usuwanie danych Sync i zdarzenia konta

`CLI usuwanie-sync kontrola` zgłasza kodem 1 wpis zaległy ponad 48 godzin albo po 20 próbach i podaje
stan serwera Sync; `CLI usuwanie-sync ponow` wysyła wszystkie oczekujące od razu. Konfiguracja:
Wdrożenie, rozdz. „Usuwanie danych Sync Nexus One”.

### 6.1 Zdarzenia konta do aplikacji

`CLI zdarzenia-aplikacji kontrola` zgłasza kodem 1 zdarzenie zaległe ponad 48 godzin, po 20 próbach albo
odrzucone na stałe, i wypisuje aplikacje bez adresu lub sekretu. `CLI zdarzenia-aplikacji ponow`
wysyła wszystkie oczekujące od razu, także odrzucone. Zdarzenia: `konto_usuniete` (Nexus, Mail) i
`dane_ponad_plan_do_usuniecia` (Nexus, Sync, Mail), [ADR-0011](../../adr/nexus-home/0011-events-accounts-to-app.md).

| Aplikacja | Adres (zmienna) | Ścieżka | Sekret odbioru (plik) |
|---|---|---|---|
| Nexus | `DANACO_NEXUS_1_HOME_NEXUS_URL`, na przykład `http://127.0.0.1:8930` | `/api/internal/account-events` | `DANACO_NEXUS_1_HOME_EVENTS_NEXUS_SECRET_FILE` |
| Sync | `DANACO_NEXUS_1_HOME_SYNC_URL` | `/internal/account-events` | `DANACO_NEXUS_1_HOME_EVENTS_SYNC_SECRET_FILE` |
| Mail | `DANACO_NEXUS_1_HOME_MAIL_URL` | `/internal/account-events` | `DANACO_NEXUS_1_HOME_EVENTS_MAIL_SECRET_FILE` |

Adresy są wewnętrzne (pętla zwrotna); publiczny serwer Caddy zwraca 404 dla tras wewnętrznych. Sekret odbioru
ma te same bajty, co ma odbiorca, i jest inny niż sekrety pozostałych tras.

| Odpowiedź aplikacji | Skutek |
|---|---|
| 200, 202, 204 | dostarczone |
| 401, 403, inne kody, błąd połączenia | ponowienie po 1, 10 i 60 minutach, potem co godzinę |
| 409 (na przykład `legal-hold` skrzynki w Mail: reszta konta usunięta, zostaje skrzynka) | wstrzymanie: ponowienie raz na dobę do zdjęcia blokady, bez alarmu; po zdjęciu Mail usuwa skrzynkę i potwierdza |
| 400, 404, 410, 422 | odmowa trwała: wpis „odrzucone”, kontrola zwraca kod 1; po poprawie odbiorcy `ponow` próbuje jeszcze raz |

### 6.2 Zachowanie danych po braku opłaty

`CLI zachowanie-danych kontrola` zgłasza kodem 1 konta po terminie bez zgłoszenia, a
`CLI zachowanie-danych wykonaj` robi przegląd od razu (okres: `DANACO_NEXUS_1_HOME_RETENTION_DATA_DAYS`, 30;
[ADR-0013](../../adr/nexus-home/0013-missing-fees-30-days-behavior-data.md)) i dopisuje miesięczne przydziały planów
ręcznych.

### 6.3 Rejestracja z adresem w domenie kont

Domenę `nexus.mail.pl` na obu etapach ustawia administrator w pliku środowiska etapu (`DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS`);
adres Nexus Mail tak samo (`DANACO_NEXUS_1_HOME_MAIL_URL`: `http://127.0.0.1:8913` na production,
`http://127.0.0.1:8903` w stagingu). Rejestracja wymaga
`DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS`, `DANACO_NEXUS_1_HOME_MAIL_URL` i pliku `DANACO_NEXUS_1_HOME_MAIL_SECRET_FILE` (klucz
usługi Home dla płaszczyzny sterowania Nexus Mail). Bez Mail rejestracja odpowiada 503
`poczta_niedostepna` i nie zakłada konta ([ADR-0010](../../adr/nexus-home/0010-address-accounts-is-mailbox-nexus-mail.md)).
Osierocona skrzynka (konto nie powstało po założeniu skrzynki) znika od razu, a w razie błędu — w
uzgodnieniu Mail (`konto_nieznane`).

---

## 7. Konto użytkownika: blokada, plan, podgląd

| Cel | Polecenie |
|---|---|
| stan konta | `CLI konto pokaz uzytkownik@nexus.mail.pl` |
| blokada (kończy sesje i logowania aplikacji) | `CLI konto blokuj uzytkownik@nexus.mail.pl --powod "<powód>"` |
| odblokowanie | `CLI konto odblokuj uzytkownik@nexus.mail.pl --powod "<powód>"` |
| plan bez limitów (konto właściciela) | `CLI konto plan uzytkownik@nexus.mail.pl` |
| plan Pro-gościnny | `CLI konto plan uzytkownik@nexus.mail.pl --plan pro_goscinny` |
| powrót do planu bezpłatnego | `CLI konto plan uzytkownik@nexus.mail.pl --cofnij [--plan pro_goscinny]` |
| zdjęcie drugiego składnika | `CLI konto mfa-wylacz uzytkownik@nexus.mail.pl --powod "<powód>"` |

Plany ręczne odrzucają konta z subskrypcją Stripe (najpierw rezygnacja). Po cofnięciu saldo kredytów
zostaje bez zmian. Historia czynności: `administracja_czynnosci` (konto systemowe, powód, szczegóły).
Konto, którego użytkownik nie może odzyskać hasłem (zła skrzynka), zmienia adres kontaktowy samo w
panelu; bez hasła i bez dostępu do skrzynki sprawa idzie przez pomoc (`support@danaco-nexus.pl`) i wymaga
decyzji właściciela — Home nie ma polecenia zmiany adresu za użytkownika.

---

## 8. Konta startowe wydania

Dotyczy kont startowych i planu Pro-gościnnego ([ADR-0015](../../adr/nexus-home/0015-accounts-starter-and-plan-pro-guest.md)). **Krok wykonuje się
przy budowie wydania, w sesji z prawami roota.**

1. Skopiuj `deploy/konta-startowe.json.wzor` do pliku konfiguracji etapu (`Settings.konta_startowe_plik`,
   domyślnie `konta-startowe.json` w katalogu konfiguracji etapu); lista zawiera adres i plan, bez haseł.
2. Upewnij się, że działa Nexus Mail (skrzynki powstają przez trasę usługową) i ustawiono
   `DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS`, `DANACO_NEXUS_1_HOME_MAIL_URL` oraz `DANACO_NEXUS_1_HOME_MAIL_SECRET_FILE`.
3. `CLI konta-startowe`. Polecenie jest idempotentne: istniejące konto zostaje bez zmiany hasła, brakujący
   plan jest dopisywany. Kod 1, gdy jakaś pozycja zawiodła (wiersz „BŁĄD” z przyczyną).
4. Hasła początkowe leżą wyłącznie w plikach 0600 `konto-startowe-<nazwa>.haslo` w katalogu sekretów
   etapu. Przekaż każde hasło właścicielowi konta bezpiecznym kanałem; nie kopiuj plików do repozytorium.
   Pierwsze logowanie wymusza ustawienie własnego hasła.

---

## 9. Zmiana regulaminu lub polityki prywatności

Nowa wersja dokumentu obowiązuje od publikacji; zasady zapowiedzi z wyprzedzeniem nie ma.

1. Edycja `deploy/documents/content.json` (nowa `wersja`, `obowiazuje_od`).
2. `python3 deploy/documents/generate.py` — strony oraz `services/nexus-api/nexus_home/documents_versions.json` (nowe
   zgody zapisują nową wersję); `--sprawdz` w kontroli pilnuje zgodności.
3. Wydanie wersji ze zmienionymi stronami.
4. Informacja do kont (opcjonalna, informacyjna):
   `CLI zmiana-dokumentow --od RRRR-MM-DD --dokument regulamin=WERSJA --zmiana "Zdanie." [--wyslij]`.
   Data `--od` nie może być późniejsza niż dziś; bez `--wyslij` polecenie pokazuje podgląd i liczbę
   odbiorców.

---

## 10. Wydanie aplikacji w panelu konta

Gdy Nexus One albo Nexus Mail jest wydany: wpis w `DANACO_NEXUS_1_HOME_APPS_INPUTS` (adres `https`),
ewentualnie `DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` dla klientów Nexus Mail, przeładowanie etapu. W tym
samym wydaniu strony zmienia się karta produktu w `strona/index.html` (stan „W przygotowaniu” jest tam
tekstem statycznym) oraz teksty „w przygotowaniu” w `payments/plans.py` (plan Free). Strona
`/nexus-mail` pokazuje wejście do poczty sama, z tego samego wpisu `DANACO_NEXUS_1_HOME_APPS_INPUTS` co
panel; ręcznie zostają w niej tylko stany aplikacji na komputer i telefon
(`strona/nexus-mail.html`, sekcja `#aplikacje`).

Wykaz pobrań Nexus One (Windows x64 i Android: pliki `metainstalator`, `instalator`, `apk` oraz wpis `sklep` z adresem `https` Google Play) trafia na stronę po publikacji skryptami Nexus One (`catalog-releases.py strona`): `tools/nexus-home/index-nexus-one.py ŚCIEŻKA/wydania.json` sprawdza wpisy (adres `https`, suma SHA-256 i rozmiar plików) i zapisuje `apps/nexus-home-web/download/nexus-one.json`; zmianę zatwierdza się w repozytorium i wydaje razem z kolejną wersją Home (strona działa z niezmiennej wersji). Instalatory Windows nie są podpisane, strona mówi o tym wprost. Powrót logowania Androida (`/oauth/nexus-one/android`, klient `nexus-one-android`) wymaga na domenie głównej pliku `/.well-known/assetlinks.json` z odciskami podpisu aplikacji; plik podaje API Nexusa po uzupełnieniu odcisków przez właściciela, a serwer Caddy musi kierować tę ścieżkę do niego.

---

## 11. Raport marży

Cotygodniowy raport marży planów wysyła Home. `CLI marza --wyslij` składa zestawienie z
faktur i księgi kredytów i wysyła je kontem SMTP Home na adres `DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO` (domyślnie
`support@danaco-nexus.pl`; pusta zmienna wyłącza wysyłkę). Raport uruchamia cyklicznie środowisko (poniedziałek o 7:00 czasu polskiego), poleceniem
`tools/nexus-home/nexus-home-cli.sh production marza --wyslij`.

```bash
CLI marza                                       # tabela na ekran
CLI marza --ustaw kurs_usd_pln=4,05 --ustaw prowizja_stripe_proc=1,5 \
  --ustaw prowizja_stripe_gr=100 --ustaw koszt_kont_modelu_zl_miesiecznie=0
CLI marza --wyslij                              # e-mail na DANACO_NEXUS_1_HOME_REPORT_MARGIN_DO
```

Parametry kosztu, bez których kwoty w raporcie są puste, ustawia się poleceniem `--ustaw`; parametr
usuwa się przez `--usun nazwa`.

---

## 12. Schemat bazy

Schemat PostgreSQL prowadzą migracje Alembic (`services/nexus-api/nexus_home/migrations/versions/`). Start usługi i
pozostałe polecenia CLI schematu nie zmieniają: na bazie w starszej rewizji kończą się błędem
`SchematNieaktualny` z poleceniem migracji. Skrypt aktywacji wydania (`deploy/steps/activate-home`, uruchamiany przez `danaco-release`) migruje bazę
kodem nowej wersji przed przełączeniem stagingu i produkcji.

| Polecenie | Działanie | Kod wyjścia |
|---|---|---|
| `tools/nexus-home/nexus-home-cli.sh <etap> schemat --stan` | rewizja bazy i rewizja kodu | 0 zgodne, 1 baza starsza albo bez schematu |
| `tools/nexus-home/nexus-home-cli.sh <etap> schemat --migruj` | migracja do ostatniej rewizji (jedna transakcja, blokada doradcza) | 0 po migracji |
| `tools/nexus-home/nexus-home-cli.sh <etap> schemat --sql` | SQL od pustej bazy, bez łączenia się z bazą | 0 |

Baza założona przed wprowadzeniem migracji (dawne `create_schema`, bez tabeli `alembic_version`) dochodzi
do rewizji `0001` tym samym `--migruj`: istniejące tabele zostają, brakujące tabele i kolumny powstają.

---

## 13. Bezpieczeństwo kont

| Sprawa | Czynność |
|---|---|
| Klucz szyfrujący sekrety TOTP | `CLI mfa-klucz utworz` raz na etap (plik 0600, istniejącego nie nadpisuje); `CLI mfa-klucz pokaz` sprawdza plik. Bez klucza aplikacja uwierzytelniająca jest niedostępna. Utrata klucza unieważnia sekrety wszystkich kont |
| Użytkownik zgubił telefon i kody | `CLI konto mfa-wylacz ADRES --powod "…"`: zdejmuje TOTP, kody i klucze dostępu, kończy sesje; wpis w `administracja_czynnosci` |
| Wylogowanie jednokrotne | `DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND` (JSON `{"<client_id>": "https://…"}`) dla `nexus-mail-*` (wartość w pliku środowiska etapu: każdy z pięciu klientów `nexus-mail-*` na `<DANACO_NEXUS_1_HOME_MAIL_URL>/v1/auth/backchannel-logout`, czyli `http://127.0.0.1:8913/…` produkcja i `http://127.0.0.1:8903/…` staging; token niesie `sub` i `sid` rodziny, więc Nexus Mail kończy tylko tę sesję), `nexus-web` (`https://app.danaco-nexus.pl/api/auth/home/logout-backend`, staging `https://test-app.danaco-nexus.pl/api/auth/home/logout-backend`), `nexus-one-desktop`, `nexus-one-android` (Sync: `https://api.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout`, staging `https://test.danaco-nexus.pl/nexus-one2/konto/oauth2/backchannel-logout`); kontrola `CLI wylogowania-zaplecza kontrola` (kod 1 przy zaległych, porzuconych albo odrzuconych), `ponow` wysyła wszystkie oczekujące od razu |
| Logowanie Google i Microsoft | `DANACO_NEXUS_1_HOME_SSO_GOOGLE_CLIENT_ID`, `DANACO_NEXUS_1_HOME_SSO_MICROSOFT_CLIENT_ID` (+ `…_DZIERZAWA`) i pliki sekretów `sekrety/sso-google-sekret`, `sekrety/sso-microsoft-sekret` (0600); adres powrotu u dostawcy: `<DANACO_NEXUS_1_HOME_PUBLIC_URL>/api/account/sso/<google\|microsoft>/powrot`. Bez wartości przycisków nie ma |
| Captcha Turnstile | `DANACO_NEXUS_1_HOME_TURNSTILE_KEY_SITES` i plik `sekrety/turnstile-sekret`; serwer Caddy dopuszcza `challenges.cloudflare.com` w CSP. Pusty klucz wyłącza kontrolę |
| Klucze dostępu | `DANACO_NEXUS_1_HOME_WEBAUTHN_RP_ID` i `DANACO_NEXUS_1_HOME_WEBAUTHN_ORIGINS` (domyślnie z `PUBLIC_URL`); etap pod adresem IP ich nie oferuje |
| SAML | konfiguracja i metadane działają, odbiór odpowiedzi jest wyłączony [BRAK] do zatwierdzenia biblioteki podpisu XML ([ADR-0006](../../adr/nexus-home/0006-saml-organization-configuration-without-acceptance.md)) |
| Wiadomości o blokadzie i odblokowaniu | włączone zawsze ([ADR-0014](../../adr/nexus-home/0014-messages-about-lock-default-enabled.md)) |
| Nowe logowanie i wznowienie planu | wychodzą domyślnie; `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL=false` wyłącza je na etapie testowym ([ADR-0002](../../adr/nexus-home/0002-messages-additional-for-switch.md)) |

---

## 14. Czego runbook nie obejmuje

Home nie tworzy własnych kopii zapasowych (decyzja właściciela z 11.10.2026). Awarie serwera Caddy, bazy i
wydań opisuje dokumentacja platformy (`danaco-nexus-1.0`).

---

*Koniec dokumentu. Runbook administratora — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
