<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0046-nexus-one2-staging-services.md -->
<!-- Responsibility:   Documents 0046-nexus-one2-staging-services.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Usługi na stagingu i production Danaco Nexus oraz jedno logowanie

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
| **Tytuł** | Usługi na stagingu i production Danaco Nexus oraz jedno logowanie |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01), uzupełniona o production; nazwy jednostek i katalogów zaktualizowane do bieżącego stosu |
| **Odbiorcy** | administrator usług · wydawca przeglądarki |
| **Przeznaczenie** | Ustala usługi Nexus One na serwerze Danaco Nexus (fasada konta, Sync, serwer aktualizacji z listą zagrożeń), adresy, klucze i jedno logowanie. |
| **Zakres** | usługi stosu, adresy publiczne, klucze CUP i OpenPGP, jedno logowanie, wersja przeglądarki, production |
| **Poza zakresem** | obsługa wydań — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md); kontrola wydań — [Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) · [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) · [Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md) |
| **Źródła normatywne** | `infrastruktura/deploy/stos/` · `przegladarka/build/config/nexus_services.gni` · `przegladarka/build/args/staging.gni` · `przegladarka/overrides/chrome/VERSION` |
| **Zasada nadrzędna** | Prefiks `/nexus-one2` w adresach publicznych usług zostaje, bo jest wkompilowany w wydane przeglądarki. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Production (uzupełnienie z 2026-10-01)](#3-production-uzupełnienie-z-2026-10-01)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Po [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) brakowało: serwera Sync dla jednego logowania,
serwera listy zagrożeń i aktualizacji, kluczy CUP i OpenPGP ([Decyzje właściciela z 30.09.2026](0040-owner-decisions.md)),
a kompilacja dla właściciela wskazywała nieistniejące adresy pierwotnej domeny.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Usługi | fasada konta Nexus One (OAuth i Gaia, wymiana tokenu wystawcy), Chromium Sync i serwer aktualizacji z listą zagrożeń; pierwotnie na stagingu `127.0.0.1:8980–8982`, obecnie jedna definicja stosu `infrastruktura/deploy/stos` dla etapów `staging` i `production` (jednostka `nexus-one@<etap>.service`, lista zagrożeń `nexus-one-threats@<etap>.timer` codziennie o 03:20) |
| Sposób uruchomienia | Docker Compose uruchamiany przez jednostkę systemd; usługi są obrazami z testów, a instalacja natywna Node i PostgreSQL obok klastra Nexusa wymagałaby jego bazy, więc Compose daje izolację |
| Adresy | `test.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*` (staging) i `https://api.danaco-nexus.pl/nexus-one2/{konto,sync,update}/*` (production); prefiks zdejmuje serwer Caddy; konfiguracja Gaia kończy bazowe adresy ukośnikiem, bo Chromium rozwiązuje względem nich ścieżki względne |
| Klucze | klucz CUP P-256 (wersja 2) i klucz OpenPGP Ed25519 repozytoriów pakietów wygenerowane na serwerze, prywatne w katalogu sekretów serwera; publiczne: `nexus_cup_public_key` w `build/args/staging.gni` i `infrastruktura/update-server/nexus-one-pakiety.asc` |
| Jedno logowanie | po wymianie kodu wystawcy przeglądarka od razu wymienia token (ten sam token dostępu ma `aud` `nexus-one-sync`, `id_token` pojawia się tylko przy wymianie kodu) i ustawia konto główne Chromium z Sync (`SignInNexusAccount`); wylogowanie usuwa konto Chromium; wejścia Chromium do logowania (menu awatara, „Włącz synchronizację”) prowadzą do logowania Nexusa; dawny przepływ przez portal usunięty |
| Wersja | PATCH wersji przeglądarki to 1000 plus numer wydania Nexus One (`overrides/chrome/VERSION`), więc instalator Windows tej samej wersji nie podmienia plików |

---

## 3. Production (uzupełnienie z 2026-10-01)

Nexus wdrożył OIDC dla Nexus One na production (`https://danaco-nexus.pl`), rozmowy incognito i linki z edycją.
Trasy produkcyjne prowadzą na porty `127.0.0.1:8990–8992`. Kompilacje dla właściciela (`win-x64`, `linux-x64`) łączą się z production;
`staging.gni` służy tylko budowom testowym; wydania mają klucz CUP 2 (`release.gni`). Rozmowy incognito: przełącznik na nowej karcie
i w panelu asystenta, zawsze włączony w oknie incognito; rozmowa jest kasowana (`DELETE`) przy nowej rozmowie i zamknięciu strony.

---

## 4. Konsekwencje

- Usunięcie konta w Nexus Home powiadamia Sync zdarzeniem konta ([Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md)).
- Wydania obsługują wspólne skrypty wydań ([Wydania Nexus One przez lokalną kontrolę skryptów wydań](0074-releases-through-the-local-gate.md)).

---

*Koniec dokumentu. Usługi na stagingu i production Danaco Nexus oraz jedno logowanie — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
