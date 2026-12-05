# Nexus Mail — Pomiar: przyjmowanie poczty SMTP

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
| **Tytuł** | Pomiar: przyjmowanie poczty SMTP |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | Operator · deweloper |
| **Przeznaczenie** | Zapisuje przepustowość i opóźnienie przyjęcia poczty SMTP na hoście. |
| **Zakres** | warunki, wyniki z 10 przebiegów, wnioski |
| **Poza zakresem** | pomiary innych elementów — [Raport wydajności](README.md); metoda — [Raport wydajności](README.md), rozdział „Metoda” |
| **Dokument nadrzędny** | [Raport wydajności](README.md) |
| **Dokumenty powiązane** | [Raport wydajności](README.md) · [Testy end-to-end](../testy-e2e.md) |
| **Źródła normatywne** | infrastruktura/perf/smtp-load.mjs |
| **Zasada nadrzędna** | Wynik dotyczy stanu stosu z dnia pomiaru, na hoście współdzielonym z usługami produkcyjnymi (dolne oszacowanie). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Warunki](#2-warunki)
3. [Wyniki (10 przebiegów)](#3-wyniki-10-przebiegów)
4. [Wnioski](#4-wnioski)

---

## 1. Przeznaczenie

Data: 2026-09-30. Narzędzie: `infrastruktura/perf/smtp-load.mjs`. Surowe wyniki:
`logs/perf/smtp-10x200.jsonl`.

---

## 2. Warunki

- Stos deweloperski na danaco-nexus (host współdzielony z usługami produkcyjnymi — wyniki są dolnym
  oszacowaniem): Stalwart 0.16.24 z binarki, listener MX `127.0.0.1:12525`, pełny łańcuch przyjęcia:
  SPF/DKIM/DMARC, filtr antyspamowy z regułami, clamd przez milter, zapis do skrzynki (RocksDB).
- Obciążenie: 200 wiadomości po ~4 KB na przebieg, 10 równoległych sesji, 10 wiadomości na sesję
  (limit Stalwarta), jeden odbiorca lokalny. 10 przebiegów.
- Opóźnienie pojedynczej wiadomości: od `MAIL FROM` do odpowiedzi `250` po `DATA` (wiadomość przyjęta
  i zapisana).

---

## 3. Wyniki (10 przebiegów)

| Miara | Mediana | p95 z przebiegów | Min–maks |
|---|---|---|---|
| Przepustowość [wiad./s] | **39,9** | — | 13,7–47,4 |
| Opóźnienie — mediana w przebiegu [ms] | **210,3** | — | 204,2–223,6 |
| Opóźnienie — p95 w przebiegu [ms] | **523,4** | — | 229,2–1030,3 |

Przebieg 2 (13,7 wiad./s) zbiegł się z pracą innych procesów hosta; bez niego mediana przepustowości
wynosi 40,4 wiad./s.

---

## 4. Wnioski

- Stały koszt ~200 ms na wiadomość to łańcuch filtrów (milter ClamAV i reguły antyspamowe), nie zapis:
  przy 10 sesjach daje ~40–47 wiad./s, czyli ~150 tys. wiadomości na godzinę na jednym hoście.
- p95 rośnie do 0,8–1 s przy chwilowym obciążeniu hosta; mieści się w limitach czasu SMTP (RFC 5321:
  10 min na zakończenie DATA).
- Skalowanie: więcej równoległych sesji (nadawcy zewnętrzni otwierają je sami) i osobna instancja clamd.

---

*Koniec dokumentu. Pomiar: przyjmowanie poczty SMTP — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*
