# Kredyty konta w Nexus Home — przydziały, obciążenie i księga

Kredyt jest **naszą** jednostką pracy i nigdy nie wychodzi do użytkownika. Klient kupuje
**dostęp**: plan daje zakres pracy na okres rozliczeniowy, a po jego wyczerpaniu dostęp
przedłuża się kwotą z cennika. W interfejsie widać pasek wykorzystania bez liczb.

**Czego nie robić:** nie wprowadzać słowa „kredyt”, liczby kredytów ani „pakietów kredytów” do
cennika, opisu okresu próbnego, regulaminu i komunikatów. Ten dokument opisuje mechanikę
rozliczeń, a nie język produktu.

## Podział: księga w Nexus Home, cennik pracy w aplikacji

Nexus Home prowadzi saldo i księgę (`backend/nexus_home/platnosci/kredyty.py`): przydziały
z planu i z doładowań, obciążenia i historię. Ile kredytów kosztuje praca (żetony modelu,
narzędzia, minuty maszyn), liczy aplikacja według własnego cennika i obciąża konto kwotą
(`kredyty.obciaz(database, konto, ile, opis, run_id, szczegoly)`). Interfejs API dla aplikacji
(sprawdzenie przed zleceniem i obciążenie po tokenie) należy do etapu 4.

## Przydziały

| Zdarzenie | Co się dzieje | Powód w księdze |
|---|---|---|
| Pierwsze zlecenie na koncie bez wcześniejszego przydziału (`POWODY_PRZYDZIALU`; zakup i wpis zerowy się nie liczą) | zakres próbny planu domyślnego (`probny_kredyty` Osobistego) — `kredyty.sprawdz_przed_zleceniem` → `pierwszy_przydzial` | `start` |
| Opłacona faktura na 0 zł otwierająca okres próbny | zakres próbny planu przez `pierwszy_przydzial`, tylko gdy konto nie dostało jeszcze przydziału; przy `NEXUS_HOME_PLATNOSCI_PROBNY_UZUPELNIENIE` — saldo uzupełnione do zakresu próbnego, raz na konto | `okres-probny` |
| Pierwsza opłacona faktura okresu płatnego i każde odnowienie (`invoice.paid`) | pełny przydział planu (`kredyty_okresowo`); plan z faktury (cena pozycji, potem metadane subskrypcji), rekord w bazie jest rezerwą | `odnowienie` |
| Przedłużenie dostępu (sesja Checkout `mode: "payment"` z metadaną `doladowanie`, potwierdzona wpłata) | kredyty z `kredyty_za_kwote` liczone z wpłaconej kwoty: 30 za złotówkę, wyłącznie kwoty z cennika (20, 50, 100, 150, 200 zł) | `zakup` |

Przydział z obiektu Stripe (faktura, sesja zakupu) ma `klucz_stripe` i jest jednorazowy: ponowione
zdarzenie i drugie zdarzenie o tym samym obiekcie niczego nie dopisują (indeks unikalny częściowy).

Kredyty w katalogu planów (`kredyty_okresowo`): Osobisty 4 000, Pro 20 000, Grupa 20 000. Zakres
próbny (`probny_kredyty`) ma tylko Osobisty: 300 (7 dni). Praca członka grupy schodzi z salda
założyciela (`grupy.konto_rozliczeniowe`).

## Zasady księgi

- **Saldo nie schodzi poniżej zera.** Obciążenie większe niż saldo zabiera resztę.
- **Puste konto nie przyjmuje zlecenia.** `sprawdz_przed_zleceniem` zgłasza `BrakKredytow`
  (`status = 402`) z komunikatem o dostępie, nie o kredytach; saldo dodatnie, ale mniejsze od kosztu
  zadania, daje komunikat „nie wystarczą”, a nie „wyczerpały się”.
- **Każda zmiana salda ma wpis w księdze** (`platnosci_kredyty_ruchy`): kiedy, ile, za co,
  z jakim saldem po operacji, identyfikator zadania aplikacji i dane rozliczenia.
- **Pasek wykorzystania** (`GET /api/konto/platnosci/kredyty`): udział zużycia 0–1, stan
  `w_porzadku`, `konczy_sie` (od 85%) albo `wyczerpany`, historia bez wartości. Konto bez żadnego
  przydziału nie jest „wyczerpane” — start przyjdzie z pierwszym zleceniem (`start_dostepny`).
- **Alarm przydziału.** Płatność (faktura subskrypcji powyżej 0 zł albo doładowanie) bez wpisu
  w księdze dłużej niż godzinę zgłasza `nexus-home-cli platnosci kontrola`.
