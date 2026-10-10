# Korespondencja stała — lista kontrolna wiadomości Nexusa

| | |
|---|---|
| **Dotyczy** | 3 wiadomości z `backend/nexus/portal/szablony_poczty` (`strony-wycofanie`, `kontakt-zespol`, `kontakt-potwierdzenie`; źródło: `narzedzia/poczta/tresci.py`, `system.py`). Wiadomości kont, płatności i grup należą do Nexus Home — w `tresci.py` mają `wdrozona=False` |
| **Stan w Nexus Home (10.10.2026)** | Home wysyła wiersze 1, 2, 3, 5 i 23 (`nexus-home-cli zmiana-dokumentow`). Wiersze 6–7 (okres próbny) i 20–22 (grupy) odpadły z umową planów z 07.10.2026 — katalog Home nie ma okresów próbnych ani planu Grupa. Wiersze 4, 8–19 i 24 po przeniesieniu kont nie wychodzą z żadnej usługi: do decyzji, które przenieść do Home, a które zostawić poczcie Stripe (rachunki, nieudane płatności) |
| **Narzędzie** | `narzedzia/poczta/wysylka_probna.py` — kontrola treści i wysyłka próbna z przykładowymi zmiennymi |
| **Kiedy powtarzać** | po każdej zmianie w `narzedzia/poczta/`, po zmianie `NEXUS_PORTAL_FIRMA_*` albo nadawcy poczty, przed każdą kampanią |
| **Ostatnia próba** | 2026-09-28: kontrola treści 23/23, render w lokalnym mailpit 23/23; 2026-09-29 (wiadomości aktywacyjne, S41): kontrola treści 24/24, render w lokalnym mailpit `potwierdzenie-adresu` z pierwszym krokiem, `pierwsze-zadanie` (24 h i 72 h) i `okres-probny-konczy-sie` z bilansem — drogą kolejki i procesu roboczego; 2026-09-29: kontrola treści i render w lokalnym mailpit 27/27 (nowe `strony-wycofanie`, `kontakt-zespol`, `kontakt-potwierdzenie` — OK); doręczenie i zdarzenia Stripe — do wykonania |

Polecenia uruchamia się interpreterem środowiska backendu (`$PY` — to samo, w którym działają testy,
na przykład `backend/.venv/bin/python` po `uv sync`), bo narzędzie składa wiadomości kodem aplikacji.

## 1. Kontrola treści (bez wysyłki)

```
$PY narzedzia/poczta/wysylka_probna.py --sprawdz
python3 narzedzia/poczta/build.py --sprawdz
```

Pierwsze polecenie składa każdą wiadomość tym samym kodem co produkcja (`korespondencja.zbuduj`) z przykładami
z `wiadomosci.json` i dla każdej sprawdza: brak resztek składni szablonu, odsyłacze wyłącznie `https://`
albo `mailto:`, dane firmy w stopce wersji tekstowej i HTML, brak zdań wycofanych (rozdz. 3). Kod 1, gdy którakolwiek
wiadomość ma usterkę. Drugie — że pakiet szablonów zgadza się ze źródłem. Test `backend/tests/test_wysylka_probna.py`
robi to samo w bramce wydań.

## 2. Render w lokalnym serwerze testowym (mailpit)

Wiadomości nie wychodzą poza serwer. Wolne porty dobrać przed startem (`ss -ltn`).

```
/danaco-nexus/danaco-programs/bin/mailpit --smtp 127.0.0.1:18025 --listen 127.0.0.1:18026 --database "$TMPDIR/mailpit-proba.db" &
$PY narzedzia/poczta/wysylka_probna.py --do proba@danaco-nexus.test --port 18025
curl -s http://127.0.0.1:18026/api/v1/messages | jq '.total'                 # oczekiwane: 27
curl -s http://127.0.0.1:18026/api/v1/message/<ID>/html-check | jq '.Total'  # zgodność z klientami poczty
```

Podgląd w przeglądarce: tunel na port 18026 i `http://127.0.0.1:18026/`. Sprawdzić: polskie znaki w temacie
i treści, obie wersje (HTML i tekst), przyciski i odsyłacze, stopkę z danymi spółki, tryb ciemny klienta.
Po próbie zatrzymać mailpit i usunąć bazę.

## 3. Treść poprawiona 28.09.2026 (S20)

| Wiadomość | Było | Jest | Dlaczego |
|---|---|---|---|
| `dostep-konczy-sie` | „przedłuż dostęp — kwotę wybierasz Ty, od {{ minimum }}” | „przedłuż dostęp jedną z kwot w module Twój plan, od {{ minimum }}” | doładowanie przyjmuje tylko stałe kwoty (20–200 zł) |
| `dostep-wyczerpany` | „Przedłuż dostęp: od {{ minimum }}” | „jedna z kwot w module Twój plan, od {{ minimum }}” | jak wyżej |
| `okres-probny-start` | „Nexus pracuje w węższym zakresie” | „obowiązuje zakres okresu próbnego” | brzmienie neutralne do decyzji o zakresie próby (S26 lejka) |
| `okres-probny-konczy-sie`, `rezygnacja-przyjeta`, `plan-zakonczony`, `platnosc-nieudana`, `grupa-opuszczona` | „węższy zakres” / „węższy zakres okresu próbnego” | „zakres konta bez planu” — jedno brzmienie tego, co zostaje po końcu planu | dwie różne obietnice po rezygnacji |
| `plan-aktywny` | „Plan działa od razu, więc przy odstąpieniu płacisz za część usługi wykonaną do tego dnia.” | zdanie usunięte; zostaje odesłanie do regulaminu, rozdz. 6 | kasa nie zbiera żądania rozpoczęcia świadczenia — zdanie wraca z brzmieniem prawnika (S29 lejka) |

Zostaje bez zmian do decyzji: słowo jednostki pracy (S05 lejka), hasło stopki „Twoja AI. Pod Twoim dachem.” (S47 lejka).

## 4. Doręczenie na przedsionku — do wykonania przez operatora (po S10)

Warunek: działająca poczta systemowa (`GET /api/portal/stan` → `poczta_dziala: true`) i `NEXUS_PORTAL_FIRMA_*`
w konfiguracji przedsionka. Wysyłka drogą produkcji — kontem systemowym z konfiguracji środowiska — na skrzynkę
testową właściciela (zewnętrzną: Gmail albo Outlook):

```
sudo -u danaco-nexus bash -c 'set -a; . /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus/staging/nexus.env; \
  exec <venv przedsionka>/bin/python narzedzia/poczta/wysylka_probna.py --do <skrzynka testowa> --przez-portal'
```

Dla każdej wiadomości zapisać: nagłówek `Authentication-Results` (spf, dkim, dmarc = pass), folder (odebrane
czy spam), polskie znaki, działające odsyłacze, dane spółki w stopce.

## 5. Zdarzenia Stripe w trybie testowym — do wykonania przez właściciela i tor płatności

Kluczem testowym Stripe na przedsionku: kasa z okresem próbnym, `customer.subscription.trial_will_end`,
`invoice.payment_failed`, rezygnacja i wznowienie, doładowanie. Każde zdarzenie daje **dokładnie jedną**
wiadomość w `poczta_kolejka` w stanie `wyslana`, a Stripe nie wysyła tej samej informacji drugi raz
(tabela nadawców z przeglądu panelu Stripe, S04 lejka; decyzja D7 lejka: które wiadomości wysyła Stripe).

## 6. Lista 27 wiadomości

Kolumny: kontrola treści i render — wynik próby z 2026-09-28, dla wiadomości 24–27 z 2026-09-29 (w nawiasie odsetek
właściwości HTML obsługiwanych przez klientów poczty według kontroli mailpit); doręczenie i Stripe — do wykonania
według rozdz. 4 i 5. Wiadomości aktywacyjne (wiersz 24 i bloki w wierszach 1 i 7) działają wyłącznie przy
`NEXUS_PORTAL_POCZTA_AKTYWACYJNA=1` (`dokumentacja/portal/README.md`, „Wysyłka poczty”); przy wyłączonym przełączniku
wiersze 1 i 7 są znak w znak takie jak w próbie z 2026-09-28.

| Nr | Kod | Wiadomość | Zdarzenie wyzwalające | Nadawca | Treść | Render | Doręczenie | Zdarzenie Stripe |
|---|---|---|---|---|---|---|---|---|
| 1 | `potwierdzenie-adresu` | Potwierdzenie adresu po założeniu konta | Rejestracja konta w portalu; także „Wyślij odsyłacz ponownie” na stronie konta. | Nexus | OK | OK (86,7%) | do wykonania | nie dotyczy |
| 2 | `reset-hasla` | Ustawienie nowego hasła (odzyskiwanie) | Prośba o odsyłacz „Odzyskaj hasło” dla istniejącego, aktywnego konta. | Nexus | OK | OK (89,1%) | do wykonania | nie dotyczy |
| 3 | `haslo-zmienione` | Powiadomienie o zmianie hasła | Zmiana hasła w portalu, ustawienie hasła odsyłaczem, zmiana hasła w aplikacji (Ustawienia → Konto). | Nexus | OK | OK (88,5%) | do wykonania | nie dotyczy |
| 4 | `nowe-logowanie` | Logowanie z nowego urządzenia | Udane logowanie z przeglądarki i sieci, których konto nie używało w ostatnich 90 dniach (nie przy pierwszym logowaniu po rejestracji). | Nexus | OK | OK (88,9%) | do wykonania | nie dotyczy |
| 5 | `konto-usuniete` | Potwierdzenie usunięcia konta | Usunięcie konta w panelu klienta (hasło i słowo USUWAM). | Nexus | OK | OK (87,7%) | do wykonania | nie dotyczy |
| 6 | `okres-probny-start` | Start planu z okresem próbnym (Osobisty) | Faktura 0 zł otwierająca okres próbny (`invoice.paid`, `subscription_create`). | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (89,1%) | do wykonania | do wykonania |
| 7 | `okres-probny-konczy-sie` | Przypomnienie o końcu okresu próbnego | `customer.subscription.trial_will_end` (3 dni przed końcem). | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (90,4%) | do wykonania | do wykonania |
| 8 | `plan-aktywny` | Zakup planu — plan aktywny (z rachunkiem) | Pierwsza opłacona faktura subskrypcji (`invoice.paid`, `subscription_create`, kwota > 0). | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (90,4%) | do wykonania | do wykonania |
| 9 | `platnosc-przyjeta` | Płatność przyjęta — odnowienie planu | Opłacona faktura cykliczna (`invoice.paid`, `subscription_cycle`, kwota > 0). | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (90,6%) | do wykonania | do wykonania |
| 10 | `odnowienie-wkrotce` | Zapowiedź odnowienia planu rocznego | `invoice.upcoming` dla subskrypcji rocznych. | Nexus | OK | OK (90,4%) | nie dotyczy, dopóki plan roczny nie jest w sprzedaży | nie dotyczy (jw.) |
| 11 | `plan-zmieniony` | Zmiana planu albo liczby miejsc | `customer.subscription.updated` ze zmianą ceny albo ilości; rozliczenie z `invoice.paid` (`subscription_update`). | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (89,8%) | do wykonania | do wykonania |
| 12 | `rezygnacja-przyjeta` | Rezygnacja z planu przyjęta | `customer.subscription.updated`: `cancel_at_period_end` z false na true albo `cancel_at`. | Nexus | OK | OK (89,3%) | do wykonania | do wykonania |
| 13 | `plan-wznowiony` | Plan wznowiony po rezygnacji | `customer.subscription.updated`: `cancel_at_period_end` z true na false. | Nexus | OK | OK (90,4%) | do wykonania | do wykonania |
| 14 | `plan-zakonczony` | Koniec planu | `customer.subscription.deleted`. | Nexus | OK | OK (88,1%) | do wykonania | do wykonania |
| 15 | `platnosc-nieudana` | Nieudana płatność | `invoice.payment_failed` dla faktury subskrypcji. | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (90,2%) | do wykonania | do wykonania |
| 16 | `platnosc-wymaga-potwierdzenia` | Płatność czeka na potwierdzenie w banku (3-D Secure) | `invoice.payment_action_required`. | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (89,6%) | do wykonania | do wykonania |
| 17 | `dostep-przedluzony` | Przedłużenie dostępu (zakup jednorazowy) | `checkout.session.completed` w trybie `payment` z `metadata.doladowanie = 1`, `payment_status = paid`. | Nexus; sprawdzić dublowanie ze Stripe (S04) | OK | OK (91,1%) | do wykonania | do wykonania |
| 18 | `dostep-konczy-sie` | Dostęp w okresie dobiega końca (85%) | Udział zużycia po przebiegu przekracza 85% — raz na okres rozliczeniowy. | Nexus | OK | OK (88,2%) | do wykonania | nie dotyczy (zdarzenie zużycia) |
| 19 | `dostep-wyczerpany` | Dostęp w okresie wyczerpany | Saldo poniżej progu zlecenia albo zlecenie odrzucone — raz na okres, gdy okno aplikacji jest zamknięte. | Nexus | OK | OK (90,0%) | do wykonania | nie dotyczy (zdarzenie zużycia) |
| 20 | `zaproszenie-do-grupy` | Zaproszenie do grupy | Założyciel zaprasza adres e-mail do grupy (plan Grupa). | Nexus | OK | OK (89,5%) | do wykonania | nie dotyczy |
| 21 | `grupa-opuszczona` | Odłączenie od grupy albo rozwiązanie grupy | Założyciel usuwa członka albo rozwiązuje grupę. | Nexus | OK | OK (87,5%) | do wykonania | nie dotyczy |
| 22 | `grupa-nowy-zalozyciel` | Przejęcie roli założyciela grupy | Przekazanie roli założyciela innemu członkowi. | Nexus | OK | OK (91,0%) | do wykonania | nie dotyczy |
| 23 | `zmiana-dokumentow` | Zapowiedź zmiany regulaminu lub polityki prywatności | `nexus-home-cli zmiana-dokumentow --wyslij` — do aktywnych kont co najmniej 14 dni przed wejściem w życie. | Nexus Home | OK | OK (89,0%) | do wykonania | nie dotyczy |
| 24 | `pierwsze-zadanie` | Przypomnienie o pierwszym zadaniu (24 h i 72 h po rejestracji) | Pętla procesu roboczego co godzinę: konto z potwierdzonym adresem, 24–48 h albo 72–96 h po rejestracji, bez zadania; za przełącznikiem `NEXUS_PORTAL_POCZTA_AKTYWACYJNA`. | Nexus | OK (2026-09-29) | OK (87,8%, 2026-09-29) | do wykonania po włączeniu | nie dotyczy |
| 25 | `strony-wycofanie` | Zapowiedź wycofania publikacji stron ponad limit planu | Pętla produkcyjna (`NEXUS_PETLE_PRODUKCYJNE=1`, bramka `NEXUS_STRONY_LIMITY`): strony ponad limit planu dostają termin wycofania po karencji `NEXUS_STRONY_KARENCJA_DNI` — raz na termin. | Nexus | OK | OK (89,2%, 2026-09-29) | do wykonania | nie dotyczy |
| 26 | `kontakt-zespol` | Zgłoszenie z formularza kontaktowego — powiadomienie zespołu | Zgłoszenie z formularza kontaktowego (`POST /api/portal/kontakt`); odbiorca `NEXUS_PORTAL_KONTAKT_ZESPOL` (pusty = adres pomocy), Reply-To nadawcy. | Nexus | OK | OK (90,9%, 2026-09-29) | do wykonania | nie dotyczy |
| 27 | `kontakt-potwierdzenie` | Potwierdzenie przyjęcia wiadomości z formularza kontaktowego | To samo zgłoszenie; odbiorca — adres z formularza. Termin odpowiedzi tylko z `NEXUS_PORTAL_KONTAKT_CZAS_ODPOWIEDZI`. | Nexus | OK | OK (89,0%, 2026-09-29) | do wykonania | nie dotyczy |
