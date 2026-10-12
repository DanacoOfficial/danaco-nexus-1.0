# Poczta systemowa Nexus Home

| | |
|---|---|
| **Zakres** | wiadomości e-mail wysyłane przez Nexus Home: katalog, wyzwalacze, szablony, kolejka, obrazy wiadomości |
| **Czytelnik** | programista i administrator Nexus Home |
| **Kod** | `backend/nexus_home/poczta/` (szablony w `szablony/`, opisy i zmienne w `szablony/wiadomosci.json`), `platnosci/powiadomienia.py`, `platnosci/zdarzenia.py`, `aplikacje.py` |
| **Lista kontrolna Nexusa** | `nexus/dokumentacja/poczta/lista-kontrolna.md` (27 wierszy; 14 dotyczy kont, planów i płatności) |

## 1. Zasady

Wiadomość trafia do kolejki `poczta_kolejka` i wychodzi przez konto `noreply` (`runbook.md`, rozdz. 4). Wiadomości zdarzeń
planu i dostępu kolejkuje `kolejka.zakolejkuj_raz` z kluczem deduplikacji: ponowione zdarzenie Stripe albo ponowione obciążenie
nie wysyła drugiej wiadomości. Błąd kolejkowania nie cofa obsługi płatności, trafia do dziennika. Wszystkie wiadomości są
informacjami o koncie, więc wychodzą niezależnie od zgód marketingowych.

## 2. Wiadomości wysyłane przez Home

| Kod | Zdarzenie | Klucz deduplikacji |
|---|---|---|
| `potwierdzenie-adresu` | rejestracja, ponowne wysłanie odsyłacza | kolejka bez klucza |
| `reset-hasla` | prośba o odzyskanie hasła | kolejka bez klucza |
| `haslo-zmienione` | zmiana hasła | kolejka bez klucza |
| `zmiana-adresu-potwierdz`, `zmiana-adresu-prosba`, `zmiana-adresu-wykonana` | zmiana adresu e-mail konta | kolejka bez klucza |
| `konto-usuniete` | usunięcie konta | kolejka bez klucza |
| `zmiana-dokumentow` | `nexus-home-cli zmiana-dokumentow --wyslij` | jeden raz na konto i zmianę |
| `wiadomosc-z-formularza` | formularz kontaktowy (do pomocy) | kolejka bez klucza |
| `plan-aktywny` | `invoice.paid`: zakup albo zmiana planu | `plan-aktywny:{faktura}` |
| `odnowienie-zapowiedz` | `invoice.upcoming`: kwota i dzień pobrania z podglądu faktury | `odnowienie-zapowiedz:{subskrypcja}:{termin}` |
| `platnosc-przyjeta` | `invoice.paid` odnowienia, doładowanie dostępu | `platnosc-przyjeta:{faktura lub sesja}` |
| `platnosc-nieudana` | `invoice.payment_failed`; przy `invoice.payment_action_required` wariant „potwierdź płatność” | `platnosc-nieudana:{faktura}:{wariant}` |
| `rezygnacja-przyjeta` | rezygnacja na koniec okresu | `rezygnacja:{subskrypcja}:{koniec}` |
| `plan-zakonczony` | `customer.subscription.deleted` | `plan-zakonczony:{subskrypcja}` |
| `dostep-konczy-sie` | obciążenie w księdze kredytów przenosi wykorzystanie przydziału przez 85% (`kredyty.PROG_OSTRZEZENIA`), dostęp jeszcze jest | `dostep-konczy-sie:{konto}:{okres}`, okres = koniec okresu subskrypcji albo miesiąc kalendarzowy |
| `dostep-wyczerpany` | obciążenie zmniejsza saldo poniżej progu zlecenia | `dostep-wyczerpany:{konto}:{klucz obciążenia}` |

`odnowienie-zapowiedz` wychodzi tylko przy rozpoznanej subskrypcji planu i koncie Home; termin to `next_payment_attempt`, a bez niego
`period_end` podglądu. Stripe wysyła `invoice.upcoming` na ustawioną liczbę dni przed odnowieniem (ustawienie w panelu Stripe, wykonuje właściciel).

## 3. Zestawienie z listą kontrolną Nexusa

Wiersze listy (`lista-kontrolna.md`, rozdz. 6) i ich dzisiejszy wykonawca:

| Wiersz listy | Kod listy | Wysyła | Uwaga |
|---|---|---|---|
| 1 | `potwierdzenie-adresu` | Home | szablon Home |
| 2 | `reset-hasla` | Home | |
| 3 | `haslo-zmienione` | Home | |
| 5 | `konto-usuniete` | Home | |
| 8 | `plan-aktywny` | Home | także zmiana planu (wiersz 11) |
| 9 | `platnosc-przyjeta` | Home | |
| 10 | `odnowienie-wkrotce` | Home jako `odnowienie-zapowiedz` | dla każdego planu, nie tylko rocznego |
| 11 | `plan-zmieniony` | Home jako `plan-aktywny` | `subscription_update` |
| 12 | `rezygnacja-przyjeta` | Home | |
| 14 | `plan-zakonczony` | Home | |
| 15 | `platnosc-nieudana` | Home | |
| 16 | `platnosc-wymaga-potwierdzenia` | Home jako `platnosc-nieudana` z wariantem „potwierdź” | |
| 17 | `dostep-przedluzony` | Home jako `platnosc-przyjeta` („przedłużenie dostępu”) | |
| 18 | `dostep-konczy-sie` | Home | |
| 19 | `dostep-wyczerpany` | Home | |
| 23 | `zmiana-dokumentow` | Home | |
| 26, 27 | `kontakt-zespol`, `kontakt-potwierdzenie` | Nexus | formularz kontaktowy witryny Nexusa; Home ma własną `wiadomosc-z-formularza` |
| 25 | `strony-wycofanie` | Nexus | limity stron to sprawa aplikacji |
| 24 | `pierwsze-zadanie` | Nexus (za przełącznikiem aktywacyjnym) | zdarzenie z aplikacji |
| 4 | `nowe-logowanie` | Home za przełącznikiem (domyślnie wyłączony) | przygotowane, do decyzji; logowanie z przeglądarki i sieci nieużywanych od 90 dni, pierwsze logowanie konta nie wysyła; włączone zapisuje skróty urządzeń (`poczta/nowe_logowanie.py`) |
| 6, 7 | `okres-probny-*` | nikt | katalog planów Home nie ma okresów próbnych |
| 13 | `plan-wznowiony` | Home za przełącznikiem (domyślnie wyłączony) | przygotowane, do decyzji; `customer.subscription.updated`, w którym `previous_attributes.cancel_at_period_end` było prawdą, a subskrypcja przestała kończyć się z końcem okresu |
| 20–22 | `zaproszenie-do-grupy`, `grupa-*` | nikt | plan Grupa odpadł z umową planów 07.10.2026 (rodziny i organizacje: zaproszenia obsługuje Home przez panel, bez wiadomości) |

Wiadomości Home spoza listy Nexusa: `zmiana-adresu-*` (3) i `wiadomosc-z-formularza`. Lista kontrolna jest w repozytorium Nexusa i tam wymaga
aktualizacji wierszy 4, 6–13, 18–22 (decyzja: przenieść do Home albo wygasić).

## 4. Obrazy i kroje wiadomości

Szablony wskazują `{{ zasoby }}/…`, czyli `{adres witryny}/marka/e-mail/v1/…` (`NEXUS_HOME_POCZTA_ADRES_WITRYNY`, domyślnie
`https://danaco-nexus.pl`). Pliki leżą w `strona/marka/e-mail/v1/` (`sygnet.png`, `monogram.png`, `witaj-jasny.png`, `kroje/`) i serwuje je
strona Home. Znaki w grafikach: tylko zatwierdzone znaki Nexus. Katalog jest wersjonowany: zmiana znaku to nowy katalog `v2`, bo wysłane
wiadomości nadal wskazują `v1`. Test `test_obrazy_wiadomosci_leza_w_stronie_home` pilnuje, żeby każdy plik użyty w szablonach istniał.

Brama (`platforma/caddy/danaco-nexus-home.caddy`) przekazuje dziś `/marka/e-mail/*` do aplikacji Nexus. Po wydaniu strony z tym katalogiem
trzeba usunąć `/marka/e-mail/*` z `@zgodnosc_aplikacji` (zostawić nagłówki `@marka_email`), wtedy pliki podaje Home.
