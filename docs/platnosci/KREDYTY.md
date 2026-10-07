# Kredyty konta w Nexus Home — przydziały, obciążenie i księga

Kredyt jest **naszą** jednostką pracy i nigdy nie wychodzi do użytkownika. Klient kupuje
**dostęp**: plan daje zakres pracy na okres rozliczeniowy, a po jego wyczerpaniu dostęp
przedłuża się kwotą z cennika. W interfejsie widać pasek wykorzystania bez liczb.

**Czego nie robić:** nie wprowadzać słowa „kredyt”, liczby kredytów ani „pakietów kredytów” do
cennika, opisów planów, regulaminu i komunikatów. Ten dokument opisuje mechanikę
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
| Każda opłacona faktura subskrypcji (`invoice.paid`): zakup i odnowienie | pełny przydział planu (`kredyty_okresowo`); plan z ceny pozycji (klucz wyszukiwania albo identyfikator ceny zapamiętany w `platnosci_plany`), przy odnowieniu tej samej subskrypcji z bazy, potem z metadanych subskrypcji. Plan bez asystenta (Standard) dostaje wpis zerowy | `odnowienie` |
| Przedłużenie dostępu (sesja Checkout `mode: "payment"` z metadaną `doladowanie`, potwierdzona wpłata), tylko w planach z asystentem | kredyty z `kredyty_za_kwote` liczone z wpłaconej kwoty: 30 za złotówkę, wyłącznie kwoty z cennika (20, 50, 100, 150, 200 zł) | `zakup` |

Przydziału startowego ani zakresu okresu próbnego nie ma (umowa planów z 07.10.2026): konto bez
planu z asystentem nie dostaje kredytów. Wpisy `start` i `okres-probny` zostają w księgach sprzed tej
zmiany jako historia.

Przydział z obiektu Stripe (faktura, sesja zakupu) ma `klucz_stripe` i jest jednorazowy: ponowione
zdarzenie i drugie zdarzenie o tym samym obiekcie niczego nie dopisują (indeks unikalny częściowy).

Kredyty w katalogu planów (`kredyty_okresowo`) to 4 000 (zakres dawnego planu Osobisty) razy krotność
pracy agenta: Nexus Free i Personal Standard 0, Personal Premium 4 000 (×1), Professional 20 000 (×5),
Ultra AI 80 000 (×20); plan wewnętrzny `bez_limitu` 1 000 000. Praca zawsze schodzi z salda tego samego
konta.

## Zasady księgi

- **Saldo nie schodzi poniżej zera.** Obciążenie większe niż saldo zabiera resztę.
- **Puste konto nie przyjmuje zlecenia.** `sprawdz_przed_zleceniem` zgłasza `BrakKredytow`
  (`status = 402`) z komunikatem o dostępie, nie o kredytach; saldo dodatnie, ale mniejsze od kosztu
  zadania, daje komunikat „nie wystarczą”, a nie „wyczerpały się”.
- **Każda zmiana salda ma wpis w księdze** (`platnosci_kredyty_ruchy`): kiedy, ile, za co,
  z jakim saldem po operacji, identyfikator zadania aplikacji i dane rozliczenia.
- **Pasek wykorzystania** (`GET /api/konto/platnosci/kredyty`): udział zużycia 0–1, stan
  `w_porzadku`, `konczy_sie` (od 85%) albo `wyczerpany`, historia bez wartości. Konto bez żadnego
  przydziału nie jest „wyczerpane”; `doladowanie.dostepne` mówi, czy plan pozwala przedłużyć dostęp.
- **Alarm przydziału.** Płatność (faktura subskrypcji powyżej 0 zł albo doładowanie) bez wpisu
  w księdze dłużej niż godzinę zgłasza `nexus-home-cli platnosci kontrola`.
