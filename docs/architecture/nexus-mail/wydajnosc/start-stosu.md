# Nexus Mail — Pomiar: start stosu Compose do zdrowia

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
| **Tytuł** | Pomiar: start stosu Compose do zdrowia |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Zapisuje czas startu stosu Compose do zdrowia usług i ograniczenia testu. |
| **Zakres** | etapy testu i czas |
| **Poza zakresem** | pomiary innych elementów — [Raport wydajności](README.md); metoda — [Raport wydajności](README.md), rozdział „Metoda” |
| **Dokument nadrzędny** | [Raport wydajności](README.md) |
| **Dokumenty powiązane** | [Raport wydajności](README.md) · [Testy end-to-end](../testy-e2e.md) |
| **Źródła normatywne** | infrastruktura/scripts/smoke.sh |
| **Zasada nadrzędna** | Wynik dotyczy stanu stosu z dnia pomiaru, na hoście współdzielonym z usługami produkcyjnymi (dolne oszacowanie). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Stan pomiaru z 2026-09-30, host danaco-nexus (współdzielony), projekt izolowany `nexus-mail-smoke` bez publikowanych portów
(`compose.test.yaml`). Skrypt: `infrastruktura/scripts/smoke.sh`. Pomiar wykonano na stosie sprzed ADR-0031 (z usługą kont, którą usunięto); od 11.10.2026
production nie ma kopii zapasowych (decyzja właściciela, ADR-0034), więc skrypt nie robi już zrzutu ani odtworzenia, a wiersze o odtworzeniu usunięto.
Nowego pomiaru nie wykonano (testy nie są uruchamiane poza jednym przebiegiem końcowym).

| Etap | Wynik | Czas |
|---|---|---|
| Czysty stan, sekrety (`make secrets`), klucze deweloperskie | OK | 11 s |
| `up --wait` (stos z usługą kont: PostgreSQL, Valkey, clamd, `stalwart-init`, Stalwart, control-plane, admin-api, webmail, Account Center, portal) | 10 z 10 zdrowych | 40 s |

Obecny stos nie ma usługi kont (konta są w Nexus Home) i ma usługę `assistant`; czas startu do zdrowia trzeba zmierzyć ponownie w przebiegu końcowym.

Ograniczenie testu: bez brzegu (Caddy) nie ma publicznego wystawcy OIDC, więc plan nakładany jest bez katalogu OIDC; ścieżkę OIDC (logowanie, JMAP
z tokenem) pokrywa stos E2E ([testy end-to-end](../testy-e2e.md)).

---

*Koniec dokumentu. Pomiar: start stosu Compose do zdrowia — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
