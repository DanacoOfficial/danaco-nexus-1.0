<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/payments/plans-and-payments.md -->
<!-- Responsibility:   Documents plans-and-payments.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Plany i płatności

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
| **Tytuł** | Plany i płatności: subskrypcje Stripe, kredyty i limity planów |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, administrator Nexus Home, zespół aplikacji platformy |
| **Przeznaczenie** | Opisuje katalog planów, ścieżkę zakupu, zdarzenia Stripe, koniec planu i konfigurację sprzedaży, żeby zmieniać płatności bez naruszenia rozliczeń. |
| **Zakres** | model danych, trasy, ścieżka zakupu, zdarzenia Stripe, brak opłaty i usunięcie konta, zmienne środowiskowe, konfiguracja Stripe, plan w aplikacjach, przeniesienie z bazy Nexusa, bezpieczeństwo |
| **Poza zakresem** | księga kredytów ([Kredyty](credits.md)), wiadomości ([Poczta systemowa](../mail-system.md)), konta ([Konta i sesje](../accounts-and-sessions.md)) |
| **Dokument nadrzędny** | [Plany i płatności — katalog](README.md) |
| **Dokumenty powiązane** | [Kredyty](credits.md) · [Integracja aplikacji](../integration-app.md) · [Poczta systemowa](../mail-system.md) · [Runbook](../runbook.md) |
| **Źródła normatywne** | `services/nexus-api/nexus_home/payments/` (w tym `plans.py` — `KATALOG` jest jedynym źródłem nazw, kwot, krotności pracy asystenta, przydziałów kredytów i limitów), `services/nexus-api/nexus_home/models/payments.py`, `services/nexus-api/nexus_home/api/payments.py`, `services/nexus-api/nexus_accounts/oidc/roszczenia.py`, `deploy/stripe-zaloz-produkty.py`, [ADR-0007](../../../adr/nexus-home/0007-events-stripe-only-after-uuid-and-client.md), [ADR-0012](../../../adr/nexus-home/0012-immediate-deletion-accounts.md), [ADR-0013](../../../adr/nexus-home/0013-missing-fees-30-days-behavior-data.md), [ADR-0015](../../../adr/nexus-home/0015-accounts-starter-and-plan-pro-guest.md) |
| **Zasada nadrzędna** | Stan wdrożenia po stronie Stripe (klucze i ceny, adres i zdarzenia webhooka, zakup próbny) potwierdza właściciel w panelu Stripe; dokument nie deklaruje go jako faktu. |

## Spis treści

1. [Zasada: plan dla całego konta, wyłącznie w Nexus Home](#1-zasada-plan-dla-całego-konta-wyłącznie-w-nexus-home)
2. [Decyzja: bez biblioteki stripe](#2-decyzja-bez-biblioteki-stripe)
3. [Model danych](#3-model-danych)
4. [Wykaz tras](#4-wykaz-tras)
5. [Ścieżka zakupu i stany brzegowe](#5-ścieżka-zakupu-i-stany-brzegowe)
6. [Mapa zdarzeń Stripe, ponawianie i kontrola](#6-mapa-zdarzeń-stripe-ponawianie-i-kontrola)
7. [Brak opłaty i usunięcie konta](#7-brak-opłaty-i-usunięcie-konta)
8. [Zmienne środowiskowe](#8-zmienne-środowiskowe)
9. [Konfiguracja produktów, cen i webhooka w Stripe](#9-konfiguracja-produktów-cen-i-webhooka-w-stripe)
10. [Plan w aplikacjach: oświadczenia tokenu i limity](#10-plan-w-aplikacjach-oświadczenia-tokenu-i-limity)
11. [Przeniesienie z bazy Nexusa](#11-przeniesienie-z-bazy-nexusa)
12. [Testy](#12-testy)
13. [Zasady bezpieczeństwa](#13-zasady-bezpieczeństwa)
14. [Czego Nexus Home jeszcze nie robi](#14-czego-nexus-home-jeszcze-nie-robi)

---

## 1. Zasada: plan dla całego konta, wyłącznie w Nexus Home

Plany i płatności są wyłącznie w Nexus Home, a plan wybiera się dla całego konta. Aplikacje
(Nexus, Nexus One, Nexus Mail) niczego nie sprzedają: plan konta dostają w oświadczeniach tokenu OIDC, a
limity planu z API Nexus Home (rozdz. „Plan w aplikacjach: oświadczenia tokenu i limity”). Subskrypcja i kredyty są kluczowane identyfikatorem konta
(`portal_users.id`). Moduł płatności pochodzi z modułu Płatności Nexusa (`nexus/kod` 7f45506d),
przeniesionego z historią git do Nexus Home 07.10.2026.

---

## 2. Decyzja: bez biblioteki stripe

Nexus Home rozmawia ze Stripe przez publiczne API REST na `httpx` (zależność projektu,
`services/nexus-api/pyproject.toml`). Dostęp opisuje protokół `KlientStripe`
(`services/nexus-api/nexus_home/payments/client.py`) z implementacją `KlientHttpStripe`.

- Testy podstawiają atrapę protokołu (kształt odpowiedzi jak w oficjalnym API Stripe) i nie dotykają
  sieci; obiekt przypisany do `app.state.platnosci_klient` ma pierwszeństwo przed implementacją HTTP.
- Żądania POST idą formularzem (`application/x-www-form-urlencoded`), a pola zagnieżdżone spłaszcza
  `koduj_formularz` (`line_items[0][price]`).
- Podpis webhooka weryfikuje `payments/signature.py` (`hmac`, `hashlib`) na surowych bajtach treści, z
  oknem 300 s i obsługą kilku podpisów `v1`.

---

## 3. Model danych

Tabele zakładają migracje Alembic (`nexus_home/migrations/versions/`); modele rejestruje pakiet `nexus_home/models/`. Kwoty są w
**groszach** (liczby całkowite).

| Tabela | Klasa | Zawartość |
|---|---|---|
| `platnosci_plany` | `Plan` | katalog planów z kwotami z `plans.py` (`synchronizuj_plany` przy starcie API; plany spoza katalogu zostają wyłączone) |
| `platnosci_subskrypcje` | `Subskrypcja` | `uzytkownik` (identyfikator konta, unikalny), `plan_kod`, `status`, `okres` (`miesiac` albo `rok`), klient i subskrypcja Stripe, `okres_od`, `okres_do`, `anuluj_na_koniec`, `kupon`, `zdarzenie_at`, `wygasla_at`, `dane_usuniete_at` |
| `platnosci_faktury` | `Faktura` | faktury Stripe: numer, kwota, stan, PDF, podgląd, daty |
| `platnosci_kupony` | `Kupon` | sprawdzone kody promocyjne |
| `platnosci_zdarzenia` | `ZdarzenieStripe` | dziennik webhooka: identyfikator zdarzenia (klucz główny), typ, stan, błąd, ładunek, próby |
| `platnosci_kredyty` | `SaldoKredytow` | saldo, suma przydziałów i zużycia konta |
| `platnosci_kredyty_ruchy` | `RuchKredytow` | księga kredytów; `klucz_stripe` (indeks unikalny częściowy) — jeden przydział na obiekt Stripe |

Stany subskrypcji (`Subskrypcja.status`):

| Nexus Home | Stripe | Uprawnia do planu |
|---|---|---|
| `brak` | — (konto bez zakupu) | nie (plan Nexus Free) |
| `aktywna` | `active`, `trialing` | tak |
| `zalegla` | `past_due`, `unpaid` | tak (okres łaski do decyzji Stripe) |
| `niepelna` | `incomplete` | nie |
| `anulowana` | `canceled`, `incomplete_expired`, `paused` | nie |

Okresu próbnego w sprzedaży nie ma; subskrypcja Stripe w stanie `trialing`, założona przed zmianą planów,
działa jak opłacona. Nieznany stan Stripe daje `niepelna`.

---

## 4. Wykaz tras

Sesji konta Nexus Home (ciasteczko `DANACO_NEXUS_1_HOME_COOKIE_NAME`) wymagają wszystkie trasy poza webhookiem i
publicznym cennikiem; trasy zmieniające stan wymagają też nagłówka `X-Nexus-Request: 1`.

| Metoda | Trasa | Ochrona | Działanie |
|---|---|---|---|
| GET | `/api/account/payments/pricing` | brak | plany z kwotami netto i brutto, krotność pracy asystenta, przydział kredytów, przestrzeń, limity, możliwość zakupu, kwoty przedłużenia dostępu |
| GET | `/api/account/payments/plans` | sesja | cennik i `subskrypcja` konta ze stanem sprzedaży |
| GET | `/api/account/payments/subscription` | sesja | subskrypcja, limity planu, `stan`, zaległa faktura |
| POST | `/api/account/payments/checkout` | sesja + CSRF | zakup planu; przy opłaconym planie `tryb: "portal"` i adres zmiany planu; wymaga `zgoda_regulamin` i `zgoda_natychmiastowe` (bez obu 422, Stripe nietknięty); zgody trafiają do rejestru z wersjami dokumentów |
| POST | `/api/account/payments/portal` | sesja + CSRF | sesja portalu rozliczeniowego Stripe |
| POST | `/api/account/payments/cancellation` | sesja + CSRF | portal otwarty na rezygnacji |
| POST | `/api/account/payments/coupon` | sesja + CSRF | sprawdzenie kodu rabatowego |
| POST | `/api/account/payments/return` | sesja + CSRF | uzgodnienie stanu po powrocie z kasy, bez czekania na webhook |
| GET | `/api/account/payments/invoices` | sesja | faktury; `?odswiez=1` pobiera je najpierw ze Stripe |
| GET | `/api/account/payments/credits` | sesja | wykorzystanie dostępu (udział 0–1, stan słowny, historia bez wartości) i możliwość przedłużenia |
| POST | `/api/account/payments/top-up/checkout` | sesja + CSRF | przedłużenie dostępu kwotą z cennika (20, 50, 100, 150, 200 zł); kwoty z cennika są netto, do Stripe idzie brutto (VAT ze stawki z konfiguracji); tylko w planach z asystentem; te same dwie zgody co przy zakupie planu i zatwierdzenie kwoty brutto (`zgoda_kwota_brutto`, `kwota_brutto_gr`) |
| POST | `/api/account/payments/webhook` | podpis Stripe | zdarzenia Stripe; bez sesji i ciasteczek, treść najwyżej 1 MB (413 powyżej) |

Kody warte uwagi: 409 — sprzedaż niewłączona, plan bezpłatny, spoza sprzedaży albo już aktywny, brak
zakupu, rezygnacja już złożona, przedłużenie dostępu w planie bez asystenta; 400 — nieznany plan albo
okres, kwota spoza cennika, nieważny kupon, zły podpis webhooka.

---

## 5. Ścieżka zakupu i stany brzegowe

Cennik jest jeden: katalog `KATALOG` z `plans.py`; publiczny cennik i ekran planów konta biorą z niego
nazwy, zakresy i kwoty. Kwoty w katalogu i w cenniku są netto (małym drukiem „+ VAT”); brutto liczy się ze
stawki VAT z konfiguracji (`DANACO_NEXUS_1_HOME_PAYMENTS_RATE_VAT`, domyślnie 23 %), a rok to 11 × cena
miesięczna. Stripe Tax jest wyłączony ([ADR-0016](../../../adr/nexus-home/0016-prices-net-and-amount-gross-to-stripe.md)):
kasa nie zależy od rejestracji VAT w Stripe, a do Stripe idzie kwota brutto. Ekran planów konta to `/account/plans` (`konfiguracja.EKRAN_PLANOW`): tam wraca kasa Stripe
(`?zakup=udany&sesja=…`, `?zakup=anulowany`) i portal rozliczeniowy (`?powrot=rozliczenia`); ten sam
ekran przyjmuje `?plan=…&okres=…` z rejestracji i podświetla wybrany plan.

Plany w katalogu (krotność pracy asystenta liczy się względem Personal Premium):

| Kod | Nazwa | Netto za miesiąc | Krotność pracy asystenta | Przydział kredytów na okres | Przestrzeń | Zadania naraz |
|---|---|---|---|---|---|---|
| `free` | Nexus Free | 0,00 zł | bez asystenta | 0 | bez przestrzeni plików | 0 |
| `standard` | Personal Standard | 8,50 zł | bez asystenta | 0 | 100 MB | 0 |
| `premium` | Personal Premium | 89,00 zł | ×1 | 4 000 | 1 GB | 4 |
| `professional` | Professional | 249,00 zł | ×5 | 20 000 | 2 GB | 8 |
| `ultra` | Ultra AI | 889,00 zł | ×20 | 80 000 | 2 GB | 8 |

Plany nadawane ręcznie przez administratora nie występują w cenniku, w Stripe ani na stronie planów:

| Kod | Nazwa | Zasada |
|---|---|---|
| `bez_limitu` | Właściciel | konto właściciela instalacji; limity tak wysokie, że o pracy rozstrzyga pojemność serwera; jeden przydział kredytów przy nadaniu |
| `pro_goscinny` | Pro-gościnny | uprawnienia i limity jak Professional, bez płatności i bez daty końca; kredyty planu Professional dopisywane co miesiąc ([ADR-0015](../../../adr/nexus-home/0015-accounts-starter-and-plan-pro-guest.md)); aplikacje widzą go jako `professional` |

Plany płatne (wszystkie poza `free`) kupuje się w Stripe po cenie wskazanej kluczem wyszukiwania
(`konfiguracja.KLUCZE_CEN`); kwota ceny w Stripe musi zgadzać się z kwotą z katalogu, inaczej kasa
odpowiada 409.

| Krok | Trasa | Co się dzieje |
|---|---|---|
| Potwierdzenie kwoty | ekran przed `POST /checkout` | okno z ceną netto, VAT (stawka z konfiguracji) i kwotą brutto; użytkownik zatwierdza kwotę brutto, a żądanie niesie `zgoda_kwota_brutto: true` i `kwota_brutto_gr`; serwer odrzuca zakup bez zgody (422), a kwotę różną od wyliczonej — kodem 409 |
| Wybór planu | `POST /checkout` | zgody z żądania zapisane w rejestrze (`kasa`, `natychmiastowe-wykonanie`, `kwota-brutto` z brzmieniem zatwierdzonej kwoty); sesja Checkout bez `automatic_tax`, z ceną Stripe brutto `mode: "subscription"`; klient Stripe z e-mailem, nazwą (firma, bez niej nazwa konta), adresem rozliczeniowym i NIP-em z profilu (`customer.address`, numer `eu_vat` jako `PL` i cyfry); klient założony wcześniej dostaje brakujące dane przy kolejnym zakupie, istniejących nie nadpisujemy |
| Płatność | Stripe Checkout | opłata za plan (jedna pozycja, ilość 1); kod rabatowy z żądania albo pole kodu promocyjnego w kasie |
| Powrót | `POST /powrot` | stan subskrypcji wprost ze Stripe, ze znacznikiem chwili odpowiedzi |
| Zmiana planu | `POST /checkout` przy opłaconym planie | portal rozliczeniowy z wybraną ceną i kodem rabatowym (`subscription_update_confirm`) |
| Rezygnacja | `POST /rezygnacja` | portal na `subscription_cancel` |
| Przedłużenie dostępu | `POST /doladowanie/checkout` | `mode: "payment"`, pozycja z kwoty brutto (`price_data`, bez `tax_behavior`); kredyty dopisuje webhook |

Druga sesja Checkout założyłaby drugą subskrypcję, dlatego zmiana opłaconego planu idzie przez portal
rozliczeniowy.

Stany brzegowe rozstrzyga `payments/states.py`; serwer podaje tytuł, komunikat i kod działania
(`wybierz_plan`, `portal`, `zaplac_fakture`, `brak`):

| Kod stanu | Kiedy |
|---|---|
| `sprzedaz_wylaczona` | brak klucza Stripe; zakup i kupon kończą się 409 |
| `plan_bezplatny` | konto bez zakupu: plan Nexus Free |
| `plan_aktywny` | `active`, `trialing` |
| `platnosc_niedokonczona` | `incomplete` |
| `platnosc_odrzucona` | `past_due`, `unpaid` — zapłata faktury albo poprawa karty |
| `subskrypcja_wygasla` | `canceled` albo zamknięty okres bez odnowienia; komunikat podaje dzień końca zachowania danych (rozdz. „Brak opłaty i usunięcie konta”) |
| `rezygnacja_zlozona` | rezygnacja na koniec okresu (rozstrzyga przed `subskrypcja_wygasla`) |

---

## 6. Mapa zdarzeń Stripe, ponawianie i kontrola

Kolejność: **zapis zdarzenia prowadzi do zmiana stanu prowadzi do zamknięcie wpisu**. Ponowne doręczenie zdarzenia
przetworzonego kończy się odpowiedzią `{"duplikat": true}` bez zmian w bazie.

| Zdarzenie | Skutek |
|---|---|
| `checkout.session.completed` | powiązanie konta z klientem i subskrypcją Stripe; sesja z metadaną `doladowanie` — kredyty z wpłaconej kwoty (`zakup`) |
| `checkout.session.async_payment_succeeded` | płatność odroczona sesji rozliczona po jej zamknięciu: doładowanie dostaje kredyty tutaj (raz na sesję) |
| `customer.subscription.created`, `.updated` | plan (rozpoznany po cenie), okres, stan, rezygnacja; zdarzenie starsze od zastosowanego nie cofa stanu; przy rezygnacji na koniec okresu wiadomość `rezygnacja-przyjeta` |
| `customer.subscription.deleted` | stan `anulowana`, plan domyślny; wiadomość `plan-zakonczony` (nie dla subskrypcji, która nigdy nie została opłacona) |
| `invoice.upcoming` | bez zmiany stanu; wiadomość `odnowienie-zapowiedz` dla rozpoznanej subskrypcji planu |
| `invoice.paid` | faktura w historii; przy fakturze subskrypcji przydział kredytów (`odnowienie`), raz na fakturę; wiadomość `plan-aktywny` (zakup, zmiana planu) albo `platnosc-przyjeta` (odnowienie) |
| `invoice.payment_failed`, `invoice.payment_action_required` | faktura w historii; wiadomość `platnosc-nieudana` (dla faktur subskrypcji; osobna wiadomość, gdy bank prosi o potwierdzenie) |

Wiadomości o planie i płatnościach (`payments/notifications.py`) trafiają do kolejki poczty systemowej
z kluczem zdarzenia (`poczta_kolejka.klucz`): ponowione zdarzenie Stripe i drugie zdarzenie o tym samym
obiekcie nie wysyłają ich drugi raz. Błąd kolejkowania idzie do dziennika i nie wycofuje przydziału
kredytów ani zmiany planu. Wiadomość `dostep-wyczerpany` wysyła księga kredytów (`aplikacje.obciaz`) raz,
gdy zgłoszone obciążenie zmniejsza saldo poniżej progu zlecenia; przedłużenie dostępu kwotą
(`checkout.session.completed` z metadaną `doladowanie`) daje `platnosc-przyjeta`.

Konto Stripe jest wspólne z innymi produktami Danaco. Konto wskazuje wyłącznie identyfikator
(UUID z łącznikami) istniejącego konta Home w `metadata.uzytkownik`, `client_reference_id` albo w
metadanych subskrypcji na fakturze; adres e-mail konta nie wskazuje. Konto z zapisanym klientem Stripe
przyjmuje tylko jego zdarzenia, a konto bez zapisanego klienta przyjmuje klienta ze zdarzenia, o ile nie
jest on zapisany przy innym koncie Home ([ADR-0007](../../../adr/nexus-home/0007-events-stripe-only-after-uuid-and-client.md)).
Zdarzenie bez konta dostaje stan `pominiete` i niczego nie zmienia; obce zdarzenie traci zapisany ładunek.

Zdarzenie z błędem (`blad`) albo przerwane (`przyjete`, `w_toku` dłużej niż 10 minut) przejmuje ponowne
doręczenie Stripe albo ponowienie w usłudze (po przerwie 1, 5, 15, 60… minut; po 8 próbach `porzucone`).
Każdy proces usługi co 5 minut sam ponawia takie zdarzenia (`zdarzenia.petla_ponowien`, przejęcie
atomowe); `nexus-home-cli platnosci ponow` robi to samo od razu. `nexus-home-cli platnosci kontrola`
wypisuje liczbę zdarzeń z błędem, porzuconych i osieroconych oraz płatności starsze niż godzina bez
przydziału kredytów (identyfikatory Stripe, bez danych osobowych) i kończy się kodem 1, gdy coś wymaga
uwagi. Cyklicznie uruchamia ją, razem z pozostałymi kontrolami, `nexus-home-cli kontrola`
([Runbook](../runbook.md), rozdz. „Kontrole stanu”).

---

## 7. Brak opłaty i usunięcie konta

Zasady usunięcia konta, zachowania danych po braku opłaty i poczty bez limitów ([ADR-0012](../../../adr/nexus-home/0012-immediate-deletion-accounts.md),
[ADR-0013](../../../adr/nexus-home/0013-missing-fees-30-days-behavior-data.md)).

| Sytuacja | Skutek |
|---|---|
| subskrypcja przechodzi w `anulowana` (Stripe wyczerpał ponowienia płatności albo plan skończył się po rezygnacji) | przegląd zapisuje `wygasla_at`; konto pracuje na planie `free`; 30-dniowy okres zachowania danych (`nexus_home/behavior_data.py`) |
| opłacenie planu w tym czasie | status `aktywna` z webhooka, przegląd zeruje odliczanie |
| po 30 dniach | zdarzenie `dane_ponad_plan_do_usuniecia` do Nexusa, Sync i Mail z limitami planu `free`; konto, skrzynka i poczta zostają (poczta bez limitów także w planie bezpłatnym) |
| plan ręczny (`bez_limitu`, `pro_goscinny`) | brak opłaty go nie dotyczy |
| usunięcie konta przez użytkownika | subskrypcja kończy się w Stripe natychmiast (`anuluj_subskrypcje`, `DELETE /v1/subscriptions/{id}` bez ostatniej faktury i zwrotu; gdy Stripe nie odpowie, konto zostaje); konto znika bez karencji; subskrypcja i faktury zostają w rozliczeniach |

---

## 8. Zmienne środowiskowe

W repozytorium nie ma żadnego klucza, sekretu webhooka ani identyfikatora ceny.

| Zmienna | Znaczenie |
|---|---|
| `DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE` | plik z kluczem tajnym (`sk_…`, prawa 600); ma pierwszeństwo przed `…_STRIPE_KLUCZ`; pusty klucz wyłącza sprzedaż |
| `DANACO_NEXUS_1_HOME_PAYMENTS_WEBHOOK_SECRET_FILE` | plik z sekretem podpisu webhooka (`whsec_…`); ma pierwszeństwo przed `…_WEBHOOK_SEKRET` |
| `DANACO_NEXUS_1_HOME_PAYMENTS_PRICES` | `plan:okres=klucz_wyszukiwania;…` — nadpisanie kluczy wyszukiwania cen Stripe (domyślnie `KLUCZE_CEN`: `nexus_<plan>_month_brutto`, `nexus_<plan>_year_brutto`; ceny brutto, więc osobne od cen netto Nexus 2.0); wpis `pakiet:<kod>` jest pomijany z ostrzeżeniem; plany ręczne nie mają ceny w Stripe |
| `DANACO_NEXUS_1_HOME_PAYMENTS_CURRENCY` | waluta rozliczeń (domyślnie `pln`) |
| `DANACO_NEXUS_1_HOME_PAYMENTS_RATE_VAT` | stawka VAT w procentach (0–100, domyślnie 23) doliczana do cen netto; z niej liczą się ceny brutto w cenniku, ekranie potwierdzenia, cenach Stripe i kwotach doładowania |
| `DANACO_NEXUS_1_HOME_PAYMENTS_API_URL`, `…_WERSJA_API`, `…_TIMEOUT_S` | adres API Stripe, nagłówek `Stripe-Version` (pusty — wersja konta), limit czasu wywołania (20 s) |
| `DANACO_NEXUS_1_HOME_PAYMENTS_ADDRESS_RETURN` | adres bazowy powrotu ze Stripe; pusty — `DANACO_NEXUS_1_HOME_PUBLIC_URL` |

Pusta wartość `…_PLIK` znaczy „nie ma pliku”: tak plik etapu wyłącza sprzedaż, przykrywając wpis
ustawiony w `.env`.

---

## 9. Konfiguracja produktów, cen i webhooka w Stripe

1. **Produkty i ceny** zakłada `deploy/stripe-zaloz-produkty.py` dla planów płatnych z katalogu
   (idempotentnie, po znaczniku `metadata.nexus`; klucz wyłącznie z
   `DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE`). Ceny dostają klucze wyszukiwania z `KLUCZE_CEN` (z przyrostkiem
   `_brutto`), kwoty brutto — z katalogu (netto) i stawki VAT; cena istniejąca z inną kwotą zostaje, a klucz
   przechodzi na nową (`transfer_lookup_key`). Stripe Tax nie jest włączany, a rejestracja VAT w Stripe nie jest
   potrzebna. Subskrypcje założone, gdy Stripe liczył VAT (cena netto z `automatic_tax`), przenosi na ceny brutto
   bez Stripe Tax od razu polecenie `nexus-home-cli subskrypcje-brutto` (tryb próbny, `--wykonaj` wykonuje zmiany;
   opis i kolejność w [runbooku](../runbook.md), rozdz. „Przeniesienie subskrypcji na ceny brutto bez Stripe Tax”, oraz w [ADR-0017](../../../adr/nexus-home/0017-move-subscription-on-prices-gross.md)).
   Skrypt `deploy/stripe-zaloz-produkty.py` zakłada same ceny, tą samą funkcją; opcja `--na-sucho` pokazuje plan bez zmian.
2. **Portal rozliczeniowy** (Settings prowadzi do Billing prowadzi do Customer portal): zmiana metody płatności, rezygnacja,
   faktury, język polski. **Faktury**: automatyczne wystawianie i PDF.
3. **Kupony**: kod promocyjny (moduł szuka przez `/v1/promotion_codes`, kupon dociąga z
   `/v1/coupons/{id}`).
4. **Webhook** (Developers prowadzi do Webhooks): adres `https://danaco-nexus.pl/api/account/payments/webhook` i
   zdarzenia z `zdarzenia.OBSLUGIWANE` (rozdz. „Mapa zdarzeń Stripe, ponawianie i kontrola”). Sekret do pliku
   `DANACO_NEXUS_1_HOME_PAYMENTS_WEBHOOK_SECRET_FILE`. Przełączenie adresu z punktu Nexusa na punkt Nexus Home w
   panelu Stripe wykonuje właściciel.
5. **Restart API**: katalog planów i kwoty wczytują się przy starcie.

Próba na koncie testowym Stripe: `stripe listen --events … --forward-to
http://127.0.0.1:<port>/api/account/payments/webhook`, klucz w `STRIPE_API_KEY`, nigdy w poleceniu.

---

## 10. Plan w aplikacjach: decyzja dostępu i limity

Tokeny logowania (`id_token`, `/oauth/userinfo`) niosą wyłącznie tożsamość konta (decyzja Danaco Official
z 15.11.2026). Plan aplikacja odczytuje z odpowiedzi `/api/access/me` i `/api/access/accounts/{sub}`
(`dostep.ocen_dostep`):

| Pole | Wartość |
|---|---|
| `plan` | obowiązujący kod planu (`free`, `standard`, `premium`, `professional`, `ultra`, `bez_limitu`); plan `pro_goscinny` występuje jako `professional`; `null` dla konta zablokowanego lub nieznanego |
| `nexus_active` | `true` dla planu z asystentem (`premium`, `professional`, `ultra`, `bez_limitu`) przy opłaconej subskrypcji (`aktywna`, `zalegla`) albo przy planie ręcznym |
| `nexus_uslugi` | usługi planu (`agent` — asystent Nexus) |
| `nexus_krotnosc_agenta` | krotność pracy asystenta z katalogu |
| `aplikacje` | aplikacje, do których konto ma dostęp (każde aktywne konto ma wszystkie) |
| `grupa` | zawsze `null` — pole zostaje dla zgodności aplikacji |

Limity planu (`uprawnienia.limity_uzytkownika`: zadania naraz, przestrzeń, skrzynki, wersje,
synchronizacja, automatyzacje, liczba kont) podaje `GET /api/account/payments/subscription` w polu
`limity`; egzekwują je aplikacje. Rozmiar jednego pliku nie jest cechą planu — to ustawienie serwera
aplikacji. Aplikacje pytają też serwer kluczem aplikacji: `GET /api/access/accounts/{id}/settlement`
(plan, usługi, limity, saldo), `POST …/kredyty/przed-zleceniem` i `POST …/kredyty/obciazenia`
([Integracja aplikacji](../integration-app.md)).

---

## 11. Przeniesienie z bazy Nexusa

`nexus-home-cli przenies-konta [--proba]` (adres bazy Nexusa w `--z` albo
`DANACO_NEXUS_1_HOME_SOURCE_DATABASE_URL`) przenosi konta, ich zgody, subskrypcje, saldo i księgę kredytów oraz
logowania aplikacji (urządzenia, rodziny i tokeny odświeżania OIDC). Baza Nexusa jest tylko czytana,
zapis idzie w jednej transakcji, istniejące klucze są pomijane (ponowne uruchomienie niczego nie
powiela), a wyjście podaje same liczby wierszy. Konta gości (adresy w domenie
`goscie.danaco-nexus.local`) nie przechodzą, więc nie przechodzą też ich subskrypcje i kredyty. Zajęty
adres e-mail, zajęty klucz subskrypcji albo zajęty obiekt Stripe przydziału przerywa całość bez zapisu.

`nexus-home-cli plany-platformy [--wykonaj]` przenosi bazę na obecne plany w jednej transakcji: kody
dawnych planów w subskrypcjach i kontach zamienia na odpowiedniki z `plany.DAWNE_PLANY` (`osobisty` prowadzi do
`premium`, `pro` prowadzi do `professional`, `zespol` prowadzi do `professional`), subskrypcje w stanie `probna` przestawia
na `aktywna`, usuwa konta gości bez płatności oraz dawne tabele grup i kolumnę `miejsca` subskrypcji.
Bez `--wykonaj` pokazuje zmiany i wycofuje je na końcu. Uruchamia się po wdrożeniu wersji, a przed
startem API.

---

## 12. Testy

```bash
cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync --extra test
danaco-quality-check . --json
```

Testy nie łączą się z siecią: `AtrapaStripe` zastępuje klienta Stripe, `httpx.MockTransport` —
transport `KlientHttpStripe`, a zdarzenia webhooka są podpisywane sekretem testowym. Warianty
PostgreSQL (`test_payments_race.py`, równoległe doręczenia, przeniesienie) wymagają
`DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL` — adresu serwera testowego, na którym testy zakładają i usuwają własne
bazy. Gdy zmienna nie jest ustawiona, a Docker jest dostępny, `services/nexus-home/tests/conftest.py` uruchamia na
czas sesji własny kontener `nexus-home-test-<losowy sufiks>` (obraz z `DANACO_NEXUS_1_HOME_TEST_POSTGRES_IMAGE`,
domyślnie `postgres:18-alpine`; port losowy tylko na `127.0.0.1`; dane w pamięci, bez woluminu) i usuwa go po sesji.
Pomiar wyścigu bez wstrzymania włącza `DANACO_NEXUS_1_HOME_TEST_RACE_RUNS`.

---

## 13. Zasady bezpieczeństwa

- Publiczny jest wyłącznie cennik; żadne jego pole nie dotyczy konta.
- Klucze i sekrety pochodzą wyłącznie ze środowiska albo z plików 600; nic nie trafia do repozytorium,
  odpowiedzi API ani dziennika (komunikaty Stripe dla programisty idą do dziennika, użytkownik dostaje
  polski komunikat; treść błędu karty — tylko `card_error`).
- Cenę rozstrzyga serwer: żądanie niesie kod planu, okres i kod rabatowy.
- Webhook działa bez sesji i ciasteczek; brak albo zły podpis oraz znacznik czasu poza oknem 300 s dają
  400, zanim treść zostanie rozebrana.
- Idempotencja: identyfikator zdarzenia jest kluczem głównym dziennika, jeden przydział przypada na
  obiekt Stripe (indeks unikalny `klucz_stripe`), a stan subskrypcji zmienia tylko zdarzenie nie starsze
  niż zastosowane — pod blokadą wiersza (`SELECT … FOR UPDATE`), z zapisem wyłącznie zmienionych pól.

---

## 14. Czego Nexus Home jeszcze nie robi

| Brak | Gdzie dziś | Kiedy |
|---|---|---|
| Doręczenie wiadomości o planie i płatnościach niezweryfikowane próbą na serwerze poczty (SPF, DKIM, DMARC) [DO DECYZJI OPERATORA] | — | próba doręczenia na stagingu (`nexus-home-cli poczta kontrola`, potem zakup próbny) |
| Które wiadomości kont i płatności wysyła Home, a które poczta Stripe (zapowiedź odnowienia i ostrzeżenie o 85 % dostępu są w kodzie; „plan wznowiony” i „nowe logowanie” wychodzą domyślnie; „pierwsze zadanie” wysyła Nexus) | [Poczta systemowa](../mail-system.md) | rozstrzygnięte |
| Cennik pracy agenta (żetony, narzędzia, maszyny) i limit zadań naraz | Nexus | zostaje w aplikacji; Nexus Home prowadzi księgę |
| Limity stron, pułapy przebiegu, limit chmury Nextcloud | Nexus | zostają w aplikacji |
| Potwierdzenie w panelu Stripe: adres webhooka Nexus Home i zdarzenia (między innymi `checkout.session.async_payment_succeeded`), klucz i ceny na etapie, zakup próbny | — | właściciel (dostęp do Stripe) |

---

*Koniec dokumentu. Plany i płatności — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
