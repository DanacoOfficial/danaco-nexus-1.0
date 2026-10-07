# Plany i płatności Nexus Home: subskrypcje Stripe, grupy, kredyty i limity planów

| | |
|---|---|
| **Zakres** | `backend/nexus_home/platnosci/`, `backend/nexus_home/models/grupy.py`, `backend/nexus_home/api/platnosci.py`, `backend/nexus_home/api/grupy.py`, `backend/nexus_home/oidc/roszczenia.py`, `backend/tests/test_platnosci.py`, `test_platnosci_wyscig.py`, `test_grupy.py`, `test_kredyty.py`, `deploy/stripe-zaloz-produkty.py` |
| **Treść wiążąca cennika** | `backend/nexus_home/platnosci/plany.py` (katalog planów) — jedyne źródło nazw, zakresów, przydziałów kredytów i limitów |
| **Kredyty** | [`KREDYTY.md`](KREDYTY.md) — przydziały, obciążenie i zasady księgi |
| **Pochodzenie** | moduł Płatności Nexusa (`nexus/kod` 7f45506d), przeniesiony z historią git w kroku 3.1c |
| **Status** | Kod i testy w Nexus Home; sprzedaż rusza po ustawieniu `NEXUS_HOME_PLATNOSCI_*` i przełączeniu webhooka Stripe na Nexus Home (etap 4). Prawdziwych klientów nie ma |
| **Data** | 2026-10-07 |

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
10. [Plan Grupa: miejsca, wspólny zakres pracy, zaproszenia, role](#10-plan-grupa-miejsca-wspólny-zakres-pracy-zaproszenia-role)
11. [Przeniesienie z bazy Nexusa](#11-przeniesienie-z-bazy-nexusa)
12. [Testy](#12-testy)
13. [Zasady bezpieczeństwa](#13-zasady-bezpieczeństwa)
14. [Czego Nexus Home jeszcze nie robi](#14-czego-nexus-home-jeszcze-nie-robi)

## 1. Zasada: plan dla całego konta, wyłącznie w Nexus Home

Decyzja właściciela: plany i płatności są wyłącznie w Nexus Home, a plan wybiera się dla całego
konta. Aplikacje (Nexus, Nexus One, Nexus Mail) niczego nie sprzedają — plan konta dostają
w oświadczeniach tokenu OIDC, a limity planu z API Nexus Home (rozdz. 9). Subskrypcja, grupa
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
| `platnosci_plany` | `Plan` | katalog planów z kwotami ze środowiska (`synchronizuj_plany` przy starcie API) |
| `platnosci_subskrypcje` | `Subskrypcja` | `uzytkownik` (identyfikator konta, unikalny), `plan_kod`, `status`, `okres`, `miejsca`, klient i subskrypcja Stripe, okres, `anuluj_na_koniec`, `zdarzenie_at` |
| `platnosci_faktury` | `Faktura` | faktury Stripe: numer, kwota, stan, PDF, podgląd, daty |
| `platnosci_kupony` | `Kupon` | sprawdzone kody promocyjne |
| `platnosci_zdarzenia` | `ZdarzenieStripe` | dziennik webhooka: identyfikator zdarzenia (klucz główny), typ, stan, błąd, ładunek, próby |
| `platnosci_kredyty` | `SaldoKredytow` | saldo, suma przydziałów i zużycia konta |
| `platnosci_kredyty_ruchy` | `RuchKredytow` | księga kredytów; `klucz_stripe` (indeks unikalny częściowy) — jeden przydział na obiekt Stripe |
| `grupy` | `Grupa` | grupa i jej założyciel |
| `grupy_czlonkowie` | `CzlonekGrupy` | przynależność konta do grupy (konto najwyżej w jednej) i rola |
| `grupy_zaproszenia` | `ZaproszenieGrupy` | zaproszenie: skrót tokenu, adres, termin ważności |

Stany subskrypcji (`Subskrypcja.status`):

| Nexus Home | Stripe | Uprawnia do planu |
|---|---|---|
| `brak` | — (konto bez zakupu) | nie (wąski zakres planu Osobisty) |
| `probna` | `trialing` | tak (węższy zakres okresu próbnego) |
| `aktywna` | `active` | tak |
| `zalegla` | `past_due`, `unpaid` | tak (okres łaski do decyzji Stripe) |
| `niepelna` | `incomplete` | nie |
| `anulowana` | `canceled`, `incomplete_expired`, `paused` | nie |

## 4. Wykaz tras

Sesji konta Nexus Home (ciasteczko `NEXUS_HOME_COOKIE_NAME`) wymagają wszystkie trasy poza
webhookiem i publicznym cennikiem; trasy zmieniające stan wymagają też nagłówka
`X-Nexus-Request: 1` (CSRF).

| Metoda | Trasa | Ochrona | Działanie |
|---|---|---|---|
| GET | `/api/konto/platnosci/cennik` | **brak** | Plany, kwoty, przydział kredytów, okres próbny, możliwość zakupu, kwoty przedłużenia dostępu |
| GET | `/api/konto/platnosci/plany` | sesja | Cennik, `subskrypcja` konta ze stanem sprzedaży i `zmiana_grupy` |
| GET | `/api/konto/platnosci/subskrypcja` | sesja | Subskrypcja, limity planu, `stan`, `grupa` (członek opłaconej grupy), zaległa faktura |
| POST | `/api/konto/platnosci/checkout` | sesja + CSRF | Zakup planu; przy opłaconym planie `tryb: "portal"` i adres zmiany planu |
| POST | `/api/konto/platnosci/zmiana/podglad` | sesja + CSRF | Koszt przejścia na Grupę albo z Grupy (przy `NEXUS_HOME_PLATNOSCI_ZMIANA_GRUPY`) |
| POST | `/api/konto/platnosci/zmiana` | sesja + CSRF | Zmiana z pozycjami i znacznikiem z podglądu; wyjście z Grupy rozwiązuje grupę |
| POST | `/api/konto/platnosci/portal` | sesja + CSRF | Sesja portalu rozliczeniowego Stripe |
| POST | `/api/konto/platnosci/rezygnacja` | sesja + CSRF | Portal otwarty na rezygnacji |
| POST | `/api/konto/platnosci/kupon` | sesja + CSRF | Sprawdzenie kodu rabatowego |
| POST | `/api/konto/platnosci/powrot` | sesja + CSRF | Uzgodnienie stanu po powrocie z kasy, bez czekania na webhook |
| GET | `/api/konto/platnosci/faktury` | sesja | Faktury; `?odswiez=1` pobiera je najpierw ze Stripe |
| GET | `/api/konto/platnosci/kredyty` | sesja | Wykorzystanie dostępu (udział 0–1, stan słowny, historia bez wartości); w grupie — pula założyciela |
| POST | `/api/konto/platnosci/doladowanie/checkout` | sesja + CSRF | Przedłużenie dostępu kwotą z cennika (20, 50, 100, 150, 200 zł) |
| POST | `/api/konto/platnosci/webhook` | podpis Stripe | Zdarzenia Stripe; bez sesji i ciasteczek, treść najwyżej 1 MB |
| GET, POST, DELETE | `/api/konto/grupa` | sesja (+ CSRF) | Moja grupa, założenie grupy, rozwiązanie grupy |
| POST | `/api/konto/grupa/zaproszenia` | sesja + CSRF | Zaproszenie adresu; zwraca odsyłacz do przekazania |
| POST | `/api/konto/grupa/podglad`, `/api/konto/grupa/przyjmij` | sesja + CSRF | Podgląd i przyjęcie zaproszenia (token w treści żądania) |
| DELETE | `/api/konto/grupa/czlonkowie/{id}` | sesja + CSRF | Usunięcie członka albo własne wyjście |
| POST | `/api/konto/grupa/zalozyciel` | sesja + CSRF | Przekazanie roli założyciela |

Kody warte uwagi: `409` — sprzedaż niewłączona, plan spoza sprzedaży albo już aktywny, brak
zakupu, rezygnacja już złożona, członek opłaconej grupy przy kasie; `400` — nieznany plan
albo okres, kwota spoza cennika, nieważny kupon, zły podpis webhooka, odmowa w grupie.

## 5. Ścieżka zakupu i stany brzegowe

Cennik jest jeden: katalog z `plany.py` plus kwoty ze środowiska; publiczny cennik i ekran planów
konta biorą z niego nazwy, zakresy i kwoty. Ekran planów konta to `/konto/plany` na stronie
Nexus Home (`konfiguracja.EKRAN_PLANOW`): tam wraca kasa Stripe (`?zakup=udany&sesja=…`,
`?zakup=anulowany`), portal rozliczeniowy (`?powrot=rozliczenia`) i odsyłacz zaproszenia do grupy.

| Krok | Trasa | Co się dzieje |
|---|---|---|
| Wybór planu | `POST /checkout` | sesja Checkout `mode: "subscription"`; klient Stripe z adresem i nazwą nabywcy konta (firma, bez niej nazwa konta) |
| Płatność | Stripe Checkout | Osobisty: 7 dni próbnych z kartą podaną od razu; Grupa: opłata za plan i za miejsca (2–20) |
| Powrót | `POST /powrot` | stan subskrypcji wprost ze Stripe, ze znacznikiem chwili odpowiedzi |
| Zmiana planu | `POST /checkout` przy opłaconym planie | portal rozliczeniowy z wybraną ceną i kodem rabatowym (`subscription_update_confirm`) |
| Zmiana z Grupą | `POST /zmiana/podglad`, `POST /zmiana` | podgląd faktury Stripe i zmiana z tym samym `proration_date` (przełącznik) |
| Rezygnacja | `POST /rezygnacja` | portal na `subscription_cancel` |
| Przedłużenie dostępu | `POST /doladowanie/checkout` | `mode: "payment"`, pozycja z kwoty (`price_data`); kredyty dopisuje webhook |

Druga sesja Checkout założyłaby drugą subskrypcję, dlatego zmiana opłaconego planu idzie przez
portal rozliczeniowy. Wyjątkiem jest przejście z Grupą: Grupa ma dwie pozycje (plan i miejsca),
a portal zmienia jedną, więc przy `NEXUS_HOME_PLATNOSCI_ZMIANA_GRUPY=1` przejście idzie przez API
subskrypcji z rozliczeniem na najbliższej fakturze; bez przełącznika kasa odpowiada `409`
z prośbą o kontakt. Okres próbny tylko raz na konto i klienta Stripe włącza
`NEXUS_HOME_PLATNOSCI_PROBNY_JEDEN_RAZ=1`.

Stany brzegowe rozstrzyga `platnosci/stany.py`; serwer podaje tytuł, komunikat i kod działania
(`wybierz_plan`, `portal`, `zaplac_fakture`, `brak`):

| Kod stanu | Kiedy |
|---|---|
| `sprzedaz_wylaczona` | brak klucza Stripe; zakup i kupon kończą się `409` |
| `plan_bezplatny` | konto bez zakupu (kod historyczny) |
| `okres_probny`, `plan_aktywny` | `trialing`, `active` |
| `platnosc_niedokonczona` | `incomplete` |
| `platnosc_odrzucona` | `past_due`, `unpaid` — zapłata faktury albo poprawa karty |
| `subskrypcja_wygasla` | `canceled` albo zamknięty okres bez odnowienia |
| `rezygnacja_zlozona` | rezygnacja na koniec okresu (rozstrzyga przed `subskrypcja_wygasla`) |
| `czlonek_grupy` | członek opłaconej grupy — bez działania i bez zakupu (rozdz. 10) |

## 6. Mapa zdarzeń Stripe, ponawianie i kontrola

Kolejność: **zapis zdarzenia → zmiana stanu → zamknięcie wpisu**. Ponowne doręczenie
zdarzenia przetworzonego kończy się odpowiedzią `{"duplikat": true}` bez zmian w bazie.

| Zdarzenie | Skutek |
|---|---|
| `checkout.session.completed` | powiązanie konta z klientem i subskrypcją Stripe; sesja z metadaną `doladowanie` — kredyty z wpłaconej kwoty (`zakup`) |
| `customer.subscription.created`, `.updated` | plan (rozpoznany po cenie), okres, stan, miejsca, rezygnacja; zdarzenie starsze od zastosowanego nie cofa stanu |
| `customer.subscription.deleted` | stan `anulowana`, plan domyślny |
| `customer.subscription.trial_will_end`, `invoice.upcoming` | bez zmiany stanu |
| `invoice.paid` | faktura w historii; przy fakturze subskrypcji przydział kredytów (`okres-probny` albo `odnowienie`), raz na fakturę |
| `invoice.payment_failed`, `invoice.payment_action_required` | faktura w historii |

Konto Stripe jest wspólne z innymi produktami Danaco. Konto wskazuje `metadata.uzytkownik`,
`client_reference_id`, metadane subskrypcji na fakturze albo klient Stripe zapisany
w `platnosci_subskrypcje`; liczy się tylko oznaczenie istniejącego konta (identyfikator z łącznikami
albo adres e-mail konta), a subskrypcja zawsze trafia pod identyfikator konta. Zdarzenie bez konta
dostaje stan `pominiete` i niczego nie zmienia; obce zdarzenie traci zapisany ładunek.

Zdarzenie z błędem (`blad`) albo przerwane (`przyjete`, `w_toku` dłużej niż 10 minut) przejmuje
ponowne doręczenie Stripe albo `nexus-home-cli platnosci ponow` (po przerwie 1, 5, 15, 60…
minut; po 8 próbach `porzucone`). `nexus-home-cli platnosci kontrola` wypisuje liczbę zdarzeń
z błędem, porzuconych i osieroconych oraz płatności starsze niż godzina bez przydziału kredytów
(identyfikatory Stripe, bez danych osobowych) i kończy się kodem 1, gdy coś wymaga uwagi. Oba
polecenia uruchamia się cyklicznie na serwerze Nexus Home (etap 4).

## 7. Zmienne środowiskowe

W repozytorium nie ma żadnego klucza, sekretu webhooka ani identyfikatora ceny.

| Zmienna | Znaczenie |
|---|---|
| `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK` | Plik z kluczem tajnym (`sk_…`, prawa 600); ma pierwszeństwo przed `…_STRIPE_KLUCZ`. Pusty klucz = sprzedaż wyłączona |
| `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK` | Plik z sekretem podpisu webhooka (`whsec_…`); ma pierwszeństwo przed `…_WEBHOOK_SEKRET` |
| `NEXUS_HOME_PLATNOSCI_CENY` | `plan:okres=price_…;miejsca:okres=price_…` — identyfikatory cen Stripe; klucz `pakiet:<kod>` jest pomijany z ostrzeżeniem |
| `NEXUS_HOME_PLATNOSCI_KWOTY` | `plan:okres=kwota_w_groszach` — kwoty w cenniku (zgodne z cenami w Stripe) |
| `NEXUS_HOME_PLATNOSCI_WALUTA` | Waluta rozliczeń (domyślnie `pln`) |
| `NEXUS_HOME_PLATNOSCI_API_URL`, `…_WERSJA_API`, `…_TIMEOUT_S` | Adres API Stripe, nagłówek `Stripe-Version` (pusty = wersja konta), limit czasu wywołania (20 s) |
| `NEXUS_HOME_PLATNOSCI_ADRES_POWROTU` | Adres bazowy powrotu ze Stripe; pusty = `NEXUS_HOME_PUBLIC_URL` |
| `NEXUS_HOME_PLATNOSCI_ZMIANA_GRUPY` | `1` — zmiana planu z Grupą przez podgląd kosztu (domyślnie wyłączona) |
| `NEXUS_HOME_PLATNOSCI_PROBNY_JEDEN_RAZ` | `1` — okres próbny tylko raz na konto i klienta Stripe |
| `NEXUS_HOME_PLATNOSCI_PROBNY_UZUPELNIENIE` | `1` — faktura otwierająca okres próbny uzupełnia saldo do zakresu próbnego, raz na konto |
| `NEXUS_HOME_PLATNOSCI_PROBNY_ZAKRES_KREDYTY` | zakres próbny dla uzupełnienia; `0` = z katalogu (`probny_kredyty`) |

Pusta wartość `…_PLIK` znaczy „nie ma pliku” — tak środowisko próbne wyłącza sprzedaż, przykrywając
wpis z pliku środowiska.

## 8. Konfiguracja produktów, cen i webhooka w Stripe

1. **Produkty i ceny** zakłada `deploy/stripe-zaloz-produkty.py` (idempotentnie, po znaczniku
   `metadata.nexus`; klucz wyłącznie z `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK`). `--na-sucho`
   pokazuje plan bez zmian; na końcu skrypt wypisuje wpisy `NEXUS_HOME_PLATNOSCI_CENY`
   i `NEXUS_HOME_PLATNOSCI_KWOTY` (identyfikatory cen, nie sekrety).
2. **Portal rozliczeniowy** (*Settings → Billing → Customer portal*): zmiana metody płatności,
   rezygnacja, faktury, język polski. **Faktury**: automatyczne wystawianie i PDF.
3. **Kupony**: kod promocyjny (moduł szuka przez `/v1/promotion_codes`, kupon dociąga
   z `/v1/coupons/{id}`).
4. **Webhook** (*Developers → Webhooks*): adres `https://danaco-nexus.pl/api/konto/platnosci/webhook`
   i zdarzenia z `zdarzenia.OBSLUGIWANE` (rozdz. 6). Sekret do pliku
   `NEXUS_HOME_PLATNOSCI_WEBHOOK_SEKRET_PLIK`. Przełączenie z punktu Nexusa na punkt Nexus Home
   należy do etapu 4.
5. **Restart API**: katalog planów i kwoty wczytują się przy starcie.

Próba na koncie testowym Stripe (`stripe listen --events … --forward-to
http://127.0.0.1:<port>/api/konto/platnosci/webhook`, klucz w `STRIPE_API_KEY`, nigdy w poleceniu).

## 9. Plan w aplikacjach: oświadczenia tokenu i limity

Oświadczenia `id_token` i `/oauth/userinfo` (`oidc/roszczenia.py`) niosą zawsze:

| Oświadczenie | Wartość |
|---|---|
| `nexus_plan` | kod opłaconego planu (`osobisty`, `pro`, `zespol`, `bez_limitu`) albo `null` |
| `nexus_active` | `true` dla planu opłaconego (`aktywna`, `zalegla`); okres próbny i konto próbne — `false` |
| `nexus_grupa` | `{"id": "<grupa>", "rola": "zalozyciel" \| "czlonek"}` albo `null` poza grupą |

Członek opłaconej grupy ma `nexus_plan: "zespol"` z subskrypcji założyciela (najpierw grupa, potem
własna subskrypcja). Limity planu (`uprawnienia.limity_uzytkownika`: zadania naraz, przestrzeń,
skrzynki, wersje, synchronizacja, automatyzacje, liczba kont, czy zakres próbny) podaje
`GET /api/konto/platnosci/subskrypcja` w polu `limity`; egzekwują je aplikacje. Rozmiar jednego
pliku nie jest cechą planu — to ustawienie serwera aplikacji. Zadania naraz w opłaconej Grupie
liczą się na całą grupę: aplikacja sumuje je po `nexus_grupa.id`.

## 10. Plan Grupa: miejsca, wspólny zakres pracy, zaproszenia, role

Plan `zespol` (**Grupa**) kosztuje tyle co Pro plus opłatę za każdego użytkownika (co najmniej 2,
najwyżej 20 — `uslugi.MIEJSC_MIN`, `MIEJSC_MAX`). Liczbę miejsc ustala kupujący w kasie
(`adjustable_quantity`), webhook zapisuje ją w `platnosci_subskrypcje.miejsca`; `limity["konta"]`
z katalogu jest wartością zastępczą, dopóki subskrypcji nie ma.

- **Kto płaci.** `grupy.konto_rozliczeniowe`: dla członka — założyciel. Pasek wykorzystania
  (`GET /kredyty`) pokazuje członkowi pulę założyciela.
- **Limity.** Członek opłaconej grupy ma limity planu Grupa (`grupy.subskrypcja_grupy`); po wyjściu,
  rozwiązaniu grupy albo wygaśnięciu subskrypcji założyciela wraca do własnego planu.
- **Kasa członka.** Zakup, zmiana planu i przedłużenie dostępu kończą się `409`, zanim cokolwiek
  trafi do Stripe; rezygnacja z własnej, wcześniejszej subskrypcji działa.
- **Zaproszenia.** Jednorazowy token, w bazie tylko skrót, ważny 14 dni; przyjąć może wyłącznie konto
  o adresie z zaproszenia i tylko przy wolnym miejscu (sprawdzanym też przy przyjęciu). Odsyłacz
  `https://danaco-nexus.pl/konto/plany#zaproszenie=<token>` (`grupy.odsylacz_zaproszenia`) wraca do
  zapraszającego — token we fragmencie adresu nie trafia do dziennika dostępu ani nagłówka Referer.
  Podgląd (`POST /podglad`) sprawdza to samo co przyjęcie i danych grupy nie podaje obcemu kontu.
- **Role.** Założyciel jest jeden; przekazanie roli zamienia role i wymaga od odbiorcy własnego
  opłaconego planu Grupa. Założyciel nie wychodzi z grupy bez przekazania roli. Przejście założyciela
  z Grupy na plan jednoosobowy rozwiązuje grupę.

## 11. Przeniesienie z bazy Nexusa

`nexus-home-cli przenies-konta [--proba]` (adres bazy Nexusa w `--z` albo
`NEXUS_HOME_ZRODLO_DATABASE_URL`) przenosi, obok kont, zgód i logowań aplikacji, subskrypcje,
grupy (grupa z założycielem, członkostwa i zaproszenia z grupą i kontem członka) oraz saldo i księgę
kredytów. Baza Nexusa jest tylko czytana, zapis idzie w jednej transakcji, istniejące klucze są
pomijane (ponowne uruchomienie niczego nie powiela), a wyjście podaje same liczby wierszy. Konto
próbne gościa i konto administratora Nexusa nie przechodzą, więc nie przechodzą też ich grupy,
członkostwa ani kredyty. Członek należący w Nexus Home do innej grupy albo zajęty obiekt Stripe
przydziału przerywa całość bez zapisu.

## 12. Testy

```bash
cd backend && UV_PROJECT_ENVIRONMENT=../.venv uv sync --extra test
bramka . --json
```

Testy nie łączą się z siecią: `AtrapaStripe` zastępuje klienta Stripe, `httpx.MockTransport` —
transport `KlientHttpStripe`, a zdarzenia webhooka są podpisywane sekretem testowym. Warianty
PostgreSQL (`test_platnosci_wyscig.py`, równoległe doręczenia, przeniesienie) wymagają
`NEXUS_HOME_TEST_POSTGRES_URL` — adresu serwera testowego, na którym testy zakładają i usuwają
własne bazy; pomiar wyścigu bez wstrzymania włącza `NEXUS_HOME_TEST_WYSCIG_PRZEBIEGI`.

## 13. Zasady bezpieczeństwa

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

## 14. Czego Nexus Home jeszcze nie robi

| Brak | Gdzie dziś | Kiedy |
|---|---|---|
| Wiadomości e-mail o planie, płatnościach, dostępie i grupie (`powiadomienia.py`, szablony) | Nexus | razem z wysyłką poczty w Nexus Home (jak odzyskiwanie hasła) |
| Zgody przed kasą, NIP i adres nabywcy (S29, przełącznik Z37) | Nexus | gdy Nexus Home dostanie regulamin i rejestr zgód zakupu |
| API dla aplikacji: sprawdzenie i obciążenie kredytów, limity po tokenie | — | etap 4 (aplikacje jako klienci Nexus Home) |
| Cennik pracy agenta (żetony, narzędzia, maszyny) i limit zadań naraz | Nexus | zostaje w aplikacji; Nexus Home prowadzi księgę |
| Limity stron, pułapy przebiegu, limit chmury Nextcloud | Nexus | zostają w aplikacji |
| Kontrola faktów oferty (`fakty.py`) | Nexus | do decyzji przy stronie Nexus Home |
| Webhook Stripe na Nexus Home, zapis kluczy na serwerze, cykliczne `platnosci ponow` i `kontrola` | — | etap 4 |
