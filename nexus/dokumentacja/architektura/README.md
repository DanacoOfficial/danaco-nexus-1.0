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
| **Poza zakresem** | Treść merytoryczna — w dokumentach składowych; opisy funkcjonalne modułów — [`dokumentacja/moduly/`](../moduly/) |
| **Dokument nadrzędny** | brak |
| **Dokumenty powiązane** | [`README.md`](../../README.md) repozytorium · [System projektowy](../../marka/design-system/DESIGN_SYSTEM.md) |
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
| `ARCHITEKTURA-DOCELOWA.md` | architektura docelowa: warstwy, decyzje, zabezpieczenia, kryteria odbioru | zespół (git) | tak |
| `ROADMAPA.md` | etapy wdrożenia architektury z kryteriami odbioru i stanem realizacji | zespół (git) | tak |
| `BACKLOG.md` | rejestr zadań z plikami, nakładem i priorytetem | zespół (git) | tak |

## Sprzątanie

Dokument aktualizuje się razem ze zmianą w katalogu; nieaktualny fragment poprawia się albo usuwa w tym samym commicie. Plików roboczych i kopii tu się nie zostawia.

---

## 1. Co zawiera pakiet

| Dokument | Klasa | Odpowiada na pytanie |
|---|---|---|
| [ARCHITEKTURA-DOCELOWA.md](ARCHITEKTURA-DOCELOWA.md) | specyfikacja docelowa | Jak ma być zbudowany i dlaczego właśnie tak? |
| [ROADMAPA.md](ROADMAPA.md) | plan wdrożenia | W jakiej kolejności przejść z pierwszego do drugiego i kiedy etap jest zamknięty? |
| [BACKLOG.md](BACKLOG.md) | rejestr zadań | Co konkretnie trzeba zrobić, w jakich plikach i jakim nakładem? |

Pakiet nie opisuje funkcji produktu. Te opisują [`dokumentacja/moduly/`](../moduly/) i
[`README.md`](../../README.md) repozytorium.

---

## 2. Kolejność czytania

```
              ┌───────────────────────┐
              │ ARCHITEKTURA-DOCELOWA │  jak ma być i dlaczego
              │ kryteria odbioru       │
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
| Jak działa kolejka i dlaczego bez brokera? | [Architektura docelowa, sekcja „Decyzje i odrzucone warianty”](ARCHITEKTURA-DOCELOWA.md#16-decyzje-i-odrzucone-warianty) |
| Jak ma wyglądać docelowy podział na warstwy? | [Architektura docelowa, sekcje „Warstwy” i „Obraz docelowy”](ARCHITEKTURA-DOCELOWA.md#2-warstwy) |
| Dlaczego rozmowa musi trafiać do tego samego procesu roboczego? | [Architektura docelowa, sekcja „Warstwa wykonawcza i powinowactwo sesji”](ARCHITEKTURA-DOCELOWA.md#5-warstwa-wykonawcza-i-powinowactwo-sesji) |
| Jak mierzyć, że system działa? | [Architektura docelowa, sekcja „Obserwowalność”](ARCHITEKTURA-DOCELOWA.md#12-obserwowalność) |
| Jak mierzyć, że system działa i kiedy ostrzega? | [Architektura docelowa, sekcja „Obserwowalność”](ARCHITEKTURA-DOCELOWA.md#12-obserwowalność) i [alarmy](../eksploatacja/ALERTS.md) |
| Od czego zacząć? | [Roadmapa, etap „Fundament jakości i migracje”](ROADMAPA.md#3-etap-1--fundament-jakości-i-migracje) |
| Które zadanie wziąć teraz? | [Backlog, grupa „Fundament jakości i migracje”](BACKLOG.md#2-grupa-fundament-jakości-i-migracje) — pozycje o priorytecie krytycznym |

---

## 4. Zależności między dokumentami

| Zmiana | Skutek dla pakietu |
|---|---|
| Zmiana decyzji architektonicznej | wpis w sekcji „Decyzje i odrzucone warianty” [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md) z wariantem odrzuconym |
| Zamknięcie etapu | przegląd priorytetów w [Backlogu](BACKLOG.md) |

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
  (`backend/nexus/worker.py`).
- Strumień zdarzeń ma trwałe źródło prawdy i wznowienie po identyfikatorze, więc
  zerwane połączenie nie gubi treści (`backend/nexus/api/runs.py`).
- Rozszerzanie jest tanie: moduł API, moduł interfejsu, narzędzie agenta i tabela modułu
  są wykrywane automatycznie (`backend/nexus/api/modules/__init__.py`,
  `backend/nexus/tools/__init__.py`, `frontend/src/modules/registry.ts`,
  `backend/nexus/models/__init__.py`).
- Działania nieodwracalne wymagają zatwierdzenia przez człowieka — wysyłka poczty,
  usunięcie wydarzenia, polecenie zmieniające system na komputerze
  (`backend/nexus/tools/poczta.py`, `backend/nexus/oczekujace.py`,
  `backend/nexus/tools/pc.py`).
- Granica narzędzi jest wyraźna: pliki wyłącznie po identyfikatorach, programy bez
  powłoki, limit czasu i anulowanie (`backend/nexus/tools/base.py`,
  `tools/base.py`).

**Co jest najpilniejsze.**

Stan na 11.10.2026 (z kodu; testów nie uruchamiano):

1. **Migracje schematu — w kodzie.** Schemat zakładają i zmieniają rewizje Alembic
   (`backend/nexus/migracje`); procesy sprawdzają rewizję i schematu nie dotykają.
2. **Stan w pamięci procesu API — częściowo usunięty.** Zadania modułów twórczych są w tabeli
   `module_jobs` (`backend/nexus/tworczy/zadania.py`), a nasłuch powiadomień ma osobny proces
   (`backend/nexus/proces_powiadomien.py`). Zostają rejestr gniazd komputerów
   (`backend/nexus/api/modules/pulpit.py`) i licznik prób w formularzu kontaktowym.
3. **Cicha degradacja kontekstu — widoczna.** Gdy proces roboczy nie widzi pliku sesji CLI,
   rozmowa dostaje streszczenie ostatnich wiadomości (`backend/nexus/agent/runner.py`);
   przebieg jest teraz oznaczany (`runs.utrata_sesji`), liczony w metryce i objęty alarmem.
4. **Obserwowalność — w kodzie.** Dzienniki JSON z kontekstem zadania
   (`backend/nexus/logging_setup.py`), metryki (`backend/nexus/metryki.py`), ślady po `run_id`
   (`backend/nexus/slady.py`) i alarmy progowe (`backend/nexus/alerts.py`).
5. **Brak potoku kontroli.** `ruff`, `pytest`, `tsc` i `vitest` istnieją jako polecenia, ale nic ich
   nie uruchamia automatycznie — wyzwalacz wstrzymany decyzją właściciela o zakazie
   automatycznego uruchamiania testów.
6. **Kopii zapasowych plan nie obejmuje** (decyzja właściciela z 11.10.2026).

**Ograniczenie, którego nie da się obejść kodem.** Przepustowość systemu wyznacza limit
subskrypcji konta Claude, nie liczba rdzeni. System już go odczytuje i pokazuje
(`backend/nexus/agent/runner.py`), więc planowanie zdolności musi zaczynać się
od tej wielkości.

---

## 7. Utrzymanie

| Zdarzenie | Działanie |
|---|---|
| Zamknięcie etapu roadmapy | przegląd priorytetów w [Backlogu](BACKLOG.md) |
| Decyzja architektoniczna | wpis w sekcji „Decyzje i odrzucone warianty” [Architektury docelowej](ARCHITEKTURA-DOCELOWA.md) |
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
