<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/payments/credits.md -->
<!-- Responsibility:   Documents credits.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kredyty konta — przelicznik Danaco Nexus

Kredyt jest **naszą** jednostką pracy agenta i nigdy nie wychodzi do użytkownika.
Klient kupuje **dostęp**: plan daje zakres pracy na okres rozliczeniowy, a po jego
wyczerpaniu dostęp przedłuża się kwotą, którą klient sam wpisuje w panelu Nexus Home
(przelicznik kwoty na kredyty prowadzi Home). W interfejsie widać pasek wykorzystania bez
liczb — decyzja właściciela, wrzesień 2026. To, na jakich warunkach i z jakimi limitami
rozliczamy się z dostawcą modelu, jest sprawą między nami a dostawcą: nie pojawia się
w interfejsie, w komunikatach błędów ani w odpowiedziach API.

**Czego nie robić:** nie wprowadzać słowa „kredyt”, liczby kredytów ani „pakietów
kredytów” do cennika, opisu okresu próbnego, regulaminu i komunikatów aplikacji. Ten
dokument opisuje mechanikę rozliczeń, a nie język produktu.

## Dlaczego kredyty, a nie „nieograniczone”

W fazie testów silnik pracuje na kontach subskrypcyjnych właściciela. Bez licznika jeden
użytkownik potrafi wyczerpać zasób całej grupy. Kredyt jest więc równocześnie pozycją
w cenniku i zaworem chroniącym wspólny limit.

## Cennik

| Pozycja | Stawka | Zmienna środowiskowa |
|---|---|---|
| 1000 żetonów wysłanych do modelu | 1 kredyt | `DANACO_NEXUS_1_CREDIT_1K_INPUT` |
| 1000 żetonów wygenerowanych przez model | 5 kredytów | `DANACO_NEXUS_1_CREDIT_1K_OUTPUT` |
| 1000 żetonów zapisanych przez model do pamięci podręcznej | 1 kredyt | `DANACO_NEXUS_1_CREDIT_1K_WRITE_MEMORY` |
| Opłata minimalna za przebieg | 1 kredyt | `DANACO_NEXUS_1_CREDIT_MINIMUM` |

Żetony odczytane z pamięci podręcznej liczą się jak wejściowe — to nadal praca modelu; zapis do pamięci
podręcznej ma osobną stawkę (zużywa limit kont silnika jak zwykłe wejście).
Koszt zaokrągla się w górę do pełnego kredytu. Stawki odczytuje się przy każdym naliczeniu,
więc zmiana cennika wymaga tylko restartu usługi.

### Dopłata za narzędzia liczone czasem maszyny

Część narzędzi kosztuje minuty procesora, a w rozmowie zostawia dwa zdania. Bez osobnej
stawki byłyby dla użytkownika praktycznie darmowe, a dla nas najdroższe. Tabela w
`services/nexus-api/nexus/payments/credits.py` (`KOSZT_NARZEDZI`):

| Narzędzie | Dopłata |
|---|---|
| `upscale_image` | 20 |
| `transcribe_audio` | 15 |
| `erase_objects` | 10 |
| `enhance_photo`, `retouch_portrait`, `ocr_documents` | 8 |
| `remove_background`, `change_background`, `enhance_document_scan` | 6 |
| `index_documents`, `translate_document` | 5 |
| `scholar_search` | 4 |
| `web_search`, `web_fetch_page` | 2 |

Dopłata liczy się za każde wywołanie narzędzia w przebiegu.

### Dopłata czasowa i minuty maszyn (cennik z 04.10.2026)

- **Czas pracy narzędzia.** Każde narzędzie, także dodane później, kosztuje 1 kredyt za każde pełne 10 sekund
  ponad pierwsze 10 (`DANACO_NEXUS_1_CREDIT_TIME_THRESHOLD_S`, `DANACO_NEXUS_1_CREDIT_TIME_STEP_S`). Dla wywołania liczy się większa z
  dwóch kwot: stała dopłata z tabeli albo dopłata czasowa.
- **Maszyny wirtualne** (narzędzie `srodowisko`): kredyty za każdą rozpoczętą minutę pracy w przebiegu —
  `windows` 5, `android` 5, `linux` 2 (`DANACO_NEXUS_1_CREDIT_MACHINE_<STREFA>`). Czas liczy się od pierwszej do ostatniej
  operacji na strefie; operacje `stan`, `wykaz` i `instrukcja` maszyny nie używają.

## Przydziały

Przydziały, saldo i księgę prowadzi Nexus Home (`nexus_home/payments/credits.py`, opis:
`nexus-home/dokumentacja/payments/credits.md`). Nexus nie przydziela kredytów: czyta saldo
i limity z `/api/access/accounts/{id}/settlement` i zgłasza do Home koszt zakończonej pracy
(`nexus.home.rozliczenie`). Grupę prowadzi Home; dla członka grupy Nexus czyta saldo i limity konta założyciela.

## Zasady naliczania

- **Każdy zakończony przebieg kosztuje**, także nieudany i anulowany: praca została wykonana,
  maszyna była zajęta.
- **Saldo nie schodzi poniżej zera.** Przebieg droższy niż saldo zabiera resztę i nic więcej —
  dług na koncie byłby dla użytkownika niezrozumiały.
- **Puste konto nie przyjmuje zlecenia.** Sprawdzenie następuje przed uruchomieniem pracy;
  dowiedzenie się o braku środków w połowie zadania byłoby gorsze niż odmowa na wejściu.
- **Każda zmiana salda ma wpis w księdze** Nexus Home (`platnosci_kredyty_ruchy`): kiedy, ile, za co
  i z jakim saldem po operacji. Bez księgi nie da się odpowiedzieć na pytanie „za co zeszły
  mi kredyty”, a to pierwsze pytanie płacącego użytkownika.

## Co widzi użytkownik

`GET /api/payments/credits` zwraca stan wykorzystania (pasek i stan słowny), saldo, sumę
przydziałów i sumę zużycia; historię zmian i przedłużenie dostępu pokazuje panel Nexus Home.
Nie zwraca niczego o kontach silnika: ani ich liczby, ani limitów, ani tego, które obsłużyło
dany przebieg. Komunikat przy przeciążeniu brzmi „Usługa jest chwilowo przeciążona”, a stan
limitów kont operatora trafia wyłącznie do dziennika (`nexus.agent.runner`).

Pilnuje tego test `services/nexus-api/tests/test_credits.py::test_komunikaty_bledow_nie_zdradzaja_kont_silnika`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
