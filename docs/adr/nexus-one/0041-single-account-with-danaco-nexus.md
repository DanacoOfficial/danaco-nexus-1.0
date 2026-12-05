<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0041-single-account-with-danaco-nexus.md -->
<!-- Responsibility:   Documents 0041-single-account-with-danaco-nexus.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl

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
| **Tytuł** | Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) w części o plikach; część o koncie Nexusa zastąpiona przez [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Ustala, że Nexus One używa jednego konta wspólnego z Danaco Nexus i plików z chmury Nexusa, a własnej usługi plików nie ma. |
| **Zakres** | stan wyjściowy kont i plików w Danaco Nexus, decyzja o koncie, adresy usług, decyzja właściciela o plikach |
| **Poza zakresem** | konta w Nexus Home — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); uruchomienie usług — [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) |
| **Źródła normatywne** | kontrakt integracji w repozytorium Nexus (`docs/architecture/nexus/integrations/nexus-one.md`) · `przegladarka/browser/ui/webui/nexus_bridge_handler.cc` |
| **Zasada nadrzędna** | Pliki użytkownika pochodzą z chmury Nexusa przez API plików Nexusa, a konto jest wspólne dla wszystkich aplikacji Nexus. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja o koncie i adresach](#2-decyzja-o-koncie-i-adresach)
3. [Decyzja właściciela z 2026-10-01 o plikach](#3-decyzja-właściciela-z-2026-10-01-o-plikach)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Właściciel zdecydował ([Decyzje właściciela z 30.09.2026](0040-owner-decisions.md)), że Nexus One zakłada konta tak
samo jak Danaco Nexus, a klient ma jedno konto dla usług powiązanych. Stan Danaco Nexus (sprawdzony 2026-09-30):

- konta klientów: tabela `PortalUser` (adres e-mail, hasło, plan, potwierdzenie adresu) w aplikacji FastAPI `danaco-nexus-api`,
  rejestracja `POST /konto/rejestracja`, sesja w ciasteczku `nexus_session` na domenie nadrzędnej;
- chmura osobista: Nextcloud na FrankenPHP (`cloud.danaco-nexus.pl`); konto z planem obejmującym synchronizację dostaje konto
  Nextcloud `nexus-<id>` z limitem planu, logowanie jednokrotne przez `forward_auth` Caddy;
- bez drugiego składnika i kluczy dostępu; usługi jako jednostki systemd, wspólne PostgreSQL i Valkey.

Nexus One miał własną bazę kont, OAuth dla przeglądarki, Sync, drugi składnik, klucze dostępu, rodzinę oraz własny magazyn plików
z szyfrowaniem segmentowym.

---

## 2. Decyzja o koncie i adresach

1. Źródłem kont jest Danaco Nexus. Rejestracja i hasło tylko w Nexusie; usługi Nexus One wiążą swoje dane (urządzenia, Sync)
   z identyfikatorem konta Nexusa. Plan „tylko Nexus One” jest planem w Nexusie z ograniczonym zakresem.
2. Adresy usług leżą w domenie `danaco-nexus.pl`; przełączniki adresów
   ([Przełączniki adresów usług Nexus w czasie uruchomienia](0034-service-endpoint-switches.md)) zostają bez zmian, a zmieniają się
   wartości domyślne.
3. Usługi Nexus One działają jako jednostki systemd jak `danaco-nexus-api`, a pliki witryn Caddy leżą w `/etc/caddy/witryny/`
   ([Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md)).

---

## 3. Decyzja właściciela z 2026-10-01 o plikach

Wymaganie właściciela: ma być spójnie z tym, co użytkownik ma w Nexusie, bez osobnej chmury i osobnego konta. Z tego wynika:

- Konto: wyłącznie konto Danaco Nexus.
- Pliki: z chmury Nexusa. Przeglądarka nie łączy się z Nextcloud bezpośrednio, tylko przez API plików Nexusa (`/api/cloud/*`:
  lista, wyszukiwanie, pobieranie, wysyłanie, wersje, kosz, udostępnienia). To to samo API i ta sama przestrzeń konta co moduł
  Pliki w Nexusie, niezależnie od tego, czy plan ma własne konto Nextcloud, czy folder konta technicznego. Przeglądarka uwierzytelnia
  się tokenem urządzenia Nexusa (nagłówek Bearer).
- Usługa plików Nexus One (własny magazyn S3, wysyłanie tus, skaner) jest wycofana; panel Cloud, „Zapisz w Cloud”, kopia profilu,
  tryb „Szukaj w plikach” i karta „Ostatnie w Cloud” korzystają z API Nexusa. Pliki edytuje się bezpośrednio w chmurze Nexusa,
  a udostępnianie osobom z zewnątrz (także z prawem edycji) obsługują udostępnienia Nexusa
  ([Edycja pliku przez link udostępnienia](0037-cloud-edit-share-links.md)).

---

## 4. Konsekwencje

- Plan „Nexus One” i weryfikacja sesji należą do repozytorium Danaco Nexus (inny zakres prac).
- Testy end-to-end rejestrują konto w Nexusie, a obecnie logują kontem Nexus Home
  ([Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)).
- Nowe poddomeny wymagają zgody operatora serwera (opis serwera Caddy).

---

*Koniec dokumentu. Jedno konto z Danaco Nexus i usługi w domenie danaco-nexus.pl — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
