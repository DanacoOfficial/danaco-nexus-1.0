# Nexus Mail — Instalacja od zera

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
| **Tytuł** | Instalacja od zera |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Podaje kroki przygotowania czystej maszyny deweloperskiej do budowy i uruchomienia części Nexus Mail. |
| **Zakres** | wymagane narzędzia, kolejność budowy i uruchomienia części, odesłania do bramki wydań |
| **Poza zakresem** | wdrożenie produkcyjne — [Wdrożenie](deployment.md); testy end-to-end — [Testy end-to-end](testy-e2e.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Wdrożenie](deployment.md) · [Testy end-to-end](testy-e2e.md) · [Runbook operacyjny](operations.md) |
| **Źródła normatywne** | pliki `package.json` części · `infrastruktura/Makefile` · `infrastruktura/deploy/wydania/aplikacja.sh` |
| **Zasada nadrzędna** | Gdy wymagania opisu i plików konfiguracji różnią się, rozstrzygają pliki konfiguracji. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wymagania](#2-wymagania)
3. [Kolejność](#3-kolejność)

---

## 1. Przeznaczenie

Kroki dla czystej maszyny deweloperskiej (Linux x86_64). Repozytorium `nexus-mail` ma katalogi `aplikacja/`, `serwer/`, `administracja/`, `asystent/`
i `infrastruktura/`; polecenia wydaje się w katalogu danej części.

---

## 2. Wymagania

| Narzędzie | Wersja | Do czego |
|---|---|---|
| Node.js | co najmniej 24 | wszystkie części TypeScript |
| pnpm | 12.4.2 (`corepack enable`) | instalacja i skrypty |
| Docker Engine i Compose v2 | aktualne | stos deweloperski, Testcontainers, wdrożenie Compose |
| GNU make, shellcheck | aktualne | `infrastruktura` (`make check`) |
| Python 3 | aktualne | skrypt scenariusza poczty (`scenariusz_poczty.py`) |
| Nexus Home z `.venv` zaplecza | wydanie z repozytorium Nexus Home | stos end-to-end i logowanie (`NEXUS_HOME_KOD`) |
| Rust (stable) i zależności Tauri 2 | tylko desktop | `aplikacja/apps/desktop` |
| JDK 21, Android SDK | tylko mobile | `aplikacja/apps/mobile` |

---

## 3. Kolejność

| Krok | Katalog | Polecenia |
|---|---|---|
| 1. Serwer | `serwer` | `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test:cov` |
| 2. Stos deweloperski | `serwer` | `scripts/dev-stack.sh up` (Stalwart, DNS i odbiornik poczty na 127.0.0.1), `pnpm test:integration` |
| 3. Pozostałe części | `asystent`, `administracja`, `aplikacja` | `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test:cov` |
| 4. Infrastruktura | `infrastruktura` | `make check` (walidacja Compose, skrypty, reguły alertów), `make images`, `make secrets` |
| 5. Konfiguracja stosu | `infrastruktura` | `cp compose/.env.example compose/.env` (domena i adresy), `docker compose -f compose/compose.yaml up -d --wait` |

Konta użytkowników istnieją wyłącznie w Nexus Home; żadna część nie ma własnego rejestru kont.

Pełna bramka lokalna wydania (testy z progiem pokrycia, `make check`, testy integracyjne, dym Compose): `infrastruktura/deploy/wydania/aplikacja.sh`
wywoływany przez `zbuduj.sh nexus-mail`. Testy end-to-end klientów: [testy end-to-end](testy-e2e.md). Wdrożenie produkcyjne i DNS: [wdrożenie](deployment.md).

---

*Koniec dokumentu. Instalacja od zera — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
