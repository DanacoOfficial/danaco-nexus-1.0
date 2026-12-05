# Nexus Mail — Raport wydajności

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta e-mail platformy Nexus 1.0 |
| **Opis** | Nexus Mail jest pocztą e-mail platformy Nexus 1.0 z kalendarzem, kontaktami, zadaniami i notatkami: serwerem poczty, aplikacjami web, desktop i mobile oraz asystentem Nexusa. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | Nexus 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Raport wydajności |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Zbiera wyniki pomiarów wydajności Nexus Mail, metodę i procedurę pomiaru. |
| **Zakres** | wyniki pomiarów SMTP, stron web, skrzynki i startu stosu, metoda, procedura |
| **Poza zakresem** | pomiary na urządzeniach docelowych (RAM desktopu, zimny start telefonu) — wymagają urządzeń; szczegóły pomiarów — dokumenty w tym katalogu |
| **Dokument nadrzędny** | [Spis dokumentacji](../README.md) |
| **Dokumenty powiązane** | [SMTP](smtp.md) · [Strony web](web.md) · [Skrzynka](skrzynka.md) · [Start stosu](start-stosu.md) · [Wymagania produktowe](../prd.md) |
| **Źródła normatywne** | `infrastruktura/perf` · `aplikacja/tests/perf` · surowe dane poza repozytorium |
| **Zasada nadrzędna** | Wynik z mniejszą liczbą powtórzeń niż 10 nie trafia do tabeli. |

---

## Spis treści

1. [Wyniki](#1-wyniki)
2. [Metoda](#2-metoda)
3. [Procedura pomiaru](#3-procedura-pomiaru)
4. [Poza zakresem pomiaru na tym hoście](#4-poza-zakresem-pomiaru-na-tym-hoście)

---

## 1. Wyniki

Wszystkie pomiary pochodzą z 30.09.2026 i z etapu przed [ADR-0031](../../../adr/nexus-mail/0031-konta-nexus-home.md) (usługa kont była częścią stosu). Nowych pomiarów nie wykonuje się poza jednym
przebiegiem końcowym. Host danaco-nexus jest współdzielony z usługami produkcyjnymi, więc wyniki są dolnym oszacowaniem. Każdy pomiar ma co najmniej 10 powtórzeń; podano medianę i 95. percentyl.
Szczegóły i surowe dane są w dokumentach poszczególnych pomiarów.

| Obszar | Wynik (mediana) | 95. percentyl | Dokument |
|---|---|---|---|
| Przyjęcie poczty SMTP (MX, pełne filtry, 10 sesji) | 39,9 wiadomości na sekundę; 210 ms na wiadomość | 523 ms | [SMTP](smtp.md) |
| Doręczenie do otwartej skrzynki przez push JMAP | 0,3 do 0,45 s (próg testu 2 s) | — | `aplikacja/tests/e2e/latency.spec.ts` |
| Strony logowania webmaila, Account Center i portalu (20 użytkowników wirtualnych) | 18,0 ms; 3622 żądań na sekundę, 0 błędów | 34,9 ms | [strony web](web.md) |
| Dokument wykrywania i klucze JWKS OIDC | 0,29 ms | 0,95 ms | [strony web](web.md) |
| Start stosu Compose do zdrowia (10 usług, stan z 30.09 sprzed ADR-0031) | 40 s | — | [start stosu](start-stosu.md) |
| Skrzynka 10 000 wiadomości: lista, wątki, wyszukiwanie | 13,4 ms, 13,8 ms, 16,8 ms | 22,0 ms, 17,1 ms, 26,5 ms | [skrzynka](skrzynka.md) |

---

## 2. Metoda

| Pomiar | Narzędzie |
|---|---|
| SMTP | `infrastruktura/perf/smtp-load.mjs`: sesje jak serwer nadawcy, opóźnienie od `MAIL FROM` do `250` po `DATA` |
| HTTP | k6 (`infrastruktura/perf/web.k6.js`, `run-web.sh`), progi w scenariuszu |
| Skrzynka | Playwright (`aplikacja/tests/perf/mailbox.perf.ts`): zapytania JMAP przez BFF webmaila, tak jak wykonuje je zalogowana przeglądarka |

---

## 3. Procedura pomiaru

Każdy pomiar: stos w stanie opisanym w dokumencie pomiaru (liczba skrzynek, wiadomości, obciążenie hosta zapisane przed startem), co najmniej 10 powtórzeń, raport mediany
i 95. percentyla oraz liczby błędów; wynik z mniejszą liczbą powtórzeń nie trafia do tabeli. Procedura i polecenia: [pomiary w infrastrukturze](../../../../deploy/nexus-mail/perf/README.md).
Nie wykonano jeszcze pomiarów nowych elementów serwera: zbierania raportów DMARC i TLS-RPT, kolejki, eksportu skrzynki ani dokumentów domen klientów; pierwszy pomiar każdego z nich
wymaga stosu z wypełnionymi danymi.

---

## 4. Poza zakresem pomiaru na tym hoście

RAM aplikacji desktop i zimny start aplikacji mobilnej wymagają urządzeń docelowych (Windows, macOS i fizyczny telefon); emulator Androida na współdzielonym serwerze nie daje
miarodajnego czasu startu.

---

*Koniec dokumentu. Raport wydajności — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
