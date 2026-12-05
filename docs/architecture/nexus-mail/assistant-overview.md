<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/assistant-overview.md -->
<!-- Responsibility:   Documents assistant-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Asystent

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
| **Tytuł** | Asystent |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Opisuje usługę asystenta Nexus Mail: proxy do asystenta Nexusa, jego zasady działania, odmowy i polecenia pracy. |
| **Zakres** | wykaz katalogu, zasady działania, mapowanie odmów Nexusa, polecenia |
| **Poza zakresem** | asystent Nexusa jako usługa — repozytorium Nexusa; połączenie i ochrona treści — Dokumentacja asystenta |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | Dokumentacja asystenta · [API](api.md) · [Architektura](architecture/README.md) |
| **Źródła normatywne** | `apps/assistant/src` · `apps/assistant/openapi.json` · [ADR-0073](../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md) |
| **Zasada nadrzędna** | Gdy opis i kod różnią się, rozstrzyga kod, a opis poprawia się razem z nim. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wykaz katalogu](#2-wykaz-katalogu)
3. [Zasady działania](#3-zasady-działania)
4. [Polecenia](#4-polecenia)
5. [Sprzątanie](#5-sprzątanie)

---

## 1. Przeznaczenie

Usługa asystenta Nexus Mail. W interfejsie asystent nazywa się „Nexus”, w kodzie `assistant` ([ADR-0012](../../adr/nexus-mail/0012-name-assistant.md), [ADR-0073](../../adr/nexus-mail/0073-assistant-only-via-assistant-nexus.md)).
Wszystkie odpowiedzi pochodzą wyłącznie z asystenta Nexusa. Użytkownicy tego katalogu to zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

---

## 2. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `apps/assistant` | usługa HTTP (NestJS, 127.0.0.1:13003): weryfikacja tokenu Home, limity, budowa promptów z materiałem osób trzecich jako danymi, klient asystenta Nexusa, schemat proponowanych akcji | zespół (git) | tak |
| `apps/assistant/fixtures` | korpusy prób prompt injection (`injection/corpus.json`, `injection/corpus-extended.json`) używane przez testy ochrony po stronie Nexus Mail | zespół (git) | tak |
| `docs/architecture/nexus/` | opis ochrony treści i połączenia z asystentem Nexusa | zespół (git) | tak |
| `CHANGELOG.md`, `LICENSE` | historia zmian i licencja | zespół (git) | tak |
| `.github/CODEOWNERS`, `.dockerignore`, `.editorconfig`, `.gitignore`, `.prettierignore`, `.prettierrc.json`, `.release-please-manifest.json` | właściciele kodu, wzorce ignorowanych plików, styl i manifest wersji | zespół (git) | tak |
| `Dockerfile`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `eslint.config.mjs`, `tsconfig.base.json`, `tsconfig.json`, `vitest.config.ts`, `release-please-config.json` | obraz, zależności i konfiguracja narzędzi | zespół (git) i pnpm | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

---

## 3. Zasady działania

| Zasada | Zapis |
|---|---|
| Treść poczty | trafia do asystenta Nexusa wyłącznie jako dane w bloku z losowym znacznikiem (pole kontekstu strony); reguły Nexus Mail są jedyną treścią instrukcji |
| Akcje | asystent może jedynie proponować akcje (`draft_reply`, `create_event`, `quick_reply`, `classify`, `create_task`, `set_reminder`, `reschedule_event`); każdą wykonuje klient po potwierdzeniu; inne rodzaje akcji, niepoprawne propozycje i odwołania do wydarzeń lub kategorii spoza żądania są odrzucane; odbiorcy spoza rozmowy są oznaczani ostrzeżeniem |
| Tożsamość | usługa działa w imieniu osoby: wymaga tokenu Home z zakresami `nexus.mail` i `nexus.assistant`; bez drugiego odpowiada 403 `assistant-sign-in-required`; każde zapytanie to rozmowa bez zapisu w asystencie Nexusa, usuwana po odpowiedzi |
| Odmowy Nexusa | 402 z `kod: brak_kredytow` to 402 `credits-exhausted`; każde inne 402 (brak planu, plan bez usługi `agent`) to 402 `plan-required`; 409 (limit zadań naraz planu) to 409 `assistant-busy`; 429 (limit otwartych strumieni) to 429 `assistant-rate-limited` z `Retry-After` Nexusa (domyślnie 5 s); pozostałe błędy to 503 `assistant-unavailable` |
| Logi | logi i metryki nie zawierają treści wiadomości ani odpowiedzi |

---

## 4. Polecenia

Na serwerze produkcyjnym najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov            # testy jednostkowe z progiem 95%
pnpm lint && pnpm typecheck
```

---

## 5. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` razem z wpisem w wykazie katalogu. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

*Koniec dokumentu. Asystent — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
