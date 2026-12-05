<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0043-connected-nexus-suite.md -->
<!-- Responsibility:   Documents 0043-connected-nexus-suite.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Część pakietu połączonych aplikacji Nexus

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
| **Tytuł** | Część pakietu połączonych aplikacji Nexus |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) |
| **Odbiorcy** | deweloper · architekt · właściciel produktu |
| **Przeznaczenie** | Ustala, że Nexus One jest klientem tych samych usług co pozostałe aplikacje Nexus: konta, asystenta i plików, a własne usługi zachowuje tylko tam, gdzie wymagają ich protokoły Chromium. |
| **Zakres** | podział usług między Nexus One i Nexus, asystent, rozmowy incognito, pliki, konto, usługi wycofane, przenikanie aplikacji, uzupełnienia o kontrakcie z Nexusem i nazwie asystenta |
| **Poza zakresem** | konta w Nexus Home — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); szczegóły asystenta w przeglądarce — [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) · [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Asystent w przeglądarce](0054-assistant-models-documents-plan.md) · [Przenikanie aplikacji Nexus](../../architecture/nexus-one/integration/crossfade-app.md) |
| **Źródła normatywne** | kontrakt integracji w repozytorium Nexus (`docs/architecture/nexus/integrations/nexus-one.md`) · `przegladarka/webui/src/pages/assistant/` · `przegladarka/webui/src/pages/newtab/` |
| **Zasada nadrzędna** | Asystent, pliki i konto są usługami Nexusa; Nexus One zachowuje tylko Sync, punkty OAuth dla Chromium i serwer aktualizacji. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)
4. [Uzupełnienie z 2026-10-01: kontrakt z Nexusem](#4-uzupełnienie-z-2026-10-01-kontrakt-z-nexusem)
5. [Uzupełnienie z 2026-10-01: nazwa asystenta](#5-uzupełnienie-z-2026-10-01-nazwa-asystenta)

---

## 1. Kontekst

Właściciel (2026-10-01): ma być tym samym asystentem. Użytkownik, zakładając konto Nexus (tak jak robi to Microsoft), ma wszystkie
aplikacje spięte w połączony pakiet: ta sama chmura i ten sam asystent, a każda aplikacja łączy się i przenika z pozostałymi.
Decyzja uzupełnia [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md).

Danaco Nexus udostępnia (stan z 2026-10-01): konta i sesje, tokeny urządzeń, pliki (`/api/cloud`), rozmowy z asystentem
(`/api/conversations`, przebieg `/api/runs/{id}/events` w SSE), kalendarz, pocztę, badania i szybkie akcje rozszerzenia przeglądarki.

---

## 2. Decyzja

Nexus One nie ma własnych odpowiedników usług, które ma Nexus; jest kolejnym klientem tych samych usług, jak aplikacja Nexus
na telefonie czy rozszerzenie przeglądarki.

| Obszar | Rozstrzygnięcie |
|---|---|
| Asystent | pole rozmowy na nowej karcie i panel asystenta korzystają z rozmów Nexusa: ta sama historia, modele, narzędzia i wiedza konta; rozmowa zaczęta w przeglądarce jest widoczna w Nexusie i odwrotnie; zadania na stronie (streszczenie, tłumaczenie, wyjaśnienie) idą jako wiadomości do rozmowy z treścią strony |
| Tryb lokalny i incognito | bez trybu lokalnego (Nexus jest aplikacją chmurową, wszystko zapisuje się na serwerze); tryb lokalny (Ollama na urządzeniu) usunięty z przeglądarki; rozmowy bez zapisu historii prowadzi się w trybie incognito: okno incognito używa go zawsze, w zwykłym oknie użytkownik włącza go przełącznikiem przy polu rozmowy |
| Pliki | API plików Nexusa ([Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md)) |
| Konto | konto Nexusa (obecnie Nexus Home, [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)); przeglądarka dostaje token tego konta |
| Zostaje po stronie Nexus One | wyłącznie to, co wynika z protokołów Chromium: serwer Sync, punkty OAuth i Gaia, przez które Chromium loguje profil, oraz serwer aktualizacji przeglądarki; wszystkie trzy uwierzytelniają kontem Nexusa i nie przechowują haseł |
| Usługi wycofane | usługa plików Nexus One (magazyn plików) i usługa asystenta (proxy modeli i rozmowy); fasada konta zostaje zredukowana do Sync i punktów OAuth dla Chromium |
| Przenikanie | z przeglądarki: „otwórz w Nexusie”, „dodaj do kalendarza”, „zapisz w plikach”; z Nexusa: „otwórz w Nexus One” ([Przenikanie aplikacji Nexus](../../architecture/nexus-one/integration/crossfade-app.md)) |

---

## 3. Konsekwencje

- Prace wymagały zmian w repozytorium Danaco Nexus (weryfikacja tokenu urządzenia dla usług przeglądarki, dostęp stron WebUI
  przeglądarki do API, edycja pliku przez link); zmiany uzgadniano z właścicielem i zespołem Nexusa.
- Kontrole dla własnych usług plików i asystenta przestały obowiązywać, a testy end-to-end przeszły na usługi Nexusa
  (środowisko testowe: przedsionek `test.danaco-nexus.pl`) ([Stan weryfikacji](../../architecture/nexus-one/validation/gates.md)).
- Decyzje o wspólnym pakiecie usług, szyfrowaniu plików, proxy modeli i edycji pliku przez link zastąpiono:
  [Wspólny pakiet usług](0022-shared-service-kit.md), [Szyfrowanie i skanowanie plików w usłudze Cloud](0024-cloud-storage-encryption-and-scanning.md),
  [Proxy modeli asystenta](0025-assistant-gateway.md), [Edycja pliku przez link udostępnienia](0037-cloud-edit-share-links.md).

---

## 4. Uzupełnienie z 2026-10-01: kontrakt z Nexusem

Kontrakt (`docs/integrations/nexus-one.md` w repozytorium Nexusa): Nexus jest dostawcą OIDC (PKCE, token dostępu JWT ES256 ważny
15 minut, JWKS, dzięki któremu Sync i serwer aktualizacji weryfikują tokeny bez dodatkowego punktu), klient `nexus-one-desktop`,
zakresy `nexus.assistant`, `nexus.cloud` i `nexus.sync`, uprawnienia `GET /api/nexus-one/permissions`, rozmowy z kontekstem
strony (`kontekst_strony`) i `zrodlo: "nexus-one"`. W przeglądarce działają tylko aktywne plany płatne (próbne i gość dostają
kod 402); „plan tylko Nexus One” z [Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl](0041-single-account-with-danaco-nexus.md) odpada.

---

## 5. Uzupełnienie z 2026-10-01: nazwa asystenta

Panel boczny i teksty nazywają asystenta „Asystent Nexus” (angielski „Nexus Assistant”), a w rozmowie „Nexus”, jak na nowej
karcie („Zapytaj Nexus”). Nazwa „Nexus Copilot” ([Identyfikatory techniczne asystenta](0009-assistant-naming.md)) wypada: to ten
sam asystent co w aplikacji Nexus. Identyfikatory w kodzie pozostają bez zmian (`assistant`).

---

*Koniec dokumentu. Część pakietu połączonych aplikacji Nexus — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
