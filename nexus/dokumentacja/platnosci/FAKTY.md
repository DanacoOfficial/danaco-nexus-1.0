# Wiążące fakty o planach

Plik generowany: `python -m nexus.platnosci.fakty --zapisz` (katalog `backend/`).
Nie edytuj ręcznie — źródłem są `backend/nexus/platnosci/plany.py`, `kredyty.py`,
`uslugi.py`, `api/auth.py` i konfiguracja serwera. Ceny ustala środowisko
(`NEXUS_PLATNOSCI_KWOTY`) — podaje je `GET /api/platnosci/cennik`. Kontrola tekstów:
`backend/tests/test_spojnosc_oferty.py`; opis: `dokumentacja/platnosci/README.md` rozdz. 14.

## Plany

| Fakt | Osobisty | Pro | Grupa |
|---|---|---|---|
| Kod w katalogu | `osobisty` | `pro` | `zespol` |
| Zadania naraz | 4 | 8 | 8 |
| Przestrzeń konta | 1 GB | 2 GB | 2 GB na osobę |
| Zakres pracy (Osobisty = 1) | 1 × | 5 × | 5 × |
| Okres próbny | 7 dni | — | — |
| Przestrzeń w okresie próbnym | 100 MB | — | — |
| Adresy @nexus.mail.pl (w przygotowaniu) | 1 | 10 | 10 |
| Wersje plików | nie | tak | tak |
| Synchronizacja | nie | tak | tak |
| Opłata za każdego użytkownika | nie | nie | tak, co najmniej 2 |

## Wspólne dla planów

| Fakt | Wartość | Źródło |
|---|---|---|
| Jeden plik | do 2 GB | `NEXUS_UPLOAD_LIMIT_MB` (domyślnie w `config.py`) |
| Konto bez opłaconego planu | 100 MB, 4 zadania naraz | `uprawnienia.limity_planu` |
| Przedłużenie dostępu | 20, 50, 100, 150, 200 zł (wyłącznie te kwoty) | `kredyty.KWOTY_DOLADOWANIA_GR` |
| Konto próbne (`/wyprobuj`) | 2 dni | `api/auth.GOSC_DNI` |
| Czas zwykłego zadania | najwyżej 24 h (domyślnie w kodzie) | `NEXUS_RUN_TIMEOUT_MINUTES`; produkcja: 120 min — decyzja D07 otwarta |
| Czas zadania badawczego | najwyżej 6 h | `NEXUS_RUN_TIMEOUT_RESEARCH_MINUTES` |
| Ceny planów | z konfiguracji instalacji | `NEXUS_PLATNOSCI_KWOTY` → `GET /api/platnosci/cennik` |

## Zdania z liczbami

Wzorzec faktów dla autorów tekstów — liczby i warunki, nie gotowe brzmienie.

- Plany: Osobisty, Pro, Grupa (3).
- Przestrzeń konta: Osobisty 1 GB, Pro 2 GB, Grupa 2 GB na każdą osobę.
- Zadania naraz: Osobisty — cztery zadania naraz, Pro — osiem zadań naraz, Grupa — osiem zadań naraz.
- Zakres pracy: Pro — 5 razy tyle co Osobisty.
- Zakres pracy: Grupa — 5 razy tyle co Osobisty.
- Okres próbny: 7 dni, wyłącznie plan Osobisty; w tym czasie 100 MB przestrzeni zamiast 1 GB.
- Adresy @nexus.mail.pl (w przygotowaniu): Osobisty 1, Pro 10, Grupa 10.
- Grupa: opłata za plan i za każdego użytkownika, co najmniej 2.
- Jeden plik: do 2 GB, jednakowo w każdym planie.
- Konto bez opłaconego planu: 100 MB przestrzeni, cztery zadania naraz.
- Przedłużenie dostępu wyłącznie kwotami: 20, 50, 100, 150 albo 200 zł.
- Konto próbne (/wyprobuj): 2 dni, potem znika razem z rozmowami i plikami.

## Znane rozbieżności (czekają na decyzję)

- `frontend/src/landing/tresc.ts` — limit czasu zadania: D07 — tekst mówi „2 godziny” (produkcja: 120 min), domyślne w kodzie 24 h; rozstrzyga właściciel.
- `frontend/src/portal/tresc-prawna.ts` — kwota przedłużenia do wyboru: regulamin 1.3 (§ 1 „Zakres pracy”) mówi o kwocie wskazanej przez Użytkownika; projekt 1.4 (tresc-prawna-projekt.ts) podaje pięć stałych kwot — czeka na radcę (Z38/S19).
