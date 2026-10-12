# Plany i płatności Nexus Home: subskrypcje Stripe, kredyty i limity planów

| | |
|---|---|
| **Zakres** | `backend/nexus_home/platnosci/`, `backend/nexus_home/models/platnosci.py`, `backend/nexus_home/api/platnosci.py`, `backend/nexus_home/oidc/roszczenia.py`, `backend/tests/test_platnosci.py`, `test_platnosci_wyscig.py`, `test_kredyty.py`, `deploy/stripe-zaloz-produkty.py` |
| **Treść wiążąca cennika** | `backend/nexus_home/platnosci/plany.py` (`KATALOG`) — jedyne źródło nazw, kwot, krotności pracy asystenta, przydziałów kredytów i limitów |
| **Kredyty** | [`KREDYTY.md`](KREDYTY.md) — przydziały, obciążenie i zasady księgi |
| **Pochodzenie** | moduł Płatności Nexusa (`nexus/kod` 7f45506d), przeniesiony z historią git do Nexus Home 07.10.2026 i rozwijany tutaj |
| **Status** | Kod i testy w Nexus Home. Stan wdrożenia (klucze i ceny w Stripe, adres i zdarzenia webhooka w panelu Stripe, zakup próbny) potwierdza właściciel w panelu Stripe; dokument nie deklaruje go jako faktu |
| **Data** | 2026-10-11 |

## Spis treści

1. [Zasada: plan dla całego konta, wyłącznie w Nexus Home](#1-zasada-plan-dla-całego-konta-wyłącznie-w-nexus-home)
2. [Decyzja: bez biblioteki `stripe`](#2-decyzja-bez-biblioteki-stripe)
3. [Model danych](#3-model-danych)
4. [Wykaz tras](#4-wykaz-tras)
5. [Ścieżka zakupu i stany brzegowe](#5-ścieżka-zakupu-i-stany-brzegowe)
6. [Mapa zdarzeń Stripe, ponawianie i kontrola](#6-mapa-zdarzeń-stripe-ponawianie-i-kontrola)
7. [Zmienne środowiskowe](#7-zmienne-środowiskowe)
8. [Konfiguracja produktów, cen i webhooka w Stripe](#8-konfiguracja-produktów-cen-i-webhooka-w-stripe)
9. [Plan w aplikacjach: oświadczenia tokenu i limity](#9-plan-w-aplikacjach-oświadczenia-tokenu-i-limity)
10. [Przeniesienie z bazy Nexusa](#10-przeniesienie-z-bazy-nexusa)
11. [Testy](#11-testy)
12. [Zasady bezpieczeństwa](#12-zasady-bezpieczeństwa)
13. [Czego Nexus Home jeszcze nie robi](#13-czego-nexus-home-jeszcze-nie-robi)

## 1. Zasada: plan dla całego konta, wyłącznie w Nexus Home

Decyzja właściciela: plany i płatności są wyłącznie w Nexus Home, a plan wybiera się dla całego
konta. Aplikacje (Nexus, Nexus One, Nexus Mail) niczego nie sprzedają — plan konta dostają
w oświadczeniach tokenu OIDC, a limity planu z API Nexus Home (rozdz. 9). Subskrypcja
i kredyty są kluczowane identyfikatorem konta (`portal_users.id`).

## 2. Decyzja: bez biblioteki `stripe`

Nexus Home rozmawia ze Stripe przez publiczne API REST na `httpx` (zależność projektu,
`backend/pyproject.toml`). Dostęp opisuje protokół `KlientStripe`
(`backend/nexus_home/platnosci/klient.py`) z implementacją `KlientHttpStripe`:

- testy podstawiają atrapę protokołu (kształt odpowiedzi jak w oficjalnym API Stripe) i nie
  dotykają sieci; obiekt przypisany do `app.state.platnosci_klient` ma pierwszeństwo przed
  implementacją HTTP,
- żądania POST idą formularzem (`application/x-www-form-urlencoded`), pola zagnieżdżone spłaszcza
  `koduj_formularz` (`line_items[0][price]`),
- podpis webhooka weryfikuje `platnosci/podpis.py` (`hmac`, `hashlib`) na surowych bajtach treści,
  z oknem 300 s i obsługą kilku podpisów `v1`.

## 3. Model danych

Tabele powstają w `Database.create_schema()`; rejestruje je `nexus_home/models/` (pakiet
importuje wszystkie moduły modeli). Kwoty są w **groszach** (liczby całkowite).

| Tabela | Klasa | Zawartość |
|---|---|---|
| `platnosci_plany` | `Plan` | katalog planów z kwotami z `plany.py` (`synchronizuj_plany` przy starcie API; plany spoza katalogu zostają wyłączone) |
| `platnosci_subskrypcje` | `Subskrypcja` | `uzytkownik` (identyfikator konta, unikalny), `plan_kod`, `status`, `okres` (`miesiac` albo `rok`), klient i subskrypcja Stripe, `okres_od`, `okres_do`, `anuluj_na_koniec`, `kupon`, `zdarzenie_at` |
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

Okresu próbnego w sprzedaży nie ma; subskrypcja Stripe w stanie `trialing`, założona przed zmianą planów, działa jak opłacona. Nieznany stan Stripe daje `niepelna`.

## 4. Wykaz tras

Sesji konta Nexus Home (ciasteczko `NEXUS_HOME_COOKIE_NAME`) wymagają wszystkie trasy poza
webhookiem i publicznym cennikiem; trasy zmieniające stan wymagają też nagłówka
`X-Nexus-Request: 1` (CSRF).

| Metoda | Trasa | Ochrona | Działanie |
|---|---|---|---|
| GET | `/api/konto/platnosci/cennik` | **brak** | Plany z kwotami netto i brutto, krotność pracy asystenta, przydział kredytów, przestrzeń, limity, możliwość zakupu, kwoty przedłużenia dostępu |
| GET | `/api/konto/platnosci/plany` | sesja | Cennik i `subskrypcja` konta ze stanem sprzedaży |
| GET | `/api/konto/platnosci/subskrypcja` | sesja | Subskrypcja, limity planu, `stan`, zaległa faktura |
| POST | `/api/konto/platnosci/checkout` | sesja + CSRF | Zakup planu; przy opłaconym planie `tryb: "portal"` i adres zmiany planu. Wymaga `zgoda_regulamin` i `zgoda_natychmiastowe` (bez obu `422`, Stripe nietknięty); zgody trafiają do rejestru z wersjami dokumentów |
| POST | `/api/konto/platnosci/portal` | sesja + CSRF | Sesja portalu rozliczeniowego Stripe |
| POST | `/api/konto/platnosci/rezygnacja` | sesja + CSRF | Portal otwarty na rezygnacji |
| POST | `/api/konto/platnosci/kupon` | sesja + CSRF | Sprawdzenie kodu rabatowego |
| POST | `/api/konto/platnosci/powrot` | sesja + CSRF | Uzgodnienie stanu po powrocie z kasy, bez czekania na webhook |
| GET | `/api/konto/platnosci/faktury` | sesja | Faktury; `?odswiez=1` pobiera je najpierw ze Stripe |
| GET | `/api/konto/platnosci/kredyty` | sesja | Wykorzystanie dostępu (udział 0–1, stan słowny, historia bez wartości) i możliwość przedłużenia |
| POST | `/api/konto/platnosci/doladowanie/checkout` | sesja + CSRF | Przedłużenie dostępu kwotą z cennika (20, 50, 100, 150, 200 zł); tylko w planach z asystentem; te same dwie zgody co przy zakupie planu |
| POST | `/api/konto/platnosci/webhook` | podpis Stripe | Zdarzenia Stripe; bez sesji i ciasteczek, treść najwyżej 1 MB (`413` powyżej) |

Kody warte uwagi: `409` — sprzedaż niewłączona, plan bezpłatny, spoza sprzedaży albo już aktywny,
brak zakupu, rezygnacja już złożona, przedłużenie dostępu w planie bez asystenta; `400` — nieznany
plan albo okres, kwota spoza cennika, nieważny kupon, zły podpis webhooka.

## 5. Ścieżka zakupu i stany brzegowe

Cennik jest jeden: katalog `KATALOG` z `plany.py`; publiczny cennik i ekran planów konta biorą
z niego nazwy, zakresy i kwoty. Kwoty są netto, brutto liczy się ze stawki VAT 23 %, a rok to
11 × cena miesięczna. Ekran planów konta to `/konto/plany` na stronie Nexus Home
(`konfiguracja.EKRAN_PLANOW`): tam wraca kasa Stripe (`?zakup=udany&sesja=…`, `?zakup=anulowany`)
i portal rozliczeniowy (`?powrot=rozliczenia`).

Plany w katalogu (zestawienie z `KATALOG`; krotność pracy asystenta liczy się względem Personal Premium):

| Kod | Nazwa | Netto za miesiąc | Krotność pracy asystenta | Przydział kredytów na okres | Przestrzeń | Zadania naraz |
|---|---|---|---|---|---|---|
| `free` | Nexus Free | 0,00 zł | bez asystenta | 0 | bez przestrzeni plików | 0 |
| `standard` | Personal Standard | 8,50 zł | bez asystenta | 0 | 100 MB | 0 |
| `premium` | Personal Premium | 89,00 zł | ×1 | 4 000 | 1 GB | 4 |
| `professional` | Professional | 249,00 zł | ×5 | 20 000 | 2 GB | 8 |
| `ultra` | Ultra AI | 889,00 zł | ×20 | 80 000 | 2 GB | 8 |

Plany płatne (wszystkie poza `free`) kupuje się w Stripe po cenie wskazanej kluczem wyszukiwania
(`konfiguracja.KLUCZE_CEN`); kwota ceny w Stripe musi zgadzać się z kwotą z katalogu, inaczej kasa
odpowiada `409`. Plan `bez_limitu` („Właściciel”) nadaje się ręcznie subskrypcją konta — nie ma go
w cenniku ani w Stripe.

| Krok | Trasa | Co się dzieje |
|---|---|---|
| Wybór planu | `POST /checkout` | zgody z żądania zapisane w rejestrze (`kasa`, `natychmiastowe-wykonanie`); sesja Checkout `mode: "subscription"`; klient Stripe z e-mailem, nazwą (firma, bez niej nazwa konta), adresem rozliczeniowym i NIP-em z profilu konta (`customer.address`, numer `eu_vat` jako `PL` i cyfry; klient założony wcześniej dostaje brakujące dane przy kolejnym zakupie, istniejących nie nadpisujemy) |
| Płatność | Stripe Checkout | opłata za plan (jedna pozycja, ilość 1); kod rabatowy z żądania albo pole kodu promocyjnego w kasie |
| Powrót | `POST /powrot` | stan subskrypcji wprost ze Stripe, ze znacznikiem chwili odpowiedzi |
| Zmiana planu | `POST /checkout` przy opłaconym planie | portal rozliczeniowy z wybraną ceną i kodem rabatowym (`subscription_update_confirm`) |
| Rezygnacja | `POST /rezygnacja` | portal na `subscription_cancel` |
| Przedłużenie dostępu | `POST /doladowanie/checkout` | `mode: "payment"`, pozycja z kwoty (`price_data`); kredyty dopisuje webhook |

Druga sesja Checkout założyłaby drugą subskrypcję, dlatego zmiana opłaconego planu idzie przez
portal rozliczeniowy.

Stany brzegowe rozstrzyga `platnosci/stany.py`; serwer podaje tytuł, komunikat i kod działania
(`wybierz_plan`, `portal`, `zaplac_fakture`, `brak`):

| Kod stanu | Kiedy |
|---|---|
| `sprzedaz_wylaczona` | brak klucza Stripe; zakup i kupon kończą się `409` |
| `plan_bezplatny` | konto bez zakupu: plan Nexus Free |
| `plan_aktywny` | `active`, `trialing` |
| `platnosc_niedokonczona` | `incomplete` |
| `platnosc_odrzucona` | `past_due`, `unpaid` — zapłata faktury albo poprawa karty |
| `subskrypcja_wygasla` | `canceled` albo zamknięty okres bez odnowienia |
| `rezygnacja_zlozona` | rezygnacja na koniec okresu (rozstrzyga przed `subskrypcja_wygasla`) |

## 6. Mapa zdarzeń Stripe, ponawianie i kontrola

Kolejność: **zapis zdarzenia → zmiana stanu → zamknięcie wpisu**. Ponowne doręczenie
zdarzenia przetworzonego kończy się odpowiedzią `{"duplikat": true}` bez zmian w bazie.

| Zdarzenie | Skutek |
|---|---|
| `checkout.session.completed` | powiązanie konta z klientem i subskrypcją Stripe; sesja z metadaną `doladowanie` — kredyty z wpłaconej kwoty (`zakup`) |
| `checkout.session.async_payment_succeeded` | płatność odroczona sesji rozliczona po jej zamknięciu: doładowanie dostaje kredyty tutaj (raz na sesję) |
| `customer.subscription.created`, `.updated` | plan (rozpoznany po cenie), okres, stan, rezygnacja; zdarzenie starsze od zastosowanego nie cofa stanu; przy rezygnacji na koniec okresu wiadomość `rezygnacja-przyjeta` |
| `customer.subscription.deleted` | stan `anulowana`, plan domyślny; wiadomość `plan-zakonczony` (nie dla subskrypcji, która nigdy nie została opłacona) |
| `invoice.upcoming` | bez zmiany stanu; wiadomość `odnowienie-zapowiedz` dla rozpoznanej subskrypcji planu |
| `invoice.paid` | faktura w historii; przy fakturze subskrypcji przydział kredytów (`odnowienie`), raz na fakturę; wiadomość `plan-aktywny` (zakup, zmiana planu) albo `platnosc-przyjeta` (odnowienie) |
| `invoice.payment_failed`, `invoice.payment_action_required` | faktura w historii; wiadomość `platnosc-nieudana` (dla faktur subskrypcji; osobna wiadomość, gdy bank prosi o potwierdzenie) |

Wiadomości o planie i płatnościach (`nexus_home/platnosci/powiadomienia.py`) trafiają do kolejki
poczty systemowej z kluczem zdarzenia (`poczta_kolejka.klucz`): ponowione zdarzenie Stripe i drugie
zdarzenie o tym samym obiekcie nie wysyłają ich drugi raz. Błąd kolejkowania idzie do dziennika
i nie wycofuje przydziału kredytów ani zmiany planu. Wiadomość `dostep-wyczerpany` wysyła księga
kredytów (`aplikacje.obciaz`) raz, gdy zgłoszone obciążenie schodzi saldo poniżej progu zlecenia;
przedłużenie dostępu kwotą (`checkout.session.completed` z metadaną `doladowanie`) daje `platnosc-przyjeta`.

Konto Stripe jest wspólne z innymi produktami Danaco. Konto wskazuje `metadata.uzytkownik`,
`client_reference_id`, metadane subskrypcji na fakturze albo klient Stripe zapisany
w `platnosci_subskrypcje`; liczy się tylko oznaczenie istniejącego konta (identyfikator z łącznikami
albo adres e-mail konta), a subskrypcja zawsze trafia pod identyfikator konta. Zdarzenie bez konta
dostaje stan `pominiete` i niczego nie zmienia; obce zdarzenie traci zapisany ładunek.

Zdarzenie z błędem (`blad`) albo przerwane (`przyjete`, `w_toku` dłużej niż 10 minut) przejmuje
ponowne doręczenie Stripe albo ponowienie w usłudze (po przerwie 1, 5, 15, 60… minut; po 8 próbach
`porzucone`). Każdy proces usługi co 5 minut sam ponawia takie zdarzenia (`zdarzenia.petla_ponowien`,
przejęcie atomowe); `nexus-home-cli platnosci ponow` robi to samo od razu. `nexus-home-cli platnosci
kontrola` wypisuje liczbę zdarzeń z błędem, porzuconych i osieroconych oraz płatności starsze niż
godzina bez przydziału kredytów (identyfikatory Stripe, bez danych osobowych) i kończy się kodem 1,
gdy coś wymaga uwagi. Cyklicznie uruchamia ją razem z kontrolami usuwania danych Sync i poczty
`nexus-home-cli kontrola` (szablony `platforma/jednostki/szablony/danaco-nexus-home-kontrola.*.szablon` w repozytorium głównym,
co godzinę, `OnFailure=` wysyła powiadomienie e-mail; timer działa po instalacji i włączeniu przez platformę).

**Brak opłaty i usunięcie konta (decyzje 35–37).** Subskrypcja `anulowana` (Stripe wyczerpał ponowienia
płatności albo plan skończył się po rezygnacji) uruchamia 30-dniowy okres zachowania danych
(`Subskrypcja.wygasla_at`, `nexus_home/zachowanie_danych.py`, ADR-0013): opłacenie planu w tym czasie zeruje
odliczanie, a po nim Home zgłasza Nexusowi, Sync i Mail zdarzenie `dane_ponad_plan_do_usuniecia` z limitami planu
`free`; konto, skrzynka i poczta zostają (poczta bez limitów także w planie bezpłatnym). Usunięcie konta przez
użytkownika kończy odnawianą subskrypcję w Stripe natychmiast (`anuluj_subskrypcje`, `DELETE /v1/subscriptions/{id}`
bez ostatniej faktury i zwrotu) i usuwa konto bez karencji (ADR-0012); subskrypcja i faktury zostają w rozliczeniach.

## 7. Zmienne środowiskowe

W repozytorium nie ma żadnego klucza, sekretu webhooka ani identyfikatora ceny.

| Zmienna | Znaczenie |
|---|---|
| `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK` | Plik z kluczem tajnym (`sk_…`, prawa 600); ma pierwszeństwo przed `…_STRIPE_KLUCZ`. Pusty klucz = sprzedaż wyłączona |
| `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK` | Plik z sekretem podpisu webhooka (`whsec_…`); ma pierwszeństwo przed `…_WEBHOOK_SEKRET` |
| `NEXUS_HOME_PLATNOSCI_CENY` | `plan:okres=klucz_wyszukiwania;…` — nadpisanie kluczy wyszukiwania cen Stripe (domyślnie `KLUCZE_CEN`: `nexus_<plan>_month`, `nexus_<plan>_year`); wpis `pakiet:<kod>` jest pomijany z ostrzeżeniem; plan `bez_limitu` nie ma ceny w Stripe i tej zmiennej nie dotyczy |
| `NEXUS_HOME_PLATNOSCI_WALUTA` | Waluta rozliczeń (domyślnie `pln`) |
| `NEXUS_HOME_PLATNOSCI_API_URL`, `…_WERSJA_API`, `…_TIMEOUT_S` | Adres API Stripe, nagłówek `Stripe-Version` (pusty = wersja konta), limit czasu wywołania (20 s) |
| `NEXUS_HOME_PLATNOSCI_ADRES_POWROTU` | Adres bazowy powrotu ze Stripe; pusty = `NEXUS_HOME_PUBLIC_URL` |

Pusta wartość `…_PLIK` znaczy „nie ma pliku” — tak plik etapu wyłącza sprzedaż, przykrywając
wpis ustawiony w `.env`.

## 8. Konfiguracja produktów, cen i webhooka w Stripe

1. **Produkty i ceny** zakłada `deploy/stripe-zaloz-produkty.py` dla planów płatnych z katalogu
   (idempotentnie, po znaczniku `metadata.nexus`; klucz wyłącznie z
   `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK`). Ceny dostają klucze wyszukiwania z `KLUCZE_CEN`,
   kwoty netto — z katalogu; cena istniejąca z inną kwotą zostaje, a klucz przechodzi na nową
   (`transfer_lookup_key`). `--na-sucho` pokazuje plan bez zmian.
2. **Portal rozliczeniowy** (*Settings → Billing → Customer portal*): zmiana metody płatności,
   rezygnacja, faktury, język polski. **Faktury**: automatyczne wystawianie i PDF.
3. **Kupony**: kod promocyjny (moduł szuka przez `/v1/promotion_codes`, kupon dociąga
   z `/v1/coupons/{id}`).
4. **Webhook** (*Developers → Webhooks*): adres `https://danaco-nexus.pl/api/konto/platnosci/webhook`
   i zdarzenia z `zdarzenia.OBSLUGIWANE` (rozdz. 6). Sekret do pliku
   `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK`. Przełączenie adresu z punktu Nexusa na punkt Nexus Home
   w panelu Stripe wykonuje właściciel.
5. **Restart API**: katalog planów i kwoty wczytują się przy starcie.

Próba na koncie testowym Stripe (`stripe listen --events … --forward-to
http://127.0.0.1:<port>/api/konto/platnosci/webhook`, klucz w `STRIPE_API_KEY`, nigdy w poleceniu).

## 9. Plan w aplikacjach: oświadczenia tokenu i limity

Oświadczenia `id_token` i `/oauth/userinfo` (`oidc/roszczenia.py`) niosą zawsze:

| Oświadczenie | Wartość |
|---|---|
| `nexus_plan` | kod planu z asystentem Nexus (`premium`, `professional`, `ultra`, `bez_limitu`) albo `null` |
| `nexus_active` | `true` dla planu z asystentem przy opłaconej subskrypcji (`aktywna`, `zalegla`) |
| `nexus_uslugi` | usługi planu (`agent` — asystent Nexus) |
| `nexus_krotnosc_agenta` | krotność pracy asystenta z katalogu |
| `nexus_apps` | aplikacje, do których konto ma dostęp (każde aktywne konto ma wszystkie) |
| `nexus_grupa` | zawsze `null` — pole zostaje dla zgodności aplikacji |

Limity planu (`uprawnienia.limity_uzytkownika`: zadania naraz, przestrzeń, skrzynki, wersje,
synchronizacja, automatyzacje, liczba kont) podaje `GET /api/konto/platnosci/subskrypcja` w polu
`limity`; egzekwują je aplikacje. Rozmiar jednego pliku nie jest cechą planu — to ustawienie serwera
aplikacji. Aplikacje pytają też serwer kluczem aplikacji: `GET /api/dostep/konta/{id}/rozliczenie`
(plan, usługi, limity, saldo), `POST …/kredyty/przed-zleceniem` i `POST …/kredyty/obciazenia`.

## 10. Przeniesienie z bazy Nexusa

`nexus-home-cli przenies-konta [--proba]` (adres bazy Nexusa w `--z` albo
`NEXUS_HOME_ZRODLO_DATABASE_URL`) przenosi konta, ich zgody, subskrypcje, saldo i księgę kredytów
oraz logowania aplikacji (urządzenia, rodziny i tokeny odświeżania OIDC). Baza Nexusa jest tylko
czytana, zapis idzie w jednej transakcji, istniejące klucze są pomijane (ponowne uruchomienie
niczego nie powiela), a wyjście podaje same liczby wierszy. Konta gości (adresy w domenie
`goscie.danaco-nexus.local`) nie przechodzą, więc nie przechodzą też ich subskrypcje i kredyty.
Zajęty adres e-mail, zajęty klucz subskrypcji albo zajęty obiekt Stripe przydziału przerywa całość
bez zapisu.

`nexus-home-cli plany-platformy [--wykonaj]` przenosi bazę na obecne plany w jednej transakcji: kody
dawnych planów w subskrypcjach i kontach zamienia na odpowiedniki z `plany.DAWNE_PLANY`
(`osobisty` → `premium`, `pro` → `professional`, `zespol` → `professional`), subskrypcje w stanie
`probna` przestawia na `aktywna`, usuwa konta gości bez płatności oraz dawne tabele grup
i kolumnę `miejsca` subskrypcji. Bez `--wykonaj` pokazuje zmiany i wycofuje je na końcu.
Uruchamia się po wdrożeniu wersji, a przed startem API.

## 11. Testy

```bash
cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync --extra test
bramka . --json
```

Testy nie łączą się z siecią: `AtrapaStripe` zastępuje klienta Stripe, `httpx.MockTransport` —
transport `KlientHttpStripe`, a zdarzenia webhooka są podpisywane sekretem testowym. Warianty
PostgreSQL (`test_platnosci_wyscig.py`, równoległe doręczenia, przeniesienie) wymagają
`NEXUS_HOME_TEST_POSTGRES_URL` — adresu serwera testowego, na którym testy zakładają i usuwają
własne bazy; pomiar wyścigu bez wstrzymania włącza `NEXUS_HOME_TEST_WYSCIG_PRZEBIEGI`.

## 12. Zasady bezpieczeństwa

- Publiczny jest wyłącznie cennik; żadne jego pole nie dotyczy konta.
- Klucze i sekrety wyłącznie ze środowiska albo z plików 600; nic nie trafia do repozytorium,
  odpowiedzi API ani dziennika (komunikaty Stripe dla programisty idą do dziennika, klient dostaje
  polski komunikat; treść błędu karty — tylko `card_error`).
- Cenę rozstrzyga serwer: żądanie niesie kod planu, okres i kod rabatowy.
- Webhook bez sesji i ciasteczek; brak albo zły podpis, znacznik czasu poza oknem 300 s — `400`,
  zanim treść zostanie rozebrana.
- Idempotencja: identyfikator zdarzenia jako klucz główny dziennika, jeden przydział na obiekt
  Stripe (indeks unikalny `klucz_stripe`), stan subskrypcji tylko ze zdarzenia nie starszego niż
  zastosowane — pod blokadą wiersza (`SELECT … FOR UPDATE`), z zapisem wyłącznie zmienionych pól.

## 13. Czego Nexus Home jeszcze nie robi

| Brak | Gdzie dziś | Kiedy |
|---|---|---|
| Doręczenie wiadomości o planie i płatnościach niezweryfikowane próbą na serwerze poczty (SPF, DKIM, DMARC) | — | próba doręczenia na przedsionku (`nexus-home-cli poczta kontrola`, potem zakup próbny) |
| Które wiadomości kont i płatności wysyła Home, a które poczta Stripe (zapowiedź odnowienia i ostrzeżenie o 85 % dostępu są w kodzie; „plan wznowiony” i „nowe logowanie” przygotowane za przełącznikiem `NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE`) | `poczta-systemowa.md` | do decyzji właściciela |
| Cennik pracy agenta (żetony, narzędzia, maszyny) i limit zadań naraz | Nexus | zostaje w aplikacji; Nexus Home prowadzi księgę |
| Limity stron, pułapy przebiegu, limit chmury Nextcloud | Nexus | zostają w aplikacji |
| Kontrola faktów oferty (`fakty.py`) | Nexus | do decyzji przy stronie Nexus Home |
| Potwierdzenie w panelu Stripe: adres webhooka Nexus Home i zdarzenia (m.in. `checkout.session.async_payment_succeeded`), klucz i ceny na etapie, zakup próbny | — | właściciel (dostęp do Stripe) |
