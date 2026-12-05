# Nexus Home — Kredyty konta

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
| **Tytuł** | Kredyty konta: przydziały, obciążenie i księga |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, zespół aplikacji platformy |
| **Przeznaczenie** | Opisuje mechanikę rozliczeń pracy aplikacji: skąd biorą się kredyty, jak się je obciąża i co zapisuje księga. |
| **Zakres** | podział odpowiedzialności, przydziały, zasady księgi |
| **Poza zakresem** | język produktu (kredyt jest jednostką wewnętrzną i nie wchodzi do cennika ani komunikatów), cennik pracy agenta w aplikacjach |
| **Dokument nadrzędny** | [Plany i płatności — katalog](README.md) |
| **Dokumenty powiązane** | [Plany i płatności](plany-i-platnosci.md) · [Integracja aplikacji](../integracja-aplikacji.md) |
| **Źródła normatywne** | `backend/nexus_home/platnosci/kredyty.py`, `backend/nexus_home/platnosci/plany.py`, `backend/nexus_home/plany_reczne.py`, `backend/nexus_home/aplikacje.py` |
| **Zasada nadrzędna** | Kredyt jest jednostką wewnętrzną i nie wychodzi do użytkownika: użytkownik kupuje dostęp, a w interfejsie widzi pasek wykorzystania bez liczb. |

## Spis treści

1. [Podział: księga w Nexus Home, cennik pracy w aplikacji](#1-podział-księga-w-nexus-home-cennik-pracy-w-aplikacji)
2. [Przydziały](#2-przydziały)
3. [Zasady księgi](#3-zasady-księgi)
4. [Kryteria odbioru](#4-kryteria-odbioru)

---

## 1. Podział: księga w Nexus Home, cennik pracy w aplikacji

Plan daje zakres pracy na okres rozliczeniowy, a po jego wyczerpaniu dostęp przedłuża się kwotą z
cennika. W cenniku, opisach planów, regulaminie i komunikatach nie występują słowo „kredyt”, liczba
kredytów ani „pakiety kredytów”.

Nexus Home prowadzi saldo i księgę (`platnosci/kredyty.py`): przydziały z planu i z doładowań,
obciążenia oraz historię. Ile kredytów kosztuje praca (żetony modelu, narzędzia, minuty maszyn), liczy
aplikacja własnym cennikiem i obciąża konto kwotą (`kredyty.obciaz(database, konto, ile, opis,
run_id, szczegoly)`). Aplikacje wołają Home przez `POST /api/dostep/konta/{sub}/kredyty/przed-zleceniem`
i `POST …/kredyty/obciazenia` ([Integracja aplikacji](../integracja-aplikacji.md), rozdz. „Rozliczenie pracy: kredyty”).

---

## 2. Przydziały

| Zdarzenie | Co się dzieje | Powód w księdze |
|---|---|---|
| Każda opłacona faktura subskrypcji (`invoice.paid`): zakup i odnowienie | pełny przydział planu (`kredyty_okresowo`); plan z ceny pozycji (klucz wyszukiwania albo identyfikator ceny zapamiętany w `platnosci_plany`), przy odnowieniu tej samej subskrypcji z bazy, potem z metadanych subskrypcji; plan bez asystenta (Standard) dostaje wpis zerowy | `odnowienie` |
| Przedłużenie dostępu (sesja Checkout `mode: "payment"` z metadaną `doladowanie`, potwierdzona wpłata), tylko w planach z asystentem | kredyty z `kredyty_za_kwote` liczone z wpłaconej kwoty: 30 za złotówkę, wyłącznie kwoty z cennika (20, 50, 100, 150, 200 zł) | `zakup` |
| Nadanie planu `bez_limitu` | jeden przydział 1 000 000 kredytów, klucz `wlasciciel:<konto>` | `plan` |
| Plan `pro_goscinny`: nadanie i początek każdego miesiąca kalendarzowego | przydział planu Professional, klucz `pro_goscinny:<konto>:<RRRR-MM>`, więc jeden wpis na konto i miesiąc (`plany_reczne.odnow_przydzialy`) | `odnowienie` |

Przydziału startowego ani zakresu okresu próbnego nie ma (umowa planów z 07.10.2026): konto bez planu z
asystentem nie dostaje kredytów. Wpisy `start` i `okres-probny` zostają w księgach sprzed tej zmiany
jako historia.

Przydział z obiektu Stripe (faktura, sesja zakupu) ma `klucz_stripe` i jest jednorazowy: ponowione
zdarzenie i drugie zdarzenie o tym samym obiekcie niczego nie dopisują (indeks unikalny częściowy).

Kredyty w katalogu planów (`kredyty_okresowo`) to 4 000 (zakres dawnego planu Osobisty) razy krotność
pracy agenta.

| Plan | Krotność | Przydział na okres |
|---|---|---|
| Nexus Free, Personal Standard | bez asystenta | 0 |
| Personal Premium | ×1 | 4 000 |
| Professional, Pro-gościnny | ×5 | 20 000 |
| Ultra AI | ×20 | 80 000 |
| Właściciel (`bez_limitu`) | — | 1 000 000 |

Praca zawsze schodzi z salda tego samego konta.

---

## 3. Zasady księgi

- **Saldo nie schodzi poniżej zera.** Obciążenie większe niż saldo zabiera resztę.
- **Puste konto nie przyjmuje zlecenia.** `sprawdz_przed_zleceniem` zgłasza `BrakKredytow`
  (`status = 402`) z komunikatem o dostępie, nie o kredytach; saldo dodatnie, ale mniejsze od kosztu
  zadania, daje komunikat „nie wystarczą”, a nie „wyczerpały się”.
- **Każda zmiana salda ma wpis w księdze** (`platnosci_kredyty_ruchy`): kiedy, ile, za co, z jakim
  saldem po operacji, identyfikator zadania aplikacji i dane rozliczenia.
- **Pasek wykorzystania** (`GET /api/konto/platnosci/kredyty`): udział zużycia 0–1, stan `w_porzadku`,
  `konczy_sie` (od 85%) albo `wyczerpany`, historia bez wartości. Konto bez żadnego przydziału nie jest
  „wyczerpane”; `doladowanie.dostepne` mówi, czy plan pozwala przedłużyć dostęp.
- **Alarm przydziału.** Płatność (faktura subskrypcji powyżej 0 zł albo doładowanie) bez wpisu w
  księdze dłużej niż godzinę zgłasza `nexus-home-cli platnosci kontrola`.

---

## 4. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Saldo nie schodzi poniżej zera, a obciążenie z tym samym kluczem nie powtarza się | `backend/tests/test_kredyty.py` |
| Drugi przydział z tego samego obiektu Stripe niczego nie dopisuje | `backend/tests/test_platnosci.py` |
| Przydział planu gościnnego jest jeden na konto i miesiąc | `backend/tests/test_konta_startowe.py` |

---

*Koniec dokumentu. Kredyty konta — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*
