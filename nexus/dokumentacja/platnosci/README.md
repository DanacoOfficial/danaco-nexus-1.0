# Moduł Płatności: subskrypcje Stripe, faktury, kupony i limity planów

| | |
|---|---|
| **Przeniesienie** | Plany, subskrypcje Stripe, faktury, kupony, grupy i księga kredytów przeszły do Nexus Home (krok 3.1c, 07.10.2026): kod `nexus-home/backend/nexus_home/platnosci/`, opis `nexus-home/dokumentacja/platnosci/README.md`. W Nexusie zostały cennik pracy i obciążenie (`kredyty.py`), pułapy przebiegu (`pulapy.py`), egzekwowanie limitów z Home (`uprawnienia.py`, rozdz. 9) i limit stron (`publikacja.py`). Pozostałe rozdziały opisują stan sprzed przeniesienia |
| **Zakres** | `backend/nexus/platnosci/`, `backend/nexus/api/modules/platnosci.py`, `backend/tests/test_platnosci.py`, `backend/tests/test_kredyty.py`, `frontend/src/platnosci/`, `frontend/src/portal/strony/Cennik.tsx`, sekcja `NEXUS_PLATNOSCI_*` w `.env.example` |
| **Treść wiążąca cennika** | `nexus-home/backend/nexus_home/platnosci/plany.py` (`KATALOG`) — jedyne źródło nazw, zakresów, przydziałów kredytów i limitów |
| **Kredyty** | `dokumentacja/platnosci/KREDYTY.md` — cennik pracy i zasady naliczania w Nexusie |
| **Status** | Stan z 29.09.2026, przed przeniesieniem do Nexus Home: sprzedaż włączona na produkcji. Publiczny cennik produkcji (`GET /api/platnosci/cennik`, wydanie 20260929-012813-3dc4001, odczyt 29.09.2026) podaje `sprzedaz_aktywna: true` i wszystkie trzy plany do kupienia w rozliczeniu miesięcznym; rozliczenia rocznego nie ma (brak cen `:rok` w środowisku). Kwoty z `NEXUS_PLATNOSCI_KWOTY` produkcji: Osobisty 89 zł (7 dni próbnych, karta podawana od razu), Pro 249 zł, Grupa 249 zł i 49 zł za każdego użytkownika (co najmniej 2). Pakiety kredytów wycofano 28.09.2026: dostęp przedłuża się wyłącznie kwotami z cennika (20, 50, 100, 150 albo 200 zł), bez gotowej ceny w Stripe. Otwarte: pierwszy zakup kontrolny na produkcji (S16, wykonuje właściciel), ponawianie zdarzeń Stripe z błędem (Z08/Z22 — działa dopiero z `NEXUS_PETLE_PRODUKCYJNE=1` w konfiguracji produkcji, krok operatora), unieważnienie starego sekretu webhooka w panelu Stripe (D45) i status VAT sprzedawcy (od 29.09.2026 cennik mówi „Ceny końcowe”, bez „z VAT”). |
| **Data** | 2026-09-29 |

## Spis treści

1. [Decyzja: bez biblioteki `stripe`](#1-decyzja-bez-biblioteki-stripe)
2. [Model danych](#2-model-danych)
3. [Wykaz tras](#3-wykaz-tras)
4. [Ścieżka zakupu i stany brzegowe](#4-ścieżka-zakupu-i-stany-brzegowe)
5. [Mapa zdarzeń Stripe](#5-mapa-zdarzeń-stripe)
6. [Zmienne środowiskowe](#6-zmienne-środowiskowe)
7. [Konfiguracja produktów i cen w panelu Stripe](#7-konfiguracja-produktów-i-cen-w-panelu-stripe)
8. [Testowanie webhooków](#8-testowanie-webhooków)
9. [Limity planu: kredyty i reszta katalogu](#9-limity-planu-kredyty-i-reszta-katalogu)
10. [Wpięcie ekranów w interfejs](#10-wpięcie-ekranów-w-interfejs)
11. [Zasady bezpieczeństwa przyjęte w module](#11-zasady-bezpieczeństwa-przyjęte-w-module)
12. [Plan Grupa: miejsca, wspólny zakres pracy, przekazanie roli](#12-plan-grupa-miejsca-wspólny-zakres-pracy-przekazanie-roli)
13. [Zaproszenia do Grupy: odsyłacz, podgląd i przyjęcie](#13-zaproszenia-do-grupy-odsyłacz-podgląd-i-przyjęcie)
14. [Wiążące fakty o planach i spójność oferty](#14-wiążące-fakty-o-planach-i-spójność-oferty)

## 1. Decyzja: bez biblioteki `stripe`

Biblioteki `stripe` nie ma w środowisku projektu (`.venv`), a instalowanie zależności
z sieci było poza zakresem zadania. Moduł rozmawia ze Stripe przez publiczne API REST,
korzystając z `httpx` — zależności, którą projekt już ma (`backend/pyproject.toml`).

Dostęp opisuje protokół `KlientStripe` (`backend/nexus/platnosci/klient.py`) z jedną
implementacją produkcyjną `KlientHttpStripe`. Dzięki temu:

- testy podstawiają atrapę protokołu i nie dotykają sieci,
- przejście na oficjalną bibliotekę sprowadza się do napisania drugiej implementacji
  protokołu i podstawienia jej w `nexus/api/modules/platnosci.py` (`_klient`) albo
  przez `app.state.platnosci_klient`; reszta modułu zostaje bez zmian,
- weryfikacja podpisu webhooka jest własna (`platnosci/podpis.py`, `hmac` + `hashlib`)
  i nie wymaga żadnej zależności zewnętrznej.

Żądania POST `KlientHttpStripe` wysyła formularzem (`application/x-www-form-urlencoded`),
jak wymaga API Stripe; zagnieżdżone pola spłaszcza `koduj_formularz`
(`line_items[0][price]`). `httpx` koduje formularz wyłącznie ze słownika — lista par
podana jako `data=` trafia do żądania jako surowy strumień, którego `AsyncClient` nie wysyła.

Punkt rozszerzenia: `app.state.platnosci_klient`. Obiekt spełniający protokół
`KlientStripe` przypisany do tego pola ma pierwszeństwo przed implementacją HTTP.

## 2. Model danych

Tabele powstają razem z pozostałymi w `Database.create_schema()`; rejestruje je import
routera modułu (`nexus/api/modules/platnosci.py` → `nexus.platnosci.model`), który
wykonuje się przed cyklem życia aplikacji. Wszystkie kwoty są w **groszach** (liczby
całkowite) — w module nie ma liczb zmiennoprzecinkowych.

| Tabela | Klasa | Zawartość |
|---|---|---|
| `platnosci_plany` | `Plan` | `kod` (klucz), `nazwa`, `opis`, `cena_miesiac_gr`, `cena_rok_gr`, `limity` (JSON), `kolejnosc`, `aktywny`, `updated_at` |
| `platnosci_subskrypcje` | `Subskrypcja` | `uzytkownik` (unikalny), `plan_kod`, `status`, `okres`, `stripe_customer_id`, `stripe_subscription_id`, `okres_od`, `okres_do`, `anuluj_na_koniec`, `kupon` |
| `platnosci_faktury` | `Faktura` | `stripe_invoice_id` (unikalny), `uzytkownik`, `numer`, `kwota_gr`, `waluta`, `status`, `pdf_url`, `strona_url`, `wystawiona_at`, `oplacona_at` |
| `platnosci_kupony` | `Kupon` | `kod` (unikalny), `stripe_promotion_id`, `stripe_coupon_id`, `rabat_procent`, `rabat_gr`, `waluta`, `opis`, `aktywny`, `wygasa_at` |
| `platnosci_zdarzenia` | `ZdarzenieStripe` | `id` = identyfikator zdarzenia Stripe (klucz główny, podstawa idempotencji), `typ`, `status`, `blad`, `ladunek` (JSON), `otrzymane_at`, `przetworzone_at` |

Katalog planów (nazwy, opisy, przydział kredytów, limity, wykaz zawartości) mieszka
w kodzie — `backend/nexus/platnosci/plany.py` — i jest jedynym źródłem tej treści.
Przy starcie API `synchronizuj_plany()` przepisuje katalog do tabeli `platnosci_plany`
i dokłada kwoty ze zmiennej `NEXUS_PLATNOSCI_KWOTY`. Plan jest do kupienia tylko wtedy,
gdy sprzedaż jest włączona (jest klucz Stripe) i plan ma kwotę oraz identyfikator ceny;
inaczej interfejs pokazuje go jako „Wkrótce”. Warunek klucza
zamyka przypadek niepełnej konfiguracji — ceny i kwoty w środowisku, ale klucz pusty
albo nie do odczytu — w którym cennik pokazywałby „Dostępny”, a zakup kończył się `409`.

Stany subskrypcji (`Subskrypcja.status`) i ich odpowiedniki w Stripe:

| Nexus | Stripe | Uprawnia do planu |
|---|---|---|
| `brak` | — (konto bez zakupu) | nie (plan Osobisty) |
| `probna` | `trialing` | tak |
| `aktywna` | `active` | tak |
| `zalegla` | `past_due`, `unpaid` | tak (okres łaski do decyzji Stripe) |
| `niepelna` | `incomplete` | nie |
| `anulowana` | `canceled`, `incomplete_expired`, `paused` | nie (powrót do planu Osobistego) |

## 3. Wykaz tras

Prefiks `/api/platnosci`. Sesji wymagają wszystkie trasy poza webhookiem i publicznym
cennikiem, a trasy zmieniające stan dodatkowo nagłówka aplikacji `X-Nexus-Request: 1`
(ochrona CSRF z `nexus/api/auth.py`).

| Metoda | Trasa | Ochrona | Działanie |
|---|---|---|---|
| GET | `/api/platnosci/cennik` | **brak** (publiczna) | Cennik dla portalu i strony produktu: plany, kwoty, przydział kredytów, dni okresu próbnego i możliwość zakupu. Bez danych konta |
| GET | `/api/platnosci/kredyty` | sesja | Saldo kredytów konta, sumy przydziałów i zużycia oraz 30 ostatnich zmian |
| POST | `/api/platnosci/doladowanie/checkout` | sesja + CSRF | Przedłużenie dostępu jedną płatnością (Stripe `mode: "payment"`); `kwota_gr` wyłącznie z cennika (`KWOTY_DOLADOWANIA_GR`: 20, 50, 100, 150 albo 200 zł), inna kwota kończy się `400` |
| GET | `/api/platnosci/plany` | sesja | To samo co wyżej plus `subskrypcja` konta wraz ze stanem sprzedaży i `zmiana_grupy` (przełącznik zmiany planu z Grupą) |
| GET | `/api/platnosci/subskrypcja` | sesja | Stan subskrypcji, limity planu, `stan` i ewentualna `faktura_do_zaplaty` |
| POST | `/api/platnosci/checkout` | sesja + CSRF | Zakup planu; przy opłaconym planie zwraca `tryb: "portal"` i adres zmiany planu. Przy `NEXUS_PORTAL_ZGODA_REGULAMINU` wymaga `akceptacja_regulaminu` i `natychmiastowe_wykonanie` (bez nich `400`) |
| POST | `/api/platnosci/zmiana/podglad` | sesja + CSRF | Przejście na Grupę albo z Grupy (przy `NEXUS_PLATNOSCI_ZMIANA_GRUPY`): koszt z podglądu faktury Stripe — rozliczenie pozostałych dni, opłata od odnowienia, data faktury, liczba członków do odłączenia i `znacznik` chwili rozliczenia; bez przełącznika `409` |
| POST | `/api/platnosci/zmiana` | sesja + CSRF | Zmiana subskrypcji z pozycjami i `znacznikiem` z podglądu (nieaktualny podgląd — `409`); przy wyjściu z Grupy rozwiązanie grupy i wiadomości dla członków |
| POST | `/api/platnosci/portal` | sesja + CSRF | Sesja Billing Portal (karta, rezygnacja, historia) |
| POST | `/api/platnosci/rezygnacja` | sesja + CSRF | Portal rozliczeniowy otwarty od razu na rezygnacji z bieżącego planu |
| POST | `/api/platnosci/kupon` | sesja + CSRF | Sprawdzenie kodu rabatowego w Stripe |
| POST | `/api/platnosci/powrot` | sesja + CSRF | Uzgodnienie stanu po powrocie z Checkoutu, bez czekania na webhook |
| GET | `/api/platnosci/faktury` | sesja | Faktury z bazy; `?odswiez=1` pobiera je najpierw ze Stripe |
| POST | `/api/platnosci/webhook` | podpis Stripe | Przyjęcie zdarzenia; **bez sesji i bez ciasteczek** |

Kody odpowiedzi warte uwagi: `402` — konto nie ma kredytów na kolejne zlecenie
(`BrakKredytow`, `POST /api/rozmowy/{id}/messages`) albo działanie przekracza limit planu
(`LimitPrzekroczony`), `409` — sprzedaż niewłączona, plan spoza sprzedaży, plan już
aktywny, brak zakupu albo rezygnacja już złożona, `400` — nieznany plan, nieznany
okres, kwota doładowania spoza cennika, nieważny kupon albo zły podpis webhooka, `503` — brak klucza Stripe przy
wywołaniu, które mimo to dotarło do klienta HTTP.

## 4. Ścieżka zakupu i stany brzegowe

Cennik jest jeden: katalog z `backend/nexus/platnosci/plany.py` plus kwoty ze
środowiska. Ta sama odpowiedź zasila moduł Płatności (`/plany`) i publiczny cennik
portalu (`/cennik`, strona `frontend/src/portal/strony/Cennik.tsx`), więc nazwy,
zakresy i kwoty nie mogą się rozjechać między powierzchniami. Walutę też rozstrzyga
serwer: pole `waluta` (z `NEXUS_PLATNOSCI_WALUTA`) idzie w odpowiedzi cennika, kuponu
i faktury, a funkcja `kwota()` w `frontend/src/platnosci/api.ts` formatuje kwotę według
tego pola — interfejs nie zakłada złotych.

Interfejs nie ma własnej treści o planach: cennik portalu i ekran planów w module
biorą nazwy, zakresy, kwoty, przydział kredytów i dni okresu próbnego z tej jednej
odpowiedzi. Subskrypcja jest kluczowana identyfikatorem konta (`UserSession.owner_id`),
tym samym, po którym rozdzielone są rozmowy, pliki i kredyty — nie loginem instalacji.

Zakres planu opisuje wyłącznie to, co jest w kodzie. Katalog nie zapowiada funkcji spoza
rejestru narzędzi (`backend/nexus/tools/`) ani nie sprzedaje limitów, których nikt nie
egzekwuje — automatyzacji (rozdz. 9). Egzekwowane są przydział kredytów, liczba zadań naraz
i przestrzeń konta; cennik podaje zadania naraz i przestrzeń, a zakres pracy opisuje słowami
(`opisZakresuPracy`), bez liczby kredytów. Zgodność liczb między powierzchniami pilnuje lista
wiążących faktów (rozdz. 14).

Ścieżka od kliknięcia do zakupu i po zakupie:

| Krok | Skąd | Dokąd |
|---|---|---|
| Wybór planu | cennik portalu → „Kup w aplikacji” albo moduł Płatności → „Wybierz plan” | `POST /checkout` |
| Płatność | Stripe Checkout (`tryb: "checkout"`) | `?zakup=udany&sesja=…` albo `?zakup=anulowany` |
| Potwierdzenie | `POST /powrot` uzgadnia stan bez czekania na webhook | karta „Zakup przyjęty” z planem i datą odnowienia |
| Faktura | `GET /faktury?odswiez=1` zaraz po powrocie | lista faktur z PDF i podglądem |
| Przedłużenie dostępu | moduł Płatności → pasek wykorzystania → „Przedłuż dostęp” i wybór kwoty z cennika (do modułu prowadzi też komunikat o braku kredytów w rozmowie) | `POST /doladowanie/checkout`; kredyty dopisuje webhook po potwierdzeniu wpłaty, a ich liczbę serwer wylicza z wpłaconej kwoty |
| Zmiana planu | `POST /checkout` przy opłaconym planie (`tryb: "portal"`) | przepływ `subscription_update_confirm` w Billing Portal, z wybraną ceną i kuponem |
| Zmiana planu z Grupą (przełącznik `NEXUS_PLATNOSCI_ZMIANA_GRUPY`) | moduł Płatności → „Zmień na ten plan” przy Grupie albo z Grupy: `POST /zmiana/podglad` (plan, okres, liczba osób) | podgląd faktury Stripe (`POST /invoices/create_preview`, `proration_behavior=create_prorations`), potem `POST /zmiana` ze znacznikiem z podglądu → zmiana subskrypcji z tym samym `proration_date` i kluczem idempotencji; przy wyjściu z Grupy grupa jest rozwiązywana (wiadomość „grupa-opuszczona” dla członków); stan planu i wiadomość „plan-zmieniony” przynosi webhook `customer.subscription.updated` |
| Rezygnacja | `POST /rezygnacja` | przepływ `subscription_cancel`, powrót na `?powrot=rozliczenia` |

Druga sesja Checkout założyłaby drugą subskrypcję temu samemu klientowi, dlatego
zmiana planu przy opłaconym planie **zawsze** idzie przez portal rozliczeniowy. Serwer
przekazuje tam pozycję bieżącej subskrypcji, identyfikator ceny wybranego planu oraz kod
promocyjny, jeżeli został podany — portal otwiera się na potwierdzeniu zmiany, a nie na
liście planów z panelu Stripe, więc wybór z cennika Nexusa nie jest powtarzany.

Wyjątkiem jest przejście na plan Grupa i z niego: Grupa ma w subskrypcji dwie pozycje (plan
i miejsca), a portal zmienia tylko jedną. Przy włączonym `NEXUS_PLATNOSCI_ZMIANA_GRUPY` takie
przejście idzie przez API subskrypcji (`uslugi.podglad_zmiany_planu`, `uslugi.zmien_plan_z_grupa`):
pozycja planu dostaje nową cenę, pozycja miejsc — liczbę osób, a przy wyjściu z Grupy znika.
Rozliczenie pozostałych dni trafia na najbliższą fakturę (`create_prorations`) — faktura
wystawiona od razu dałaby pełny przydział zakresu za samą dopłatę, bo przydział idzie za każdą
opłaconą fakturą subskrypcji. Bez przełącznika kasa odpowiada na takie przejście 409 z prośbą
o kontakt.

**Klient Stripe: adres i nazwa konta.** Klienta Stripe zakłada kasa przed pierwszą sesją
zakupu (`zapewnij_klienta` w `uslugi.py`) i od razu przekazuje mu adres e-mail konta portalu
oraz nazwę nabywcy: firmę (`PortalUser.company`), a gdy jej brak — nazwę konta
(`PortalUser.name`). Stripe umieszcza te dane na fakturze i w potwierdzeniu wpłaty oraz
pokazuje je w portalu rozliczeniowym. Według dokumentacji Stripe (parametr `customer` sesji
Checkout) kasa wypełnia wtedy pole adresu adresem klienta i nie pozwala go zmienić.

Klient założony wcześniej — bez adresu, z kluczem konta jako nazwą — dostaje brakujące dane
przy następnym zakupie: przy każdej sesji kasy i przy zmianie planu w portalu rozliczeniowym
(`uzupelnij_klienta`). Przy koncie z danymi nabywcy każdy zakup odczytuje klienta w Stripe
(GET), a zmienia go (POST) tylko wtedy, gdy czegoś brakuje. Uzupełnienie niczego nie
nadpisuje: adres trafia tylko do klienta bez adresu, więc adres wpisany w kasie albo zmieniony
w portalu rozliczeniowym zostaje, a nazwa zastępuje wyłącznie pustą albo klucz konta. Błąd
Stripe przy uzupełnianiu nie zatrzymuje zakupu; ostrzeżenie modułu sprzedaży w dzienniku
podaje identyfikator klienta, nie adres.

Konto bez danych nabywcy zakłada klienta jak dotąd — bez adresu, z kluczem konta jako nazwą —
i nie jest uzupełniane. Dotyczy to właściciela instalacji (`ADMIN_OWNER`, bez rekordu
w `portal_users`), klucza subskrypcji niebędącego identyfikatorem konta (subskrypcje sprzed
kluczowania kontem) i konta próbnego, którego adres w domenie `goscie.danaco-nexus.local`
nie odbiera poczty. Adres podaje wtedy kupujący w kasie, a Stripe zapisuje go przy kliencie.
Poza zakresem: późniejsza zmiana adresu albo nazwy w profilu konta nie przechodzi do Stripe,
a samo otwarcie portalu rozliczeniowego, bez zakupu, klienta nie uzupełnia.

**Zgody i dane nabywcy w kasie (S29).** Przy włączonym `NEXUS_PORTAL_ZGODA_REGULAMINU` (ten sam
przełącznik co akceptacja regulaminu w rejestracji, Z37) ekran planów ma nad kartami dwa pola:
akceptację regulaminu z numerem i datą wersji oraz żądanie rozpoczęcia usługi przed upływem 14 dni na
odstąpienie od umowy. Brzmienie obu podaje `GET /plany` (`zgody_kasy`, z `nexus/portal/zgody.py`).
`POST /checkout` bez obu pól kończy się `400`, a z nimi — po przyjęciu sesji przez Stripe — zostawia
dwa wpisy w rejestrze zgód (`portal_zgody`: `kasa` i `natychmiastowe-wykonanie`, z wersją regulaminu
i polityki i dokładnym brzmieniem). Sesja kasy dostaje wtedy `consent_collection.terms_of_service=required`
z `custom_text.terms_of_service_acceptance` (odsyłacz do regulaminu portalu), `tax_id_collection`
(NIP firmy — nieobowiązkowy dla kupującego), `billing_address_collection=required` i `customer_update`
(`name` i `address` = `auto`), więc nazwa firmy, NIP i adres trafiają do klienta Stripe i na faktury.
Zmiana planu w portalu rozliczeniowym wymaga pól i zapisuje zgody, ale nie ma sesji kasy. Warunek
włączenia: adres regulaminu w ustawieniach konta Stripe (dane publiczne) — bez niego Stripe odrzuca
sesję z `consent_collection`. Zmiana planu z Grupą (`/zmiana`) i doładowanie o pola nie pytają.

Stany brzegowe rozstrzyga `backend/nexus/platnosci/stany.py` (funkcja `stan_sprzedazy`)
i to serwer podaje tytuł, komunikat oraz działanie; interfejs (`StanPlanu.tsx`) zamienia
je na widok i przycisk:

| Kod stanu | Kiedy | Co widzi użytkownik |
|---|---|---|
| `sprzedaz_wylaczona` | brak klucza Stripe | Informacja, że konto pracuje na przydzielonych kredytach; zakup i kupon kończą się `409` z tym samym zdaniem |
| `plan_bezplatny` | konto bez zakupu (kod stanu historyczny) | „Konto bez wykupionego planu”: praca na przydzielonych kredytach i przycisk „Wybierz plan” |
| `plan_aktywny` / `okres_probny` | `active`, `trialing` | Data odnowienia i przejście do rozliczeń |
| `platnosc_niedokonczona` | `incomplete` | Co zrobić, żeby dokończyć płatność |
| `platnosc_odrzucona` | `past_due`, `unpaid` | Przycisk „Zapłać fakturę” (gdy jest nieopłacona faktura) albo poprawa karty |
| `subskrypcja_wygasla` | `canceled` albo zamknięty okres bez odnowienia | Powrót do stanu bez wykupionego planu i przycisk „Wybierz plan” |
| `rezygnacja_zlozona` | `cancel_at_period_end` | Data zakończenia i możliwość wznowienia; po minięciu opłaconego okresu — informacja o zakończeniu planu i przycisk „Wybierz plan”. Rozstrzyga przed `subskrypcja_wygasla`, bo odnowienia nie miało być |
| `czlonek_grupy` | członek grupy, której założyciel ma opłacony plan Grupa (`stan_czlonka_grupy`) | „Plan Grupa — opłaca założyciel <nazwa>”: grupa, wspólny zakres pracy i zadania naraz, własna przestrzeń, data „opłacony do”; bez działania i bez zakupu. Rozstrzyga przed każdym stanem własnej subskrypcji (rozdz. 12) |

Kupon nieważny nie jest stanem konta, tylko odpowiedzią `400` na `POST /kupon`; treść
bierze się z `KOMUNIKATY_KUPONU` i rozróżnia kod nieznany, wyłączony, przeterminowany
(z datą) oraz wyczerpany. Każdy komunikat kończy się podpowiedzią, co zrobić dalej.

## 5. Mapa zdarzeń Stripe

Kolejność jest stała: **zapis zdarzenia → zmiana stanu → zamknięcie wpisu**. Zdarzenie
trafia najpierw do `platnosci_zdarzenia` (klucz główny = identyfikator zdarzenia), więc
ponowne doręczenie tego samego zdarzenia kończy się odpowiedzią `{"duplikat": true}`
bez żadnej zmiany w bazie.

| Zdarzenie | Obsługa | Skutek |
|---|---|---|
| `checkout.session.completed` | `_checkout_zakonczony` | Powiązanie konta z klientem Stripe i wybranym planem (pełny stan przyniesie zdarzenie subskrypcji). Sesja doładowania (metadana `doladowanie`) nie dotyka subskrypcji — `_dopisz_doladowanie` dopisuje kredyty wyliczone z wpłaconej kwoty. Sesja z metadaną `pakiet` (pakiety wycofane 28.09.2026) niczego nie zmienia i zostawia ostrzeżenie w dzienniku aplikacji z identyfikatorem sesji, kontem i kwotą — do wyjaśnienia ręcznie |
| `customer.subscription.created` | `_subskrypcja_zmieniona` | Zapis planu (rozpoznanego po identyfikatorze ceny), okresu, stanu i dat |
| `customer.subscription.updated` | `_subskrypcja_zmieniona` | To samo: zmiana planu, wznowienie, zaległość, `cancel_at_period_end` |
| `customer.subscription.deleted` | `_subskrypcja_usunieta` | Stan `anulowana`, powrót do planu domyślnego |
| `customer.subscription.trial_will_end` | `_zapowiedz` | Bez zmiany stanu — wiadomość `okres-probny-konczy-sie` (3 dni przed końcem okresu próbnego) |
| `invoice.paid` | `_faktura` | Faktura w historii ze stanem `paid`, adresem PDF i adresem podglądu; przy fakturze subskrypcji także przydział kredytów na nowy okres |
| `invoice.payment_failed` | `_faktura` | Faktura w historii ze stanem nieopłaconym |
| `invoice.payment_action_required` | `_faktura` | Faktura w historii; wiadomość `platnosc-wymaga-potwierdzenia` (3-D Secure) |
| `invoice.upcoming` | `_zapowiedz` | Bez zapisu — to podgląd faktury bez identyfikatora; wiadomość `odnowienie-wkrotce` wyłącznie dla planu rocznego |

Po przetworzeniu zdarzenia `nexus.platnosci.powiadomienia.po_zdarzeniu` kolejkuje wiadomość do
konta (korespondencja stała, `dokumentacja/portal/README.md` → „Wysyłka poczty”). Zmianę planu, rezygnację
i jej cofnięcie rozpoznaje z porównania stanu subskrypcji przed zdarzeniem i po nim; błąd kolejki
trafia do dziennika i nie cofa zdarzenia (inaczej ponowienie Stripe zostałoby odrzucone jako duplikat).

Zdarzenia spoza wykazu są zapisywane ze stanem `pominiete` i kwitowane odpowiedzią
`200` — Stripe nie ponawia ich bez potrzeby. Błąd przetwarzania kończy się stanem
`blad` we wpisie i odpowiedzią `500`, czyli ponowieniem doręczenia przez Stripe.

Konto Stripe jest wspólne dla Nexusa, danaco-lex.pl i e-kancelaria.app, więc webhook
dostaje też faktury, subskrypcje i sesje zakupu innych produktów. Przed obsługą
`_uzytkownik` (`platnosci/zdarzenia.py`) ustala konto Nexusa: z `metadata.uzytkownik`,
`client_reference_id` albo metadanych subskrypcji na fakturze (`subscription_details`,
od API 2025-03-31 `parent.subscription_details`), a gdy ich brak — po kliencie Stripe
zapisanym w `platnosci_subskrypcje` (kasa zakłada go przed każdą sesją zakupu). Oznaczenie
liczy się tylko wtedy, gdy wskazuje konto Nexusa: identyfikator konta w zapisie z łącznikami,
adres konta portalu albo login administratora tej instalacji. Zdarzenie bez konta Nexusa
dostaje stan `pominiete`, w polu `blad` opis przyczyny, i niczego nie zmienia: nie zakłada
rekordu subskrypcji, nie zapisuje faktury, nie dopisuje kredytów. Nie trafia też do
właściciela instalacji. Zdarzenie z ceną z cennika Nexusa, ale bez konta (np. subskrypcja
założona ręcznie w panelu Stripe), ma w `blad` osobny opis i ostrzeżenie w dzienniku
aplikacji — do wyjaśnienia ręcznie.

## 6. Zmienne środowiskowe

Pełna sekcja znajduje się na końcu `.env.example`. W repozytorium nie ma i nie może się
znaleźć żadnego klucza, sekretu ani identyfikatora ceny.

| Zmienna | Znaczenie |
|---|---|
| `NEXUS_PLATNOSCI_STRIPE_KLUCZ` | Klucz tajny konta (`sk_…`). Pusty = sprzedaż wyłączona |
| `NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK` | Plik z kluczem (uprawnienia 600); ma pierwszeństwo przed wartością wprost |
| `NEXUS_PLATNOSCI_WEBHOOK_SEKRET` | Sekret podpisu webhooka (`whsec_…`) |
| `NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK` | Plik z sekretem webhooka |
| `NEXUS_PLATNOSCI_CENY` | `plan:okres=price_…;miejsca:okres=price_…` — identyfikatory cen z panelu Stripe. Pierwszy człon to kod planu albo `miejsca` (opłata za każdego użytkownika w planie Grupa), drugi — okres (`miesiac`, `rok`); pozycja z innym okresem jest pomijana z ostrzeżeniem w dzienniku. Pakiety kredytów wycofano 28.09.2026: klucz `pakiet:<kod>` jest pomijany z ostrzeżeniem „pakiety kredytów wycofane 28.09.2026” |
| `NEXUS_PLATNOSCI_KWOTY` | `plan:okres=kwota_w_groszach` — kwoty pokazywane w interfejsie |
| `NEXUS_PLATNOSCI_WALUTA` | Waluta rozliczeń (domyślnie `pln`) |
| `NEXUS_PLATNOSCI_API_URL` | Adres API Stripe (domyślnie `https://api.stripe.com/v1`) |
| `NEXUS_PLATNOSCI_WERSJA_API` | Nagłówek `Stripe-Version`; pusty = wersja konta |
| `NEXUS_PLATNOSCI_TIMEOUT_S` | Limit czasu jednego wywołania API (domyślnie 20 s) |
| `NEXUS_PLATNOSCI_ADRES_POWROTU` | Adres powrotu po zakupie; pusty = `NEXUS_PUBLIC_URL` |
| `NEXUS_PLATNOSCI_ZMIANA_GRUPY` | `1` — zmiana planu na Grupę i z Grupy w aplikacji (podgląd kosztu, rozliczenie proporcjonalne na najbliższej fakturze); domyślnie wyłączona — kasa odpowiada 409 z prośbą o kontakt |

Najprościej jednym poleceniem — skrypt pyta o klucz i ceny, zapisuje je z prawami 600,
uzupełnia `konfiguracja/nexus.env` produkcji, restartuje API i sprawdza, czy cennik naprawdę pokazuje przyciski zakupu:

```bash
sudo deploy/zapisz-stripe.sh
```

Skrypt przyjmuje klucze prawdziwe (`sk_live_…`) i testowe (`sk_test_…`). Sprzedaż testowa
z prawdziwymi płatnościami to klucz `sk_live_…` — wtedy zakupy testerów są rzeczywiste
i widać, czy ktoś naprawdę płaci. Tryb testowy Stripe służy wyłącznie do sprawdzenia, czy
ścieżka zakupu działa, i nie zastępuje pierwszej sprzedaży.

Ręcznie, gdyby skrypt nie pasował:

```bash
sudo install -m 600 -o danaco-nexus -g danaco-nexus /dev/null /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/stripe-klucz
printf '%s' 'sk_live_…' | sudo -u danaco-nexus tee /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/stripe-klucz >/dev/null
```

## 7. Konfiguracja produktów i cen w panelu Stripe

Do wykonania ręcznie, raz, przed uruchomieniem sprzedaży.

1. **Konto i waluta.** W panelu Stripe ustaw walutę rozliczeń na PLN i uzupełnij dane
   firmy (Danaco Holding Group Sp. z o.o.) — trafiają one na faktury.
2. **Produkty.** *Product catalog → Add product*: załóż produkty **Danaco Nexus
   Osobisty**, **Danaco Nexus Pro** i **Danaco Nexus Grupa**. Wszystkie trzy plany są
   płatne, więc każdy potrzebuje produktu; Osobisty zaczyna się okresem próbnym, a nie
   bezpłatnym planem.
3. **Ceny planów.** Do każdego produktu dodaj dwie ceny cykliczne w PLN: miesięczną
   i roczną. Zapisz ich identyfikatory (`price_…`).
4. **Cennik w środowisku.** Uzupełnij `NEXUS_PLATNOSCI_CENY` cenami planów, np.
   `pro:miesiac=price_…;pro:rok=price_…;zespol:miesiac=price_…;zespol:rok=price_…`,
   oraz `NEXUS_PLATNOSCI_KWOTY` tymi samymi kwotami, które ustawiono w Stripe (w groszach).
   Rozjazd kwot oznacza, że interfejs pokazuje inną cenę niż pobiera Stripe — to jedyne
   miejsce, w którym trzeba pilnować zgodności ręcznie. Przedłużenie dostępu nie potrzebuje
   ceny w Stripe: kasa składa pozycję z kwoty z cennika (`price_data`). Pakietów kredytów
   nie zakłada się od 28.09.2026 — wpisy `pakiet:<kod>` parser pomija, więc należy je usunąć.
5. **Portal rozliczeniowy.** *Settings → Billing → Customer portal*: włącz portal, zezwól
   na zmianę metody płatności, rezygnację i pobieranie faktur, ustaw język polski.
6. **Faktury.** *Settings → Billing → Invoices*: włącz automatyczne wystawianie faktur
   i generowanie PDF — bez tego pole `invoice_pdf` pozostaje puste i lista faktur nie ma
   czego pokazać.
7. **Kupony.** *Product catalog → Coupons*: załóż kupon i **kod promocyjny** (kod
   promocyjny, nie sam kupon — moduł szuka kodu przez `/v1/promotion_codes`; od API
   2025-09-30.clover kod podaje tylko identyfikator kuponu, więc moduł dociąga go
   z `/v1/coupons/{id}`).
8. **Webhook.** *Developers → Webhooks → Add endpoint*: adres
   `https://<adres-nexusa>/api/platnosci/webhook` i dziewięć zdarzeń obsługiwanych przez
   `OBSLUGA` w `backend/nexus/platnosci/zdarzenia.py` (rozdz. 5):
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`,
   `customer.subscription.trial_will_end`, `invoice.paid`, `invoice.payment_failed`,
   `invoice.payment_action_required`, `invoice.upcoming`. Zapowiedź odnowienia planu rocznego
   wymaga w *Billing → Subscriptions → Upcoming renewal events* wartości 7 dni, a żeby klient
   nie dostawał dwóch wiadomości o tym samym, w ustawieniach wiadomości do klientów
   (*Settings → Customer emails*, *Settings → Billing → Subscriptions and emails*) wyłącza się
   własne wiadomości Stripe o udanych i nieudanych płatnościach, o końcu okresu próbnego
   i o nadchodzącym odnowieniu (strony faktur `hosted_invoice_url` zostają). Oba ustawienia
   obejmują całe konto Stripe: przed zmianą trzeba ustalić, czy pozostałe serwisy na tym koncie
   nie polegają na wiadomościach Stripe albo na obecnym terminie `invoice.upcoming`. Do tego
   czasu klient Nexusa może dostać wiadomość i od Stripe, i od Nexusa.
   Konto Stripe jest wspólne z danaco-lex.pl i e-kancelaria.app,
   więc punkt dostanie zdarzenia tych typów z całego konta, także cudze faktury i subskrypcje.
   Obsługa pomija zdarzenia bez konta Nexusa (stan `pominiete`, bez zmian w bazie — rozdz. 5).
   Wersja API punktu może zostać wersją konta (2026-06-24.dahlia): moduł czyta obiekty i w tym
   kształcie, i w starszym. Sekret (`whsec_…`) zapisz w `NEXUS_PLATNOSCI_WEBHOOK_SEKRET_PLIK`.
9. **Restart usług.** Katalog planów i kwoty wczytują się przy starcie API.

## 8. Testowanie webhooków

**Bez sieci (test regresyjny).** `backend/tests/test_platnosci.py` podpisuje utrwalone
ładunki zdarzeń funkcją `podpisz_ladunek` i wysyła je na trasę webhooka. Sprawdzane są:
brak podpisu (400), zły podpis (400), zapis stanu, idempotencja powtórzonego zdarzenia,
anulowanie i faktury. Ten sam plik pokrywa stany brzegowe sprzedaży: serwer bez klucza
Stripe, płatność odrzuconą i niedokończoną, wygaśnięcie subskrypcji, złożoną rezygnację,
zmianę planu przez portal oraz kupon nieznany, przeterminowany i wyczerpany. Widoki
tych stanów sprawdza `frontend/src/platnosci/platnosci.test.tsx`.

```bash
.venv/bin/python -m pytest backend/tests/test_platnosci.py -q
```

**Z kontem testowym Stripe.** Na maszynie z dostępem do sieci i narzędziem `stripe`:

```bash
stripe login
stripe listen --forward-to http://127.0.0.1:8000/api/platnosci/webhook
# sekret z wyjścia polecenia (whsec_…) wpisz do NEXUS_PLATNOSCI_WEBHOOK_SEKRET
stripe trigger checkout.session.completed
stripe trigger customer.subscription.updated
stripe trigger invoice.paid
```

**Sprawdzenie idempotencji na żywo.** W panelu Stripe (*Webhooks → wybrane zdarzenie →
Resend*) wyślij to samo zdarzenie drugi raz. Odpowiedź powinna brzmieć
`{"otrzymano": true, "duplikat": true, …}`, a w tabeli `platnosci_zdarzenia` ma pozostać
jeden wiersz.

**Dziennik.** Przebieg przetwarzania widać w `platnosci_zdarzenia` (kolumny `status`,
`blad`, `przetworzone_at`) oraz w dzienniku API (`dane/app/logs`), który czyta `lnav`.

## 9. Limity planu: kredyty i reszta katalogu

Najważniejszy limit planu to **przydział kredytów** — to on rozstrzyga, ile pracy konto
wykona między odnowieniami. Opisuje go
[`dokumentacja/platnosci/KREDYTY.md`](KREDYTY.md): przelicznik pracy na kredyty, przydziały
z planu, przedłużenie dostępu kwotą i zasady naliczania. Kod: `backend/nexus/platnosci/kredyty.py`.

| Gdzie | Co się dzieje |
|---|---|
| `POST /api/rozmowy/{id}/messages` (`backend/nexus/api/conversations.py`) | `sprawdz_przed_zleceniem` zatrzymuje zlecenie przed rozpoczęciem pracy; puste konto dostaje `402` z powodem |
| Zakończony przebieg (`backend/nexus/agent/runner.py`) | `obciaz` pomniejsza saldo o koszt policzony ze zużycia modelu i dopłat za ciężkie narzędzia |
| `checkout.session.completed` z metadaną `doladowanie`, `invoice.paid` subskrypcji | przydział kredytów za wpłaconą kwotę (przedłużenie dostępu) albo na nowy okres (`backend/nexus/platnosci/zdarzenia.py`) |
| `GET /api/platnosci/kredyty` | saldo, sumy i 30 ostatnich zmian dla widoku `frontend/src/platnosci/Kredyty.tsx` |

Kredyty są kluczowane kontem (`owner_id`), tak samo jak subskrypcja, rozmowy i pliki.
Żadna odpowiedź ani komunikat błędu nie zdradza silnika ani kont usługodawcy; pilnuje
tego `backend/tests/test_kredyty.py`.

Pozostałe limity planu rozstrzyga `limity_uzytkownika()`
(`backend/nexus/platnosci/uprawnienia.py`) na podstawie aktywnej subskrypcji:

| Limit | Gdzie egzekwowany |
|---|---|
| `zadania_rownolegle` | przyjęcie wiadomości w rozmowie (`backend/nexus/api/conversations.py`) — ponad limit odpowiedź `409` z nazwą planu |
| `przestrzen_mb` | przyjęcie pliku (`backend/nexus/api/files.py`) i import z chmury do rozmowy (`backend/nexus/api/modules/cloud.py`) — plik, który nie mieści się w wolnym miejscu, kończy się `413` z komunikatem `komunikat_braku_miejsca()`; zajętość (pliki i skrzynki poczty) liczy `zajete_miejsce()`, z której korzysta też pasek modułu Pliki |
| `automatyzacje` | **nigdzie** — modułu automatyzacji w repozytorium nie ma, więc katalog tej liczby nie sprzedaje |
| `konta` | **nigdzie** — do czasu zakładania kont zespołowych przez portal |

Dla limitów bez wpięcia zostaje `sprawdz_limit(database, rodzaj, wartosc, uzytkownik="")`,
która zgłasza `LimitPrzekroczony` (`status = 402`).

`plik_mb` nie jest cechą planu: pozycje katalogu go nie zawierają, a
`limity_pozycji()` (`backend/nexus/platnosci/plany.py`) dopisuje wartość
`NEXUS_UPLOAD_LIMIT_MB` (`backend/nexus/api/files.py`) wspólną dla wszystkich planów.
Przestrzeń konta to co innego: jest cechą planu (`przestrzen_mb`) i rośnie wraz z nim.

Zalecany sposób zamiany wyjątku na odpowiedź HTTP w module:

```python
try:
    await sprawdz_limit(database, "konta", liczba_kont + 1)
except LimitPrzekroczony as blad:
    raise HTTPException(blad.status, str(blad)) from blad
```

## 10. Wpięcie ekranów w interfejs

Ekrany leżą w `frontend/src/platnosci/`:

| Plik | Zawartość |
|---|---|
| `api.ts` | Klient API, typy stanu sprzedaży, formatowanie kwot w złotych i dat w zapisie polskim |
| `Kredyty.tsx` | Pasek wykorzystania dostępu (bez liczb), historia zmian i przedłużenie dostępu kwotą z cennika (`POST /doladowanie/checkout`) |
| `BrakKredytow.tsx` | Stan „konto bez kredytów” pokazywany w oknie rozmowy po odmowie `402`, z przejściem do przedłużenia dostępu |
| `Plany.tsx` | Wybór planu: przełącznik miesiąc/rok, kod rabatowy, przydział kredytów, okres próbny, zakup albo zmiana planu |
| `ZgodyPrzedKasa.tsx` | Pola przed kasą (S29, przy `zgody_kasy.wymagana`): akceptacja regulaminu z wersją i żądanie rozpoczęcia usługi, błąd przy polach i fokus na niezaznaczonym |
| `ZmianaPlanuGrupy.tsx` | Zmiana planu na Grupę i z Grupy (S52, przy `zmiana_grupy` z `GET /plany`): liczba osób, podgląd kosztu (dopłata albo zwrot za pozostałe dni, opłata od odnowienia, rozwiązanie grupy) i potwierdzenie |
| `MojaSubskrypcja.tsx` | Stan planu, limity, faktury (z zapłatą zaległej) i rezygnacja |
| `StanPlanu.tsx` | Widok stanu sprzedaży: tytuł, komunikat i jedno działanie wskazane przez serwer |
| `index.tsx` | Strona modułu i powroty ze Stripe (`?zakup=udany&sesja=…`, `?zakup=anulowany`, `?powrot=rozliczenia`) |
| `platnosci.test.tsx` | Testy widoków: stany brzegowe, rezygnacja, zaległa faktura, powroty |

Rejestr interfejsu wykrywa moduły wzorcem `src/modules/*/index.tsx`. Moduł jest już
zarejestrowany plikiem `frontend/src/modules/platnosci/index.tsx`, który wskazuje na kod
ekranów:

```ts
// Rejestracja modułu Płatności. Kod modułu mieszka w src/platnosci/.
export { module } from "../../platnosci";
```

Adresy powrotu ze Stripe wskazują na `/m/platnosci`, czyli na ten właśnie moduł, więc
ścieżka zakupu jest domknięta po stronie interfejsu. Stripe jest już skonfigurowany:
`GET /api/platnosci/cennik` na produkcji odpowiada `"sprzedaz_aktywna": true`
(pierwszy odczyt 21.09.2026, ostatni 29.09.2026 po wydaniu 20260929-012813-3dc4001).

## 11. Zasady bezpieczeństwa przyjęte w module

- Publiczny jest wyłącznie cennik (`GET /api/platnosci/cennik`): katalog planów i kwoty,
  czyli treść przeznaczona do publikacji. Żadne pole tej odpowiedzi nie dotyczy konta.
- Klucze i sekrety wyłącznie ze środowiska albo z plików wskazanych środowiskiem; nic
  z tego nie trafia do repozytorium ani do odpowiedzi API.
- Cenę rozstrzyga serwer. Żądanie zakupu niesie wyłącznie kod planu, okres rozliczeniowy
  i opcjonalny kod rabatowy; identyfikator ceny pochodzi z konfiguracji, a nie od klienta.
- Webhook nie korzysta z sesji ani z ciasteczek. Brak nagłówka `Stripe-Signature`, zły
  podpis albo znacznik czasu poza oknem 300 s kończą się odpowiedzią `400`, zanim treść
  zostanie w ogóle rozebrana.
- Pozostałe punkty zmieniające stan działają pod istniejącą ochroną sesji i CSRF.
- Zdarzenie jest zapisywane przed zmianą stanu, a jego identyfikator jest kluczem
  głównym — to jedyny mechanizm idempotencji i nie wymaga dodatkowej blokady.
- Wiersz subskrypcji zmienia się w jednej transakcji z blokadą wiersza
  (`uslugi.zmien_rekord_subskrypcji`, `SELECT … FOR UPDATE`), a UPDATE obejmuje tylko pola
  zmienione przez daną obsługę: webhook i powrót z kasy (albo dwa webhooki naraz) nie nadpisują
  sobie pól, a kolejność zdarzeń rozstrzyga porównanie z `zdarzenie_at` pod tą samą blokadą.
- Testy nie łączą się z siecią: Stripe zastępuje atrapa protokołu `KlientStripe`.

---

## 12. Plan Grupa: miejsca, wspólny zakres pracy, przekazanie roli

Plan `zespol` (w interfejsie: **Grupa**) rozlicza się **za każdego użytkownika**, a zakres
pracy jest wspólny i kupuje go założyciel. Do wrześniowej zmiany był to sam opis w cenniku:
plan dawało się kupić, ale nie dawało się nikogo do grupy dodać.

**Rozliczenie.** Pozycja kasy dla tego planu ma `adjustable_quantity` (od 2 do 20 miejsc) —
kupujący ustala liczbę w kasie Stripe i zmienia ją później w portalu rozliczeniowym
(`platnosci/uslugi.py:_pozycja_zakupu`). Ilość z pozycji subskrypcji zapisuje webhook do
`platnosci_subskrypcje.miejsca` (`_miejsca_subskrypcji`). To ona, a nie `limity["konta"]`
z katalogu planów, rozstrzyga pojemność grupy — limit katalogu jest wartością zastępczą,
dopóki subskrypcji nie ma (konto testowe, chwila przed pierwszą płatnością).

**Kto płaci.** `platnosci/grupy.py:konto_rozliczeniowe` zwraca konto, z którego schodzi
praca: dla osoby poza grupą ją samą, dla członka — założyciela. Wywołują je cztery miejsca
i tylko te cztery: sprawdzenie przed zleceniem (`api/conversations.py`), naliczenie po
przebiegu (`agent/runner.py`), szybka akcja rozszerzenia (`api/modules/rozszerzenie.py`,
sprawdzenie i obciążenie) i widok wykorzystania (`api/modules/platnosci.py`).

**Limity planu.** Członek grupy, której założyciel ma opłaconą subskrypcję planu Grupa
(status z `STATUSY_UPRAWNIAJACE`), dostaje limity tego planu: `uprawnienia.limity_uzytkownika`
bierze je z `grupy.subskrypcja_grupy`, więc obejmuje to wszystkie miejsca egzekwowania
(zadania naraz, przestrzeń, konto Nextcloud z synchronizacją). Po wyjściu z grupy, jej
rozwiązaniu albo wygaśnięciu subskrypcji założyciela członek wraca do limitów własnego planu;
limit jego konta Nextcloud uzgadniają `DELETE /api/grupa…`, `POST /api/grupa/przyjmij`,
`POST /api/grupa/zalozyciel` i webhook subskrypcji założyciela
(`chmura_konta.uzgodnij_limit_po_zmianie_planu`, w tle po odpowiedzi dla Stripe). Zadania naraz
(8) liczą się **na całą opłaconą grupę** (`grupy.konta_wspolnego_limitu_zadan`): trwające
przebiegi założyciela i wszystkich członków. Przestrzeń (2 GB) liczy się **na każde konto
osobno** — zgodnie z cennikiem (decyzja właściciela z 28.09.2026: 2 GB na użytkownika).

**Widok i kasa członka.** Członek opłaconej grupy nie ma własnej subskrypcji, więc do 28.09.2026
moduł Płatności pokazywał mu „Konto bez wykupionego planu” i „Wybierz plan”, choć limity szły
już za planem Grupa. Warunek rozstrzyga `grupy.plan_grupy_czlonka` — ten sam co limity
(`subskrypcja_grupy`), więc widok zmienia się dokładnie wtedy, gdy limity. Dla członka
`GET /api/platnosci/subskrypcja` (i `plany`, `powrot`) podaje stan `czlonek_grupy` oraz pole
`grupa`: nazwę grupy, nazwę i adres założyciela, plan i `okres_do`, bez stanu płatności
założyciela; pozostałe pola opisują nadal własną subskrypcję konta (rezygnacja, portal, zaległa
faktura). To samo pole `grupa` niesie `GET /api/platnosci/kredyty`. Kasa odmawia członkowi
zakupu i zmiany planu (`rozpocznij_zakup`) oraz przedłużenia dostępu (`rozpocznij_doladowanie`:
wpłata trafiłaby na konto członka, z którego w grupie nic nie schodzi) odpowiedzią `409`,
zanim cokolwiek trafi do Stripe. Interfejs pokazuje „Plan Grupa — opłaca założyciel <nazwa>”,
cennik tylko do wglądu, wspólny zakres pracy bez przedłużania i pasek nad rozmową bez „Zmień
plan”. Z grupy członek wychodzi w sekcji Grupa; po wyjściu, rozwiązaniu grupy albo wygaśnięciu
subskrypcji założyciela wraca zwykły widok własnego planu i zwykła kasa.

**Zaproszenia.** Jednorazowy token, w bazie wyłącznie jako skrót, z terminem ważności
(`WAZNOSC_ZAPROSZENIA_DNI`). Przyjąć je może tylko konto o adresie, na który je wystawiono.
Odsyłacz wraca do interfejsu zapraszającego zamiast iść pocztą: skrzynka bywa
nieskonfigurowana, a wtedy zaproszenie przepadałoby bez śladu. Postać odsyłacza, podgląd
i przyjęcie opisuje [rozdział 13](#13-zaproszenia-do-grupy-odsyłacz-podgląd-i-przyjęcie).

**Role.** Założyciel jest dokładnie jeden. `przekaz_zalozyciela` zamienia role, a nie dodaje
drugiego założyciela; od tej chwili płaci i rozlicza się nowy. Subskrypcja Stripe nie
przechodzi z rolą, więc odbiorca musi mieć własny opłacony plan Grupa — inaczej przekazanie
jest odrzucane (członkowie straciliby limity planu i pulę pracy). Założyciel nie wyjdzie
z grupy, dopóki roli nie przekaże — inaczej zostałaby grupa bez płatnika. Konto należy
najwyżej do jednej grupy (warunek jednoznaczności w `grupy_czlonkowie`).

**Trasy.** `GET/POST/DELETE /api/grupa`, `POST /api/grupa/zaproszenia`, `POST /api/grupa/podglad`,
`POST /api/grupa/przyjmij`, `DELETE /api/grupa/czlonkowie/{id}`, `POST /api/grupa/zalozyciel`
(`api/modules/grupy.py`). Ekran: `frontend/src/platnosci/Grupa.tsx` w module Płatności.

**Testy.** `backend/tests/test_grupy.py` (reguły i trasy), `frontend/src/platnosci/grupa.test.tsx`
(co widzi założyciel, czego nie widzi członek, gdzie stoją działania nieodwracalne); widok
i kasa członka — `backend/tests/test_platnosci.py` (sekcja „Członek opłaconej grupy”)
i `frontend/src/platnosci/czlonek-grupy.test.tsx`.

## 13. Zaproszenia do Grupy: odsyłacz, podgląd i przyjęcie

Do 28.09.2026 zaproszenia nie dało się przyjąć. API wydawało odsyłacz
`/portal/grupa?zaproszenie=<token>`, portal nie miał takiej strony (404), a przyjęcia
(`POST /api/grupa/przyjmij`) nie wołał żaden ekran.

**Odsyłacz.** Powstaje w jednym miejscu: `platnosci/grupy.py:odsylacz_zaproszenia(token, adres_bazowy="")`.
Bez adresu bazowego zwraca ścieżkę `/m/platnosci#zaproszenie=<token>` (moduł Płatności, sekcja
Grupa) — taką oddaje `POST /api/grupa/zaproszenia` w polu `odsylacz`, a interfejs zapraszającego
dokleja do niej adres witryny. Token stoi we fragmencie adresu (Z72): przeglądarka nie wysyła
fragmentu serwerowi, więc token nie trafia do dziennika dostępu bramy ani do nagłówka Referer.
Interfejs (`Grupa.tsx:tokenZaproszenia`) czyta go z fragmentu, a z odsyłaczy wydanych wcześniej —
z zapytania (`?zaproszenie=`), i po przyjęciu albo zamknięciu karty zdejmuje go z adresu.
Wiadomość e-mail z zaproszeniem (`zaproszenie-do-grupy`,
`api/modules/grupy.py`) woła tę samą funkcję z adresem bazowym portalu i dostaje adres pełny;
dla osoby bez konta mówi, żeby założyła je w portalu na adres z zaproszenia. Nazwę parametru trzymają stałe
`PARAMETR_ZAPROSZENIA` w `platnosci/grupy.py` i w `frontend/src/platnosci/api.ts`.

**Przebieg.**

| Krok | Miejsce | Co się dzieje |
|---|---|---|
| 1 | `Grupa.tsx`, założyciel | `POST /api/grupa/zaproszenia` zwraca odsyłacz do przekazania osobie zapraszanej |
| 2 | przeglądarka zaproszonego | Otwiera `/m/platnosci#zaproszenie=…`; bez sesji widzi ekran logowania pod tym samym adresem |
| 3 | `Grupa.tsx`, karta zaproszenia | `POST /api/grupa/podglad` zwraca grupę, założyciela i termin ważności albo powód odmowy |
| 4 | przycisk „Przyjmij zaproszenie” | `POST /api/grupa/przyjmij`: konto wchodzi do grupy, token znika z adresu, sekcja pokazuje grupę i potwierdzenie, a strona przeładowuje pasek dostępu i limity planu |

**Podgląd.** `POST /api/grupa/podglad` przyjmuje `{token}` w treści żądania, nie w adresie, więc
token nie trafia do dziennika dostępu; działa pod sesją i nagłówkiem aplikacji. Sprawdza to samo
i w tej samej kolejności co przyjęcie (`grupy._zaproszenie_do_przyjecia`): zaproszenie nieznane,
wykorzystane, wygasłe, adres konta inny niż w zaproszeniu, konto już w grupie, grupa nie istnieje,
brak wolnych miejsc. Nazwę grupy, założyciela i termin dostaje wyłącznie konto o adresie
z zaproszenia; każda odmowa to `400` z powodem i bez danych grupy. Podgląd niczego nie zapisuje.

**Miejsca przy przyjęciu.** Zapraszanie liczy członków razem z oczekującymi zaproszeniami, ale
liczba miejsc potrafi potem spaść: założyciel zmniejsza ją w portalu Stripe albo subskrypcja
wygasa i zostaje limit planu. Przyjęcie sprawdza więc miejsca jeszcze raz i przy komplecie
odmawia („Wszystkie miejsca w grupie są już zajęte…”). W sesji zapisu przyjęcie odczytuje
zaproszenie ponownie — przyjęte w międzyczasie (druga karta, drugie kliknięcie) kończy się odmową.

**Karta w interfejsie.** Konto bez grupy widzi kartę zamiast formularza założenia grupy
(zaproszony zwykle nie ma planu Grupa, więc formularz prowadziłby do odmowy). Konto w grupie widzi
nad swoją grupą kartę z odmową serwera („najpierw z niej wyjdź”). Odmowa z podglądu chowa przycisk
przyjęcia; odmowa przy przyjęciu zostawia token w adresie. „Nie teraz” i „Zamknij” zdejmują token
z adresu, a zaproszenie zostaje ważne — ten sam odsyłacz działa ponownie.

**Logowanie.** Adres modułu bez sesji pokazuje ekran logowania w tym samym miejscu (`App.tsx`,
`resolveScreen`), więc po zalogowaniu okno otwiera moduł pod adresem z tokenem. Wejście przez
`/zaloguj?next=<adres>` wraca pod `next` razem z zapytaniem (`shell/route.ts:safeNext`).

**Zgodność.** Odsyłacze wydane wcześniej (`/portal/grupa?zaproszenie=…`, ważne do
`WAZNOSC_ZAPROSZENIA_DNI` dni) przekierowuje interfejs: `shell/route.ts:przeniesienie` podmienia
adres na `/m/platnosci#zaproszenie=…` w `App.tsx:currentLocation`, przed wyborem ekranu i bez
przeładowania. Działa to także wtedy, gdy powłokę podaje service worker z pamięci podręcznej.
Serwer odpowiada na stary adres powłoką aplikacji z kodem 404 (adresu nie ma w mapie portalu),
a przekierowanie wykonuje skrypt strony. Odsyłacze w postaci `/m/platnosci?zaproszenie=…`
(sprzed Z72) działają bez przekierowania — sekcja Grupa czyta token także z zapytania.

**Poza zakresem.** Zaproszony bez konta: ekran logowania aplikacji nie prowadzi do rejestracji,
a rejestracja w portalu (`/portal/konto`) nie wraca pod odsyłacz. Konto zakłada się w portalu
na adres z zaproszenia, a potem otwiera odsyłacz ponownie.

**Testy.** `backend/tests/test_grupy.py` (postać odsyłacza, podgląd tylko dla adresu z zaproszenia,
wygasłe zaproszenie, miejsca przy przyjęciu, droga przez API od odsyłacza do przyjęcia),
`frontend/src/platnosci/grupa.test.tsx` (karta, przyjęcie, zdjęcie tokenu z adresu, komunikaty
odmowy), `frontend/src/__tests__/zaproszenie-grupy.test.tsx` (przekierowanie z portalu, logowanie
w miejscu i przez `?next=`), `frontend/src/__tests__/route.test.ts` (`przeniesienie`).

## 14. Wiążące fakty o planach i spójność oferty

Liczby planów trafiają na wiele powierzchni: cennik (z serwera), stronę produktu, portal
z regulaminem i artykułami, aplikację i wiadomości. Część z nich jest wpisana w tekst na stałe,
więc zmiana w katalogu nie przenosi się sama — każda zmiana cennika z 28.09.2026 zostawiała
którąś powierzchnię w tyle. Lista wiążących faktów (`backend/nexus/platnosci/fakty.py`) nie
wpisuje liczb drugi raz, tylko wylicza je z miejsc, które je egzekwują:

| Fakt | Źródło |
|---|---|
| nazwy planów, zadania naraz, przestrzeń, zakres pracy (krotność względem planu Osobisty), okres próbny i jego przestrzeń, adresy @nexus.mail.pl, wersje plików, synchronizacja | katalog `plany.py` |
| najmniejsza liczba użytkowników Grupy | `uslugi.MIEJSC_MIN` (test pilnuje, żeby `powiadomienia.MIEJSC_MIN` była taka sama) |
| kwoty przedłużenia dostępu | `kredyty.KWOTY_DOLADOWANIA_GR` |
| konto bez opłaconego planu | `uprawnienia.limity_planu` |
| czas życia konta próbnego | `api/auth.GOSC_DNI` |
| limit pliku, czas zadania | konfiguracja (`NEXUS_UPLOAD_LIMIT_MB`, `NEXUS_RUN_TIMEOUT_MINUTES`, `NEXUS_RUN_TIMEOUT_RESEARCH_MINUTES`) |
| ceny | środowisko (`NEXUS_PLATNOSCI_KWOTY`) przez `GET /api/platnosci/cennik` |

Wersja do czytania: [`FAKTY.md`](FAKTY.md), generowana poleceniem
`python -m nexus.platnosci.fakty --zapisz` (katalog `backend/`); test sprawdza, czy jest aktualna.

**Kontrola tekstów.** `backend/tests/test_spojnosc_oferty.py` (bramka wydań) sprawdza **fakty,
nie brzmienie**. W zdaniach powierzchni szuka liczb z ich znaczeniem — przestrzeni i limitu
pliku, zadań naraz, dni próbnych i planu, który je ma, czasu życia konta próbnego, krotności
zakresu, kwot przedłużenia, najmniejszej liczby użytkowników Grupy, adresów e-mail, czasu
zadania, liczby i nazw planów — i porównuje je z listą. Zdanie przepisane innymi słowami
przechodzi, zdanie z inną liczbą — nie. Sztuczna zmiana katalogu w teście (przestrzeń, zadania
naraz, przydział kredytów, dni próbne, kwoty) kończy się błędem, a `GET /api/platnosci/cennik`
musi podawać te same fakty co lista. Powierzchnie: `frontend/src/landing`, `seo.ts`,
`frontend/src/portal` (z regulaminem), `dokumentacja/portal/tresci-{blog,wiedza,startowe}`, ekrany
aplikacji (`platnosci`, `shell`, `demo`, `components`, `modules`, `ui`, `stany.py`), szablony
poczty (`.txt`, tematy, zajawki i przykłady z `wiadomosci.json`) oraz zdania katalogu, które idą
przez cennik. Pomijane: testy, pliki generowane, projekt dokumentów 1.4, panel administratora.

**Znane rozbieżności.** Rozbieżność czekająca na decyzję stoi w `fakty.ZNANE` z powodem —
raport ją pokazuje, ale nie zatrzymuje wydania; test wymaga usunięcia wpisu, gdy rozbieżność
zniknie. Stan na 29.09.2026: limit czasu zadania na stronie produktu (decyzja D07) i „kwota
wskazana przez Użytkownika” w regulaminie 1.3 (projekt 1.4 czeka na radcę).

**Z cenami instalacji.** Ceny i przydziały działającej instalacji porównuje wiersz poleceń:

```bash
curl -s https://danaco-nexus.pl/api/platnosci/cennik > cennik.json
cd backend && python -m nexus.platnosci.fakty --sprawdz --cennik ../cennik.json
```

„KATALOG ≠ CENNIK” oznacza rozjazd repozytorium z instalacją, „BŁĄD” — tekst niezgodny z faktami
(z cenami: także „89 zł miesięcznie” czy „49 zł za osobę” wobec cennika).

**Granice.** Witryna (osobne repozytorium) — bramka SEO Z25. Zdania katalogu z liczebnikami
(„Cztery zadania naraz”, „Pięciokrotnie większy zakres pracy”) zostają w `plany.py` (decyzja
właściciela: bez zmian w tym pliku); kontrola sprawdza je wobec liczb katalogu.
