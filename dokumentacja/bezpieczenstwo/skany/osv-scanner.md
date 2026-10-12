# Nexus Mail — Skan osv-scanner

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
| **Tytuł** | Skan osv-scanner |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Zapisuje wynik skanu zależności osv-scanner z 2026-09-30 i ocenę znalezisk. |
| **Zakres** | podatności zależności, ocena |
| **Poza zakresem** | aktualny stan po zmianach kodu od 2026-09-30 — wymaga nowego skanu; zestawienie skanów — [Bezpieczeństwo](../README.md) |
| **Dokument nadrzędny** | [Bezpieczeństwo](../README.md) |
| **Dokumenty powiązane** | [Bezpieczeństwo](../README.md) · [STRIDE](../stride.md) · [ASVS](../asvs-5.0-l2.md) |
| **Źródła normatywne** | pliki pnpm-lock.yaml |
| **Zasada nadrzędna** | Wynik dotyczy stanu kodu z dnia skanu (nazwy repozytoriów w tabelach są historyczne, sprzed konsolidacji do jednego repozytorium). |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)

---

## 1. Przeznaczenie

Polecenie: `osv-scanner scan source --lockfile <repo>/pnpm-lock.yaml` dla repozytoriów Node.

| Repozytorium | Podatności | Najwyższa waga |
|---|---|---|
| `nexus-mail-accounts`, `nexus-mail-copilot`, `nexus-mail-admin` | 0 | — |
| `nexus-mail` | `uuid` 7.0.3 — GHSA-w5hq-g745-h8pq (brak sprawdzenia granic bufora w v3/v5/v6 z podanym `buf`) | MODERATE |
| `nexus-mail-server` | `js-yaml` 5.3.0 — GHSA-r3ph-w7gj-g6xm (`maxTotalMergeKeys` nie ogranicza CPU dla pustych źródeł scalania) | MODERATE |

Nota (11.10.2026, ADR-0073): wykaz jest zapisem historycznym z dnia skanu. Repozytorium `nexus-mail-copilot` istniało wtedy; asystent
jest teraz katalogiem `asystent` w repozytorium Nexus Mail, a nazwa „Copilot” nie występuje w Nexus Mail.

Brak High/Critical. Ocena:

- `uuid` 7.0.3 to zależność przechodnia narzędzi Expo (`apps/mobile`, czas budowania); kod Nexus nie woła
  `v3/v5/v6` z buforem. Aktualizacja przez nadpisanie wersji w `pnpm-workspace.yaml` po wydaniu poprawki
  zgodnej z Expo.
- `js-yaml` 5.3.0 pochodzi z `@nestjs/swagger` 11.4.7 w płaszczyźnie sterowania (`pnpm why js-yaml`):
  służy do serializacji dokumentu OpenAPI (zapis YAML), a podatność dotyczy parsowania kluczy scalania
  (`<<`) w danych wejściowych. Płaszczyzna sterowania nie parsuje YAML od klientów, więc ścieżka ataku nie
  istnieje. Aktualizacja wraz z `@nestjs/swagger`, gdy wyda wersję z poprawionym `js-yaml`.

---

*Koniec dokumentu. Skan osv-scanner — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
