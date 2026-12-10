<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/integration/nexus-service-worker-oauth.md -->
<!-- Responsibility:   Documents nexus-service-worker-oauth.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Service worker aplikacji Nexus przejmuje logowanie OAuth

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
| **Tytuł** | Service worker aplikacji Nexus przejmuje logowanie OAuth |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | zespół Nexusa · zespół Nexus Home · właściciel produktu |
| **Przeznaczenie** | Opisuje objaw, przyczynę i poprawkę konfiguracji service workera aplikacji Nexus, który przejmuje nawigację do punktów OAuth, i wskazuje sprawdzenie poprawki. |
| **Zakres** | objaw, przyczyna, poprawka listy wykluczeń Workbox, sprawdzenie |
| **Poza zakresem** | edycja aplikacji Nexus — wykonuje ją zespół tego repozytorium; logowanie w przeglądarce — [Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md) |
| **Dokument nadrzędny** | [Integracje Nexus One z innymi aplikacjami](README.md) |
| **Dokumenty powiązane** | [Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md) · [Usługi Danaco Nexus dla Nexus One](nexus-staging.md) · Blokady |
| **Źródła normatywne** | `sw.js` aplikacji Nexus (Workbox) · `tests/e2e/nexus-one/sync-two-browsers.mjs` |
| **Zasada nadrzędna** | Nawigacja do `/oauth/` i `/.well-known/` musi trafiać do serwera, a nie do routera aplikacji jednostronicowej. |

---

## Spis treści

1. [Objaw](#1-objaw)
2. [Przyczyna](#2-przyczyna)
3. [Poprawka (aplikacja Nexus, konfiguracja Workbox)](#3-poprawka-aplikacja-nexus-konfiguracja-workbox)
4. [Sprawdzenie](#4-sprawdzenie)

---

## 1. Objaw

Logowanie Nexus One (i każdego klienta OIDC Nexusa w przeglądarce) kończy się stroną aplikacji „Błąd 404 — Tu nic nie ma” z adresem `/oauth/authorize`.
Serwer odpowiada poprawnie (kod 302 do `redirect_uri`), ale przeglądarka nie wysyła żądania do serwera.

---

## 2. Przyczyna

`sw.js` (Workbox, zmieniony 2026-10-01 około 11:19 UTC; staging i `https://danaco-nexus.pl`) ma
`NavigationRoute(createHandlerBoundToURL("/index.html"), { denylist: [...] })`. Na liście nie ma `/oauth/` ani `/.well-known/`. Gdy profil przeglądarki
otworzył wcześniej stronę Nexusa (albo sama strona `/zaloguj` zdąży zarejestrować service workera), nawigacja do `/oauth/authorize?...` jest obsłużona przez
service workera jako aplikacja jednostronicowa, a jej router nie zna trasy i pokazuje błąd 404.

---

## 3. Poprawka (aplikacja Nexus, konfiguracja Workbox)

Dopisać do `navigateFallbackDenylist` albo do `denylist` obiektu `NavigationRoute` (analogicznie do istniejących `/^\/api\//` i `/^\/portal(?:[/?]|$)/`):

```js
/^\/oauth\//,
/^\/\.well-known\//,
```

---

## 4. Sprawdzenie

| Krok | Działanie |
|---|---|
| 1 | wdrożyć poprawkę na staging |
| 2 | `curl -s https://test.danaco-nexus.pl/sw.js \| grep -o 'denylist:\[[^]]*'` zawiera `oauth` |
| 3 | z repozytorium Nexus One: `node tests/e2e/nexus-one/sync-two-browsers.mjs chromium/src/out/linux-x64/chrome` (logowanie dwóch przeglądarek i synchronizacja zakładki); oczekiwane `OK` we wszystkich krokach |

---

*Koniec dokumentu. Service worker aplikacji Nexus przejmuje logowanie OAuth — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
