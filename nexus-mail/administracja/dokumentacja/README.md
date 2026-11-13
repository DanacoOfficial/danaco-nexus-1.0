# Nexus Mail — Dokumentacja administracji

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
| **Tytuł** | Dokumentacja administracji |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Wskazuje decyzję, API i interfejs panelu administratora oraz opisuje model uprawnień portalu. |
| **Zakres** | decyzje i API, model uprawnień, wykaz katalogu |
| **Poza zakresem** | trasy, konfiguracja i polecenia — [Panel administratora](../README.md) |
| **Dokument nadrzędny** | [Panel administratora](../README.md) |
| **Dokumenty powiązane** | [Panel administratora](../README.md) · [Architektura](../../dokumentacja/architektura/README.md) · [API](../../dokumentacja/api.md) |
| **Źródła normatywne** | `packages/rbac/src/rbac.ts` · `apps/admin-api/openapi.json` |
| **Zasada nadrzędna** | Rola jest sprawdzana wobec organizacji celu wziętej z danych celu. |

---

## Spis treści

1. [Decyzje, API i interfejs](#1-decyzje-api-i-interfejs)
2. [Model uprawnień](#2-model-uprawnień)
3. [Wykaz katalogu](#3-wykaz-katalogu)
4. [Sprzątanie](#4-sprzątanie)

---

## 1. Decyzje, API i interfejs

| Pozycja | Zapis |
|---|---|
| Decyzja | [ADR-0025](../../dokumentacja/adr/0025-panel-administratora-rbac.md) |
| API | `apps/admin-api/openapi.json` (OpenAPI 3.1, zgodność pilnuje `openapi.test.ts`) |
| Interfejs portalu | `aplikacja/apps/admin` (BFF Next.js, port 13102) |

---

## 2. Model uprawnień

Cztery role w organizacji — `owner`, `admin`, `helpdesk`, `auditor` — i rola platformy (organizacja `null`). Macierz 4 × 22 operacje jest w `packages/rbac/src/rbac.ts`;
testy sprawdzają każdą parę. Zasady, których pilnuje admin-api:

| Zasada | Zapis |
|---|---|
| Organizacja celu | bierze się z danych celu (domena, domena skrzynki), nigdy z parametru żądania |
| Nadawanie ról | nie można nadać roli wyższej niż własna ani zmienić własnej roli |
| Audyt | każda operacja — dozwolona, odrzucona i nieudana — trafia do audytu (bez danych osobowych) |
| Wykonanie | operacje na płaszczyźnie sterowania wykonuje token usługi, po sprawdzeniu roli; o konta pyta się Nexus Home kluczem aplikacji ([ADR-0031](../../dokumentacja/adr/0031-konta-nexus-home.md)) |

---

## 3. Wykaz katalogu

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |

---

## 4. Sprzątanie

Dokument nieaktualny poprawia się albo usuwa (`git rm`) razem z wpisem w wykazie; szkiców i notatek roboczych tu się nie zostawia.

---

*Koniec dokumentu. Dokumentacja administracji — Stan wdrożenia, wersja Nexus 1.0, 2026-10-12.*

---
*Nexus Mail — poczta platformy Nexus 1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
