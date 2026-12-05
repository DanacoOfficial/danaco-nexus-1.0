# Nexus Mail — Test open relay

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
| **Tytuł** | Test open relay |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik próby przekazania poczty przez Stalwart bez uwierzytelnienia (2026-09-30). |
| **Zakres** | próby przekazania, odpowiedzi serwera |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | plan serwera w katalogu serwer |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Cel: port MX stosu deweloperskiego (127.0.0.1:12525), plan konfiguracji z katalogu `serwer`. Sesje bez
uwierzytelnienia, `EHLO relay-test.example.net`; obsługiwana domena lokalna: `example.edu`.

| Próba | RCPT | Odpowiedź |
|---|---|---|
| obcy nadawca → obcy odbiorca | `victim@example.org` | `550 5.1.2 Relay not allowed.` |
| nadawca udający domenę lokalną → obcy odbiorca | `victim@example.org` | `550 5.1.2 Relay not allowed.` |
| literał adresu IP | `victim@[127.0.0.2]` | `501 5.1.3 Bad destination mailbox address syntax.` |
| „percent hack” | `victim%example.org@example.edu` | `550 5.1.2 Mailbox does not exist.` |
| trasa źródłowa (RFC 5321 §4.1.2) | `@example.edu:victim@example.org` | `550 5.1.2 Relay not allowed.` |

Wynik: brak open relay — kontrola bezpieczeństwa w tym punkcie spełniona. Test do powtórzenia na hoście produkcyjnym
(port 25) po wdrożeniu ([wdrożenie](../../deployment.md)).

---

*Koniec dokumentu. Test open relay — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../../../LICENSE). Kontakt: support@danaco-group.pl*
