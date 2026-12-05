<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0034-service-endpoint-switches.md -->
<!-- Responsibility:   Documents 0034-service-endpoint-switches.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Przełączniki adresów usług Nexus w czasie uruchomienia

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Przełączniki adresów usług Nexus w czasie uruchomienia |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper · tester |
| **Przeznaczenie** | Ustala przełączniki wiersza poleceń zmieniające adresy usług Nexus bez ponownej budowy przeglądarki. |
| **Zakres** | przełączniki, zasady przyjmowania adresów, miejsca użycia adresów, skutki dla bezpieczeństwa |
| **Poza zakresem** | wartości domyślne adresów — `przegladarka/build/config/nexus_services.gni`; model zagrożeń — [Model zagrożeń](../../architecture/nexus-one/security/threat-model.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](0019-browser-authentication.md) · [Dostęp paneli WebUI Nexus do sieci](0035-webui-network-access.md) · [Model zagrożeń](../../architecture/nexus-one/security/threat-model.md) |
| **Źródła normatywne** | `przegladarka/services/service_endpoints.cc` · `przegladarka/services/service_endpoints_unittest.cc` · `przegladarka/build/config/nexus_services.gni` |
| **Zasada nadrzędna** | Przełącznik przyjmuje wyłącznie adres `https://` albo `http://` hosta pętli zwrotnej; inna wartość jest pomijana. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Adresy usług (fasada konta, Sync, API plików i asystenta) są wkompilowane argumentami GN (`nexus_services.gni`).
Upstreamowe `--gaia-config` i `--sync-url` nadpisują tylko stos tożsamości i Sync, a nie logowanie PKCE Nexus, panele WebUI
ani ich CSP. Testy przeglądarki z lokalnym stosem wymagałyby osobnej pełnej budowy Chromium z adresami `localhost`.

---

## 2. Decyzja

- `//nexus/services:service_endpoints` zwraca adresy usług: wartości GN z nałożonymi przełącznikami
  `--nexus-account-origin`, `--nexus-sync-url`, `--nexus-portal-origin`, `--nexus-assistant-api` i `--nexus-cloud-api`.
- Przyjmowany jest tylko adres `https://…` albo `http://` hosta pętli zwrotnej (`localhost`, `127.0.0.1`, `[::1]`); inna wartość
  jest pomijana z błędem w dzienniku. Pomyłka w przełączniku nie wyśle tokenów otwartym tekstem do zdalnego hosta.
- Z adresów korzystają wbudowana konfiguracja Gaia (więc `--nexus-account-origin` i `--nexus-sync-url` przestawiają też stos
  tożsamości i Sync), logowanie PKCE, konfiguracja paneli (`ServiceConfig`) i `connect-src` ich CSP.

---

## 3. Konsekwencje

- Jedna binarka testowa obsługuje stos lokalny i produkcyjny, więc testy end-to-end w przeglądarce nie wymagają dodatkowej budowy.
- Przełączniki działają także w wydaniach, jak upstreamowe `--gaia-config`: kto zmienia wiersz poleceń przeglądarki, ma już dostęp
  do profilu użytkownika, więc nie powstaje nowa granica zaufania. Fakt ten opisuje [Model zagrożeń](../../architecture/nexus-one/security/threat-model.md).
- Zasada przedsiębiorstwa może w przyszłości zablokować przełączniki w profilach służbowych.

---

*Koniec dokumentu. Przełączniki adresów usług Nexus w czasie uruchomienia — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
