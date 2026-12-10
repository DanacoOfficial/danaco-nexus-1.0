<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-mail/admin-overview.md -->
<!-- Responsibility:   Documents admin-overview.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Panel administratora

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
| **Tytuł** | Panel administratora |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · Operator |
| **Przeznaczenie** | Opisuje API panelu administratora Nexus Mail, macierz ról portalu, konfigurację i polecenia pracy. |
| **Zakres** | wykaz katalogu, operacje i trasy portalu, zasady, konfiguracja admin-api, polecenia |
| **Poza zakresem** | interfejs portalu — `apps/nexus-mail-admin`; model uprawnień — Dokumentacja administracji; decyzja o rolach — [ADR-0025](../../adr/nexus-mail/0025-panel-admin-rbac.md) |
| **Dokument nadrzędny** | [Spis dokumentacji](README.md) |
| **Dokumenty powiązane** | Dokumentacja administracji · [API](api.md) · [Architektura](architecture/README.md) |
| **Źródła normatywne** | `packages/rbac/src/rbac.ts` · `apps/admin-api/openapi.json` · `apps/admin-api/src` |
| **Zasada nadrzędna** | Gdy opis i kod różnią się, rozstrzyga kod, a opis poprawia się razem z nim. |

---

## Spis treści

1. [Przeznaczenie](#1-przeznaczenie)
2. [Wykaz katalogu](#2-wykaz-katalogu)
3. [Operacje i trasy](#3-operacje-i-trasy)
4. [Zasady](#4-zasady)
5. [Konfiguracja admin-api](#5-konfiguracja-admin-api)
6. [Polecenia](#6-polecenia)
7. [Sprzątanie](#7-sprzątanie)

---

## 1. Przeznaczenie

API panelu administratora Nexus Mail i macierz ról portalu. Decyzje: [ADR-0025](../../adr/nexus-mail/0025-panel-admin-rbac.md) (role portalu, sprawdzenie roli przed wykonaniem, klient usługowy, audyt).
Użytkownicy tego katalogu to zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

---

## 2. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `packages/rbac` | macierz ról (`owner`, `admin`, `helpdesk`, `auditor`) i operacji portalu, granica organizacji, nadawanie ról bez eskalacji | zespół (git) | tak |
| `apps/admin-api` | API portalu (NestJS, 127.0.0.1:13004): tokeny Nexus Home klienta `nexus-mail-admin` (odbiorca `nexus-mail`, zakres `nexus.mail`), role i audyt w PostgreSQL, operacje w płaszczyźnie sterowania tokenem usługi, profile kont z Nexus Home kluczem aplikacji | zespół (git) | tak |
| `docs/architecture/nexus/` | model uprawnień i odesłania | zespół (git) | tak |
| `CHANGELOG.md`, `LICENSE` | historia zmian i licencja | zespół (git) | tak |
| `.github/CODEOWNERS`, `.dockerignore`, `.editorconfig`, `.gitignore`, `.prettierignore`, `.prettierrc.json`, `.release-please-manifest.json` | właściciele kodu, wzorce ignorowanych plików, styl i manifest wersji | zespół (git) | tak |
| `Dockerfile`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `eslint.config.mjs`, `tsconfig.base.json`, `tsconfig.json`, `vitest.config.ts`, `release-please-config.json` | obraz, zależności i konfiguracja narzędzi | zespół (git) i pnpm | tak |
| `node_modules/`, `dist/` | zawartość zarządzana przez pnpm i kompilator | narzędzia | nie |

---

## 3. Operacje i trasy

Macierz ma 22 operacje: `users.read`, `users.lock`, `domains.read`, `domains.write`, `mailboxes.read`, `mailboxes.write`, `aliases.write`, `groups.write`, `shared.write`, `quarantine.read`,
`quarantine.release`, `quarantine.write`, `policies.read`, `policies.write`, `legal-hold.write`, `trace.read`, `audit.read`, `monitoring.read`, `admins.manage`, `queue.read`, `queue.write`,
`reports.read` (dokładna lista i role: `packages/rbac/src/rbac.ts`). Operacji `users.write` i `users.reset-mfa` nie ma: konta i drugi składnik logowania należą do Nexus Home. Operacji
`quotas.write` nie ma: poczta jest bez przydziałów i limitów zależnych od planu ([ADR-0101](../../adr/nexus-mail/0101-mail-without-limits-plan.md)).

| Obszar | Trasy |
|---|---|
| Domeny | `dns`, `verify`, rotacja DKIM, usunięcie |
| Raporty | raporty DMARC i TLS-RPT domeny |
| Skrzynki | tworzenie skrzynek w domenach organizacji (`POST /v1/organizations/{org}/users/{id}/mailboxes`) i skrzynek współdzielonych, usuwanie skrzynek; konta osobiste na `@nexus.mail.pl` powstają w Nexus Home i są tylko wyszukiwane i zarządzane ([ADR-0106](../../adr/nexus-mail/0106-panel-admin-accounts-personal-only-management.md)) |
| Platforma | `GET /v1/platform/monitoring`, `/platform/audit`, `/platform/queue` (z `DELETE /platform/queue/{id}`), `/platform/admins` (role platformy) |

Kontrakt: `apps/admin-api/openapi.json`.

---

## 4. Zasady

| Zasada | Zapis |
|---|---|
| Operacja z macierzy | każda trasa ma przypisaną operację z macierzy; organizacja celu pochodzi z danych celu (na przykład organizacja domeny skrzynki), nie ze ścieżki żądania |
| Audyt | odmowa zapada przed wywołaniem płaszczyzny sterowania i trafia do audytu razem z powodem |
| Konta | to konta Nexus Home: zasady logowania i blokada należą do Home, portal pokazuje ich stan (`active`, `disabled`, `deleted`) i wstrzymuje wysyłkę ze skrzynek; użytkownicy organizacji to właściciele skrzynek w jej domenach ([ADR-0031](../../adr/nexus-mail/0031-accounts-nexus-home.md)) |
| Organizacje | prowadzi je płaszczyzna sterowania; zakłada je właściciel platformy (`POST /v1/organizations`) |
| Role | rolę nadaje tylko `owner` (`admins.manage`), nigdy powyżej własnej i nigdy sobie; odebranie roli podlega tym samym zasadom |

---

## 5. Konfiguracja admin-api

| Zmienna | Znaczenie |
|---|---|
| `DATABASE_URL` | PostgreSQL (role portalu, audyt) |
| `HOME_ISSUER` | wystawca Nexus Home (JWKS tokenów portalu) |
| `HOME_AUDIENCE`, `HOME_CLIENTS` | `nexus-mail` i klienci portalu (`nexus-mail-admin`) |
| `HOME_APP_KEY` | klucz aplikacji Nexus Mail w Home (`nxa_…`) |
| `PLATFORM_OWNERS` | `sub` kont Home, które przy logowaniu dostają rolę właściciela platformy |
| `CONTROL_PLANE_URL`, `CONTROL_PLANE_TOKEN` | płaszczyzna sterowania i jeden z jej `SERVICE_TOKENS` |

---

## 6. Polecenia

Na serwerze produkcyjnym najpierw `. env.sh` z katalogu obszaru roboczego.

```bash
pnpm install
pnpm test:cov              # testy jednostkowe z progiem 95% (RBAC: każda para rola i operacja)
pnpm lint && pnpm typecheck
pnpm build
```

---

## 7. Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` razem z wpisem w wykazie katalogu. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

---

*Koniec dokumentu. Panel administratora — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
