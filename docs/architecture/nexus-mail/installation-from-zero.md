<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/installation-from-zero.md -->
<!-- Responsibility:   Documents installation-from-zero.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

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
| **Zakres** | wymagane narzędzia, kolejność budowy i uruchomienia części, środowisko testów na serwerze produkcyjnym, odesłania do kontroli wydań |
| **Poza zakresem** | wdrożenie produkcyjne — [Wdrożenie](deployment.md); testy end-to-end — [Testy end-to-end](tests-e2e.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | [Wdrożenie](deployment.md) · [Testy end-to-end](tests-e2e.md) · [Runbook operacyjny](operations.md) |
| **Źródła normatywne** | pliki `package.json` części · `tools/nexus-mail-stack/Makefile` · `infrastruktura/tools/nexus/release-checks/aplikacja.sh` |
| **Zasada nadrzędna** | Gdy wymagania opisu i plików konfiguracji różnią się, rozstrzygają pliki konfiguracji. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wymagania](#2-wymagania)
3. [Kolejność](#3-kolejność)
4. [Testy serwera, asystenta i administracji na serwerze produkcyjnym](#4-testy-serwera-asystenta-i-administracji-na-serwerze-produkcyjnym)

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
| Python 3 | aktualne | skrypt scenariusza poczty (`mail-scenario.py`) |
| Nexus Home z `.venv` zaplecza | wydanie z repozytorium Nexus Home | stos end-to-end i logowanie (`DANACO_NEXUS_1_HOME_CODE`) |
| Rust (stable) i zależności Tauri 2 | tylko desktop | `apps/nexus-mail-desktop` |
| JDK 21, Android SDK | tylko mobile | `apps/nexus-mail-mobile` |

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

Pełna kontrola lokalna wydania (testy z progiem pokrycia, `make check`, testy integracyjne, dym Compose): `infrastruktura/tools/nexus/release-checks/aplikacja.sh`
wywoływany przez `build.sh nexus-mail`. Testy end-to-end klientów: [testy end-to-end](tests-e2e.md). Wdrożenie produkcyjne i DNS: [wdrożenie](deployment.md).


---

## 4. Testy serwera, asystenta i administracji na serwerze produkcyjnym

Testy jednostkowe tych trzech części uruchamia Vitest z wtyczką `unplugin-swc`: Nest potrzebuje metadanych dekoratorów (`emitDecoratorMetadata`), a konfiguracja testów powierza ich
wytworzenie kompilatorowi SWC. Wtyczka ładuje jego natywny dodatek `@swc/core`.

| Sprawa | Ustalenie |
|---|---|
| Przyczyna dawnej porażki | dodatek `@swc/core` 1.16.12 rozpakowuje się do katalogu pamięci i odrzuca każdy korzeń, w którego ścieżce jest dowiązanie albo katalog nadrzędny innego właściciela; `$DANACO_NEXUS_1_HOST_CACHE_DIR/konta` jest dowiązaniem do `accounts`, a w piaskownicy sesji właściciel katalogów administratora jest odwzorowany na `nobody`, więc odrzucony był też `/run/user/<uid>/swc-native`; tryb `SWC_NATIVE_BINDING_CACHE=0` używa tego samego sprawdzenia |
| Naprawa | `@swc/core` 1.16.18 w `serwer`, `asystent` i `administracja`; wersja ma `SWC_NATIVE_BINDING_CACHE_SKIP_SECURITY_CHECK=1`, który `env.sh` ustawia dla konta jednoosobowego; korzeń pamięci zostaje prywatny (0700) |
| Sprawdzone | załadowanie dodatku i przekształcenie TypeScript z dekoratorami w trzech częściach, z korzeniem `/run/user/<uid>/swc-native`, z korzeniem nieistniejącym i z domyślnym; same testy nie były uruchamiane |
| Testy jednostkowe | bez Dockera i bez PostgreSQL: baza to `pg-mem`, serwer poczty to atrapa (`test-support`) |

Kolejność jednego przebiegu (w sesji z prawami roota albo z kontem `danaco-official`):

```bash
cd <drzewo nexus-mail> && . ./env.sh
for część in serwer asystent administracja; do (cd "$część" && pnpm install --frozen-lockfile); done
(cd serwer && pnpm test:cov)
(cd asystent && pnpm test:cov)
(cd administracja && pnpm test:cov)
```

Próg 95% linii i gałęzi dla każdej części jest w jej `vitest.config.ts`; przebieg kończy się błędem, gdy pokrycie jest niższe. Testy integracyjne serwera wymagają Dockera:
`tools/nexus-mail-server/dev-stack.sh up`, `pnpm test:integration`, `tools/nexus-mail-server/dev-stack.sh down`; z Home tylko przy testach end-to-end klientów ([Testy end-to-end](tests-e2e.md)).
Kod `aplikacja/` ma osobne środowisko (`pnpm install` w `aplikacja/`) i własny przebieg `pnpm test:cov`.
Hak jednokrotnych testów sesji koordynatora blokuje powtórzenie przebiegu; zgoda na jego ominięcie należy do koordynatora.

---

*Koniec dokumentu. Instalacja od zera — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
