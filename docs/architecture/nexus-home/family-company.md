<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/family-company.md -->
<!-- Responsibility:   Documents family-company.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Home — Rodzina, organizacja i dane synchronizacji w panelu konta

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
| **Tytuł** | Rodzina, organizacja i dane synchronizacji w panelu konta |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | programista Nexus Home, administrator Nexus Home |
| **Przeznaczenie** | Opisuje, które usługi wywołuje panel konta w imieniu zalogowanego konta i jak wygląda odpowiedź. |
| **Zakres** | trasy panelu `/api/konto/rodzina`, `/organizacja`, `/sync`; wywołania Nexusa i serwera Sync; kształt odpowiedzi; konfiguracja etapu |
| **Poza zakresem** | logika rodzin i organizacji (leży w Nexusie), schemat danych Sync (umowa `sync`), wygląd komponentów panelu |
| **Dokument nadrzędny** | [Dokumentacja Nexus Home](README.md) |
| **Dokumenty powiązane** | [Konta i sesje](accounts-and-sessions.md) · [Integracja aplikacji](integration-app.md) · [Runbook](runbook.md) |
| **Źródła normatywne** | `backend/nexus_home/family_company.py`, `backend/nexus_home/api/family_company.py`, `strona/components/panel-family`, `strona/components/panel-organization`, `strona/components/panel-data-sync`; umowy `rodzina-firma` i `sync` w repozytorium głównym platformy |
| **Zasada nadrzędna** | Przeglądarka rozmawia wyłącznie z Nexus Home; konto, w którego imieniu Home działa, pochodzi z sesji, nigdy z żądania. |

## Spis treści

1. [Kto z kim rozmawia](#1-kto-z-kim-rozmawia)
2. [Odpowiedzi](#2-odpowiedzi)
3. [Konfiguracja etapu](#3-konfiguracja-etapu)
4. [Usunięcie konta](#4-usunięcie-konta)
5. [Kryteria odbioru](#5-kryteria-odbioru)

---

## 1. Kto z kim rozmawia

Panel działa na sesji konta Home (ciasteczko i nagłówek `X-Nexus-Request`). Przeglądarka woła tylko
Home: `/api/konto/rodzina…`, `/api/konto/organizacja…` i `/api/konto/sync`. Home woła po stronie
serwera, przez pętlę zwrotną, dwie usługi.

```
Przeglądarka          Nexus Home                 Nexus / Sync
     │  sesja konta        │                          │
     ├────────────────────►│  sekret usługi + sub     │
     │                     ├─────────────────────────►│
     │                     │◄─────────────────────────┤
     │◄────────────────────┤  treść bez zmian         │
```

Legenda: `sub` — identyfikator konta z sesji; sekret usługi — nagłówek z tabeli poniżej.

| Dane | Usługa | Trasa | Sekret |
|---|---|---|---|
| rodzina, organizacja, zasady | Nexus | `/api/wewnetrzne/konta/{sub}/…` | `X-Nexus-Home-Sekret` z pliku `DANACO_NEXUS_1_HOME_NEXUS_SECRET_FILE` |
| katalog zasad organizacji | Nexus | `GET /api/nexus-one/katalog-zasad` (publiczna) | brak |
| dane synchronizacji i ich czyszczenie | Sync | `/wewnetrzne/konta/{sub}/sync` | `X-Nexus-One-Sekret` z pliku `DANACO_NEXUS_1_HOME_SYNC_SECRET_FILE` |

Publiczny serwer Caddy odpowiada 404 na ścieżki `/api/wewnetrzne` i `/wewnetrzne`, więc przeglądarka nie
dotrze do tras wewnętrznych.

### 1.1 Trasy panelu

| Metoda i trasa | Działanie |
|---|---|
| `GET /api/konto/rodzina`, `POST /api/konto/rodzina` | odczyt i założenie rodziny |
| `POST /api/konto/rodzina/zaproszenia`, `DELETE /api/konto/rodzina/zaproszenia` | zaproszenie do rodziny i jego cofnięcie |
| `POST /api/konto/rodzina/dolacz` | dołączenie do rodziny po zaproszeniu |
| `PUT /api/konto/rodzina/dzieci/{dziecko}/zasady` | zasady dziecka; opcjonalne `godziny_dostepu` = `[{"days": [1..7], "from": "GG:MM", "to": "GG:MM"}]` (najwyżej 28 okien; pusta lista zdejmuje limit; brak klucza nie zmienia godzin; godziny obowiązują w czasie lokalnym przeglądarki dziecka) |
| `DELETE /api/konto/rodzina/czlonkowie/{czlonek}` | usunięcie członka rodziny |
| `GET /api/konto/organizacja`, `POST`, `PATCH`, `DELETE` | odczyt, założenie, zmiana i usunięcie organizacji |
| `GET /api/konto/organizacja/katalog-zasad` | katalog zasad organizacji |
| `POST /api/konto/organizacja/zaproszenia`, `DELETE …/zaproszenia`, `POST …/dolacz` | zaproszenia do organizacji |
| `PUT /api/konto/organizacja/zasady` | zasady organizacji |
| `PATCH` i `DELETE /api/konto/organizacja/czlonkowie/{czlonek}` | zmiana i usunięcie członka organizacji |
| `GET /api/konto/sync`, `DELETE /api/konto/sync` | dane synchronizacji Nexus One i ich czyszczenie |

---

## 2. Odpowiedzi

| Sytuacja | Odpowiedź |
|---|---|
| sukces | treść usługi bez zmian (`Cache-Control: no-store`) albo 204 |
| odmowa użytkownika (4xx z Nexusa) | ten sam status i `{"detail": komunikat, "kod": kod, "pola": {…}}`; `detail` jest po polsku |
| awaria, niezgodny sekret (401 i 403 od usługi), brak połączenia | 503 `{"detail": …, "kod": "usluga_niedostepna"}` |
| brak adresu usługi albo pusty plik sekretu | 200 `{"wylaczone": true, "komunikat": …}`; panel pokazuje „Ta część konta będzie dostępna wkrótce.” — to stan etapu, nie błąd |

`DELETE /api/konto/sync` wymaga hasła (`{"password": …}`) i ma licznik błędnych haseł jak zmiana
hasła.

---

## 3. Konfiguracja etapu

| Zmienna | Znaczenie |
|---|---|
| `DANACO_NEXUS_1_HOME_NEXUS_URL`, `DANACO_NEXUS_1_HOME_NEXUS_SECRET_FILE` | adres Nexusa w pętli zwrotnej i plik sekretu; zapisuje je `deploy/install-stage.sh --nexus URL`; sekret ma te same bajty co `home-sekret-wewnetrzny` Nexusa |
| `DANACO_NEXUS_1_HOME_SYNC_URL`, `DANACO_NEXUS_1_HOME_SYNC_SECRET_FILE` | adres serwera Sync i plik sekretu; wspólne z usuwaniem danych Sync |

---

## 4. Usunięcie konta

Usunięcie konta w Home jest natychmiastowe. W tej samej transakcji Home zapisuje
zdarzenie `konto_usuniete` dla Nexusa i Nexus Mail oraz wpis kolejki Sync, więc członkostwa w
rodzinach i organizacjach znikają razem z danymi konta w Nexusie. Szczegóły:
[Integracja aplikacji](integration-app.md), rozdz. „Zdarzenia konta: usunięcie i dane ponad plan”.

---

## 5. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Przeglądarka nie zna `sub` ani sekretów usług | test `backend/tests/test_family_company.py` |
| Brak adresu lub sekretu daje 200 z `wylaczone` | test `backend/tests/test_family_company.py` |
| Awaria usługi daje 503 z kodem `usluga_niedostepna` | test `backend/tests/test_family_company.py` |
| Czyszczenie danych Sync wymaga hasła | test `backend/tests/test_family_company.py` |

---

*Koniec dokumentu. Rodzina, organizacja i dane synchronizacji w panelu konta — Stan wdrożenia, wersja 1.0.0, 2026-10-12.*

---
*Danaco Nexus Home — konta, logowanie, plany i płatności · v1.0.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../apps/nexus-one-browser/LICENSE). Kontakt: support@danaco-nexus.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
