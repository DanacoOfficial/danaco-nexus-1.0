# Nexus Mail — Pomiar: skrzynka 10 000 wiadomości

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
| **Tytuł** | Pomiar: skrzynka 10 000 wiadomości |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Zapisuje czas listy, wątków i wyszukiwania w skrzynce 10 000 wiadomości. |
| **Zakres** | warunki, wyniki, wniosek |
| **Poza zakresem** | pomiary innych elementów — [Raport wydajności](README.md); metoda — [Raport wydajności](README.md), rozdział „Metoda” |
| **Dokument nadrzędny** | [Raport wydajności](README.md) |
| **Dokumenty powiązane** | [Raport wydajności](README.md) · [Testy end-to-end](../testy-e2e.md) |
| **Źródła normatywne** | aplikacja/tests/perf/mailbox.perf.ts |
| **Zasada nadrzędna** | Wynik dotyczy stanu stosu z dnia pomiaru, na hoście współdzielonym z usługami produkcyjnymi (dolne oszacowanie). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Data: 2026-09-30. `aplikacja/tests/perf/mailbox.perf.ts` (`pnpm test:perf`), surowe dane:
`logs/perf/mailbox.jsonl`. Stos E2E na danaco-nexus; 10 000 wiadomości dostarczonych przez SMTP (MX),
zapytania JMAP przez BFF webmaila (jak zalogowana przeglądarka), 10 powtórzeń.

| Operacja | Mediana | p95 |
|---|---|---|
| Pierwsza strona listy (Email/query 50 + Email/get) | 13,4 ms | 22,0 ms |
| To samo z wątkami (`collapseThreads`) | 13,8 ms | 17,1 ms |
| Wyszukiwanie pełnotekstowe (`filter.text`) | 16,8 ms | 26,5 ms |

Wniosek: przy 10 000 wiadomości otwarcie folderu i wyszukiwanie mieszczą się w kilkudziesięciu
milisekundach po stronie serwera i BFF; odczuwalny czas zależy od renderu klienta (lista wirtualizowana).

---

*Koniec dokumentu. Pomiar: skrzynka 10 000 wiadomości — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
