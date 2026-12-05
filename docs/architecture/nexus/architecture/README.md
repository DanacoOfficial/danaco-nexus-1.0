<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/architecture/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus — Pakiet dokumentacji architektury

| | |
|---|---|
| **Produkt** | Danaco Nexus |
| **Rodzaj** | Personal AI Workspace |
| **Opis** | Osobisty agent AI działający na serwerze Danaco: rozmowa z modelem Claude przez Claude Code CLI, narzędzia na plikach, OCR, obrazy, poczta, kalendarz, chmura osobista, baza wiedzy, moduł Kod, klienci PWA / Android / Windows / rozszerzenie przeglądarki. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.1 |
| **Status** | Deweloperski |
| **Data** | 2026-10-11 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Pakiet dokumentacji architektury — spis, zasady pakietu, kolejność czytania, zasady utrzymania |
| **Klasa dokumentu** | Dokument spinający |
| **Odbiorcy** | każdy, kto sięga po dokumentację architektury Danaco Nexus |
| **Przeznaczenie** | Wskazuje, który dokument odpowiada na które pytanie, i ustala zasady utrzymania pakietu w zgodzie z kodem. |
| **Zakres** | Trzy dokumenty pakietu, ich role, granice i wzajemne zależności |
| **Poza zakresem** | Treść merytoryczna — w dokumentach składowych; opisy funkcjonalne modułów — [`docs/architecture/nexus/moduly/`](../modules/) |
| **Dokument nadrzędny** | brak |
| **Dokumenty powiązane** | [`README.md`](../overview.md) repozytorium · [System projektowy](../../../../design/brand/nexus/design-system/design-system.md) |
| **Źródła normatywne** | kod repozytorium `nexus` |
| **Zasada nadrzędna** | Gdy dokument i kod się rozchodzą, rozstrzyga kod — a dokument poprawia się tego samego dnia. |

## Spis treści

1. [Co zawiera pakiet](#1-co-zawiera-pakiet)
2. [Kolejność czytania](#2-kolejność-czytania)
3. [Gdzie szukać odpowiedzi](#3-gdzie-szukać-odpowiedzi)
4. [Zależności między dokumentami](#4-zależności-między-dokumentami)
5. [Zasady pakietu](#5-zasady-pakietu)
6. [Najważniejsze ustalenia](#6-najważniejsze-ustalenia)
7. [Utrzymanie](#7-utrzymanie)

Opis katalogu: [Cel](#cel) · [Kto korzysta](#kto-korzysta) · [Wykaz](#wykaz) · [Sprzątanie](#sprzątanie)

---

## Cel

Pakiet dokumentów o architekturze Nexusa: jak ma być zbudowany i dlaczego, w jakiej kolejności go wdrażać oraz które zadania z tego wynikają.

## Kto korzysta

Architekt, zespół serwerowy, administrator serwera i właściciel produktu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `architecture-target.md` | architektura docelowa: warstwy, decyzje, zabezpieczenia, kryteria odbioru | zespół (git) | tak |
| `ROADMAPA.md` | etapy wdrożenia architektury z kryteriami odbioru i stanem realizacji | zespół (git) | tak |
| `BACKLOG.md` | rejestr zadań z plikami, nakładem i priorytetem | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

---

## 1. Co zawiera pakiet

| Dokument | Klasa | Odpowiada na pytanie |
|---|---|---|
| [architecture-target.md](architecture-target.md) | specyfikacja docelowa | Jak ma być zbudowany i dlaczego właśnie tak? |
| ROADMAPA.md | plan wdrożenia | W jakiej kolejności przejść z pierwszego do drugiego i kiedy etap jest zamknięty? |
| BACKLOG.md | rejestr zadań | Co konkretnie trzeba zrobić, w jakich plikach i jakim nakładem? |

Pakiet nie opisuje funkcji produktu. Te opisują [`docs/architecture/nexus/moduly/`](../modules/) i
[`README.md`](../overview.md) repozytorium.

---

## 2. Kolejność czytania

```
              ┌───────────────────────┐
              │ ARCHITEKTURA-DOCELOWA │  jak ma być i dlaczego
              │ rozdz. 17: kryteria    │
              └───────────┬───────────┘
                          │ kryteria stają się warunkami odbioru
                          ▼
              ┌───────────────────────┐
              │ ROADMAPA.md            │  siedem etapów, każdy z dowodem
              └───────────┬───────────┘
                          │ etapy rozbite na zadania
                          ▼
              ┌───────────────────────┐
              │ BACKLOG.md             │  zadania: pliki, nakład, priorytet
              └───────────────────────┘
```

Kto czyta pierwszy raz — po kolei. Kto szuka konkretu — przez tabelę w sekcji „Gdzie szukać odpowiedzi”.

---

## 3. Gdzie szukać odpowiedzi

| Pytanie | Dokument i miejsce |
|---|---|
| Jak działa kolejka i dlaczego bez brokera? | [Architektura docelowa, rozdz. 16](architecture-target.md#16-decyzje-i-odrzucone-warianty) |
| Jak ma wyglądać docelowy podział na warstwy? | [Architektura docelowa, rozdz. 2–3](architecture-target.md#2-warstwy) |
| Dlaczego rozmowa musi trafiać do tego samego procesu roboczego? | [Architektura docelowa, rozdz. 5](architecture-target.md#5-warstwa-wykonawcza-i-powinowactwo-sesji) |
| Jak mierzyć, że system działa? | [Architektura docelowa, rozdz. 12](architecture-target.md#12-obserwowalność) |
| Jak mierzyć, że system działa i kiedy ostrzega? | [Architektura docelowa, rozdz. 12](architecture-target.md#12-obserwowalność) |
| Od czego zacząć? | Roadmapa, etap 1 |
| Które zadanie wziąć teraz? | Backlog, rozdz. 2 — pozycje o priorytecie krytycznym |

---

## 4. Zależności między dokumentami

| Zmiana | Skutek dla pakietu |
|---|---|
| Zmiana decyzji architektonicznej | wpis w sekcji „Decyzje i odrzucone warianty” [Architektury docelowej](architecture-target.md) z wariantem odrzuconym |
| Zamknięcie etapu | przegląd priorytetów w Backlogu |

---

## 5. Zasady pakietu

1. **Fakt ma odsyłacz.** Każde zdanie o działaniu kodu wskazuje plik (numerów wierszy nie podajemy: starzeją się z każdym commitem).
   Zdanie bez odsyłacza jest projektem, nie opisem.
2. **Brak funkcji nazywa się wprost.** Piszemy „brak w kodzie”, nigdy „planowane”
   w dokumencie opisującym stan.
3. **Zmiana ma powód.** Każdy element architektury docelowej wskazuje ograniczenie,
   które usuwa. Bez ograniczenia element nie wchodzi do dokumentu.
4. **Kryterium jest sprawdzalne.** Odbiór opisuje obserwację albo polecenie, nie opinię.
5. **Identyfikator opisuje.** Zadania w Backlogu mają nazwy mówiące, czego dotyczą,
   a nie kody literowo-numeryczne.
6. **Diagram jest tekstem.** Rysunki są blokami znaków w kodzie źródłowym dokumentu,
   żeby dało się je czytać w przeglądzie zmian i poprawiać razem z treścią.

---

## 6. Najważniejsze ustalenia

Skrót dla osoby, która ma pięć minut.

**Co jest mocne w dzisiejszej architekturze.**

- Wykonanie zadań jest rozdzielone od API i oparte o kolejkę transakcyjną w PostgreSQL
  z `FOR UPDATE SKIP LOCKED` — wiele procesów roboczych zadziała bez zmian w kodzie
  (`services/nexus-api/nexus/worker.py`).
- Strumień zdarzeń ma trwałe źródło prawdy i wznowienie po identyfikatorze, więc
  zerwane połączenie nie gubi treści (`services/nexus-api/nexus/api/runs.py`).
- Rozszerzanie jest tanie: moduł API, moduł interfejsu, narzędzie agenta i tabela modułu
  są wykrywane automatycznie (`services/nexus-api/nexus/api/modules/__init__.py`,
  `services/nexus-api/nexus/tools/__init__.py`, `apps/nexus-web/src/modules/registry.ts`,
  `services/nexus-api/nexus/models/__init__.py`).
- Działania nieodwracalne wymagają zatwierdzenia przez człowieka — wysyłka poczty,
  usunięcie wydarzenia, polecenie zmieniające system na komputerze
  (`services/nexus-api/nexus/tools/mail.py`, `services/nexus-api/nexus/pending.py`,
  `services/nexus-api/nexus/tools/pc.py`).
- Granica narzędzi jest wyraźna: pliki wyłącznie po identyfikatorach, programy bez
  powłoki, limit czasu i anulowanie (`services/nexus-api/nexus/tools/base.py`,
  `tools/base.py`).

**Co jest najpilniejsze.**

Stan z kodu:

1. **Migracje schematu — w kodzie.** Schemat zakładają i zmieniają rewizje Alembic
   (`services/nexus-api/nexus/migrations`); procesy sprawdzają rewizję i schematu nie dotykają.
2. **Stan w pamięci procesu API — częściowo usunięty.** Zadania modułów twórczych są w tabeli
   `module_jobs` (`services/nexus-api/nexus/creative/tasks.py`), a nasłuch powiadomień ma osobny proces
   (`services/nexus-api/nexus/process_notifications.py`). Zostają rejestr gniazd komputerów
   (`services/nexus-api/nexus/api/modules/desktop.py`) i licznik prób w formularzu kontaktowym.
3. **Cicha degradacja kontekstu — widoczna.** Gdy proces roboczy nie widzi pliku sesji CLI,
   rozmowa dostaje streszczenie ostatnich wiadomości (`services/nexus-api/nexus/agent/runner.py`);
   przebieg jest teraz oznaczany (`runs.utrata_sesji`), liczony w metryce i objęty alarmem.
4. **Obserwowalność — w kodzie.** Dzienniki JSON z kontekstem zadania
   (`services/nexus-api/nexus/logging_setup.py`), metryki (`services/nexus-api/nexus/metrics.py`), ślady po `run_id`
   (`services/nexus-api/nexus/slady.py`) i alarmy progowe (`services/nexus-api/nexus/alerts.py`).
5. **Brak potoku kontroli.** `ruff`, `pytest`, `tsc` i `vitest` istnieją jako polecenia, ale nic ich
   nie uruchamia automatycznie — wyzwalacz wstrzymany decyzją właściciela o zakazie
   automatycznego uruchamiania testów.
6. **Kopii zapasowych plan nie obejmuje** (decyzja właściciela).

**Ograniczenie, którego nie da się obejść kodem.** Przepustowość systemu wyznacza limit
subskrypcji konta Claude, nie liczba rdzeni. System już go odczytuje i pokazuje
(`services/nexus-api/nexus/agent/runner.py`), więc planowanie zdolności musi zaczynać się
od tej wielkości.

---

## 7. Utrzymanie

| Zdarzenie | Działanie |
|---|---|
| Zamknięcie etapu roadmapy | przegląd priorytetów w Backlogu |
| Decyzja architektoniczna | wpis w sekcji „Decyzje i odrzucone warianty” [Architektury docelowej](architecture-target.md) |
| Wersja pakietu | wersję podnosi się wspólnie dla wszystkich trzech dokumentów |

Kontrola spójności przed wydaniem wersji pakietu:

| Kontrola | Sposób |
|---|---|
| Odsyłacze plikowe wskazują istniejące pliki | przegląd ścieżek z dokumentów |
| Liczby (narzędzia, moduły, tabele) zgadzają się z kodem | zliczenie rejestracji, katalogów modułów i klas modeli |
| Każde zadanie Backlogu należy do etapu albo grupy „poza etapami” | przegląd grup |
| Każdy etap ma sprawdzalne kryteria odbioru | przegląd tabel odbioru |

---

*Koniec dokumentu. Pakiet dokumentacji architektury — Dokument spinający, wersja 1.1, 2026-10-11.*

---
*Danaco Nexus — Personal AI Workspace · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: plik LICENSE. Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
