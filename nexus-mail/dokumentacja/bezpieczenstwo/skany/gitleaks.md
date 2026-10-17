# Nexus Mail — Skan gitleaks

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
| **Tytuł** | Skan gitleaks |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu gitleaks historii repozytoriów z 2026-09-30 i jego ocenę. |
| **Zakres** | znaleziska, ocena, działania |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | raporty JSON poza repozytorium |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Ocena i działania](#2-ocena-i-działania)

---

## 1. Przeznaczenie

Polecenie: `gitleaks git --redact` w każdym repozytorium (pełna historia). Raporty JSON: `logs/security/`
(poza repozytorium, wartości zredagowane).

| Repozytorium | Znaleziska | Ocena |
|---|---|---|
| koordynacja, `nexus-mail-copilot`, `nexus-mail-admin`, `nexus-mail-infra` | 0 | — |
| `nexus-mail` | 15 × `generic-api-key` | klucze z lokalnych buildów Next.js (`.next/`: `previewModeEncryptionKey`, klucze akcji serwera) |
| `nexus-mail-server` | 1 × `generic-api-key` | wartość w teście `packages/dns-zone/src/dns-zone.test.ts` (przykładowy klucz DKIM w teście) |
| `nexus-mail-accounts` | 8 × `generic-api-key` | hasła i sekrety kont testowych w `test/` (dane testów integracyjnych) |

Nota (11.10.2026, ADR-0073): wykaz jest zapisem historycznym z dnia skanu. Repozytorium `nexus-mail-copilot` istniało wtedy; asystent
jest teraz katalogiem `asystent` w repozytorium Nexus Mail, a nazwa „Copilot” nie występuje w Nexus Mail.

---

## 2. Ocena i działania

- **Buildy `.next` w historii `nexus-mail`** — katalog trafił do repozytorium przez brak wpisu w `.gitignore`;
  usunięty ze śledzenia 2026-09-30 (`chore: stop tracking the Next.js build output`). Klucze są losowane przy
  każdym `next build` i należą do lokalnych buildów deweloperskich, które nigdy nie obsługiwały ruchu
  produkcyjnego. Wdrożenia produkcyjne budują od zera, a klucz akcji serwera przekazują zmienną
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` z magazynu sekretów. Historia nie jest przepisywana:
  repozytoria nie są jeszcze publikowane, a przed pierwszą publikacją ścieżka `.next/` zostanie usunięta
  z historii (`git filter-repo --path-glob '*/.next/*' --invert-paths`) — krok przed pierwszą publikacją repozytorium.
- **Testy** — wartości są stałymi testów (nie działają nigdzie poza testem); odciski wpisane do
  `.gitleaksignore` w każdym repozytorium, żeby kolejne skany kontroli lokalnej zgłaszały tylko nowe znaleziska.

Wynik: brak prawdziwych sekretów w historii; brak znalezisk High/Critical do poprawy w kodzie.

---

*Koniec dokumentu. Skan gitleaks — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
