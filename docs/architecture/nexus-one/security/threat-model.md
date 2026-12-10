<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/security/threat-model.md -->
<!-- Responsibility:   Documents threat-model.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Model zagrożeń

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
| **Tytuł** | Model zagrożeń |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo · administrator usług |
| **Przeznaczenie** | Zbiera granice zaufania, zagrożenia i środki zaradcze przeglądarki Nexus One i jej usług (Sync, fasada konta, serwer aktualizacji) według kategorii STRIDE oraz ryzyka otwarte. |
| **Zakres** | granice zaufania, zagrożenia i środki, ryzyka otwarte, przegląd powierzchni wejścia z 2026-10-10 i 2026-10-11 |
| **Poza zakresem** | zgodność z listą ASVS — [OWASP ASVS 5.0 poziom 2](asvs-l2.md); zagrożenia usług Nexusa i Nexus Home — ich repozytoria |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [OWASP ASVS 5.0 poziom 2](asvs-l2.md) · [Stan weryfikacji](../validation/gates.md) · [Dostęp paneli WebUI Nexus do sieci](../../../adr/nexus-one/0035-webui-network-access.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/browser/ui/webui/nexus_bridge_handler.cc` · `apps/nexus-one-browser/browser/account/` · `services/nexus-one-sync/src/` · `services/nexus-one-update-server/src/` |
| **Zasada nadrzędna** | Konto, asystent i pliki to usługi Nexusa i Nexus Home; granice zaufania Nexus One obejmują przeglądarkę, Sync, fasadę konta i serwer aktualizacji. |

---

## Spis treści

1. [Zakres i stan](#1-zakres-i-stan)
2. [Granice zaufania](#2-granice-zaufania)
3. [Zagrożenia i środki](#3-zagrożenia-i-środki)
4. [Ryzyka otwarte](#4-ryzyka-otwarte)
5. [Przegląd powierzchni wejścia z 2026-10-10 i 2026-10-11 (czytaniem, bez uruchomień)](#5-przegląd-powierzchni-wejścia-z-2026-10-10-i-2026-10-11-czytaniem-bez-uruchomień)

---

## 1. Zakres i stan

Zakres: przeglądarka (nakładka Chromium), fasada konta z Sync, serwer aktualizacji i infrastruktura stosu. Asystent (rozmowy Nexusa), pliki (API plików Nexusa) i konto
(Nexus Home) są usługami zewnętrznymi wobec Nexus One ([Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md)).
Dokument opisuje stan z 2026-09-30, uzupełniony 2026-10-01 o integrację z Danaco Nexus i 2026-10-12 o konta w Nexus Home i godziny dostępu dziecka.

---

## 2. Granice zaufania

| Nazwa granicy | Po obu stronach |
|---|---|
| Strona WWW i proces przeglądarki | treść niezaufana i mostek WebUI, Sync, pobrania |
| Strona WebUI Nexus (`chrome://nexus-*`) i proces przeglądarki | `NexusBridgeHandler` (`chrome.send`) |
| Przeglądarka i usługi Nexus (HTTPS) | tokeny OAuth na zasób, Sync, CUP |
| Przeglądarka i Nexus Home (OIDC, API) | PKCE, tokeny na zasób, zasady profilu |
| Fasada konta i Sync oraz PostgreSQL i Valkey | sieć wewnętrzna, sekrety |
| Nexus Home i Sync | wywołania wewnętrzne z sekretami, JWKS Home, back-channel logout |
| Serwer aktualizacji i aktualizator | Omaha 4 z CUP |

---

## 3. Zagrożenia i środki

| Kategoria STRIDE | Zagrożenie | Środek |
|---|---|---|
| Podszycie się | podszycie się pod serwer aktualizacji | CUP ECDSA P-256; klucz Nexus tylko dla hosta Nexus ([Serwer aktualizacji](../../../adr/nexus-one/0029-update-server.md)); klucz produkcyjny 2 |
| Podszycie się | przechwycenie kodu logowania | PKCE S256 i `state` (kod bez weryfikatora jest bezużyteczny), powrót tylko na adres zwrotny klienta u wystawcy, kod wymieniany raz, `nonce` sprawdzany w `id_token` ([Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md)) |
| Ujawnienie informacji | kradzież tokenu odświeżania z profilu | zaszyfrowany `OSCrypt` (klucz systemowy); rotacja po stronie wystawcy; unieważnienie sesji po stronie Nexus Home i back-channel logout |
| Modyfikacja | podmiana zasad profilu w drodze albo z obcego serwera | zasady tylko od wystawcy po HTTPS z tokenem konta; tylko odpowiedź 200 o poprawnym kształcie; wylogowanie nie zdejmuje zasad ([Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md)) |
| Modyfikacja | zapis pliku w plikach Nexusa nadpisuje zmiany z Nexusa | `If-Match` z SHA-256 wczytanej treści; konflikt pokazany użytkownikowi, a poprzednia wersja zostaje w wersjach pliku ([Domknięcie luk z decyzji właściciela](../../../adr/nexus-one/0047-closing-owner-gaps.md)) |
| Podszycie się | przekierowanie logowania i paneli na obcy serwer przełącznikami `--nexus-*` | wymaga kontroli nad wierszem poleceń (czyli dostępu do profilu, jak upstreamowe `--gaia-config`); przyjmowane tylko `https://` albo `http://` pętli zwrotnej ([Przełączniki adresów usług Nexus w czasie uruchomienia](../../../adr/nexus-one/0034-service-endpoint-switches.md)) |
| Podniesienie uprawnień | proces strony WebUI z dostępem do sieci | cztery hosty na liście Chromium: panele plików i asystenta, nowa karta i ustawienia ([Dostęp paneli WebUI Nexus do sieci](../../../adr/nexus-one/0035-webui-network-access.md), test `OnlyServicePagesMayUseTheNetwork`); `connect-src` ogranicza cele do API usług |
| Podszycie się | obca strona wywołuje mostek WebUI | mostek tylko na hostach `chrome://nexus-*`; CSP `connect-src` do usług Nexus, Trusted Types ([Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md)) |
| Modyfikacja | dziecko zdejmuje filtr (zmiana ustawień, wylogowanie) | filtr to zasady obowiązkowe użytkownika z konta Nexus; wylogowanie ich nie zdejmuje; strona powitalna nie zmienia rodzaju profilu zarządzanego ([Strona powitalna i wybór rodzaju profilu](../../../adr/nexus-one/0031-welcome-page.md), [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../../../adr/nexus-one/0059-families-and-organisations-in-nexus.md)) |
| Modyfikacja | dziecko omija godziny dostępu zmianą zegara lub strefy czasowej | ograniczenie znane: filtr czyta czas urządzenia ([Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md)); strona otwarta przed końcem okna zostaje otwarta |
| Modyfikacja | uszkodzone pole godzin dostępu zdejmuje ograniczenie | uszkodzone lub puste pole odrzuca całą odpowiedź, więc zostają poprzednie godziny |
| Modyfikacja | wstrzyknięcie treści strony do polecenia asystenta | treść strony pobierana tylko na żądanie użytkownika; w Nexusie jako dane strony, a nie polecenia; odpowiedź renderowana jako Markdown bez HTML |
| Ujawnienie informacji | treść wszystkich otwartych kart wysyłana do asystenta („Podsumuj otwarte karty”) | tylko po kliknięciu podpowiedzi, tylko karty `http(s)` okna nowej karty (bez stron wewnętrznych i innych okien), najwyżej 12 kart, wspólny limit 60 000 znaków; w oknie incognito rozmowa incognito |
| Ujawnienie informacji | wyciek haseł i kluczy dostępu przez serwer Sync | typy wrażliwe przyjmowane tylko zaszyfrowane hasłem synchronizacji ([Szyfrowanie end-to-end w Sync](../../../adr/nexus-one/0021-sync-end-to-end-passphrase.md)) |
| Ujawnienie informacji | odczyt dowolnego pliku przez mostek | pobrania wskazywane identyfikatorem GUID z `DownloadManager`, limit 64 MB ([Zapis pobranych plików do Nexus Cloud](../../../adr/nexus-one/0032-save-downloads-to-cloud.md)) |
| Ujawnienie informacji | skróty haseł do usługi Google (sprawdzanie wycieków upstream po wysłaniu formularza logowania) | preferencja `password_manager.leak_detection` domyślnie wyłączona (łatka `060-privacy-defaults.patch`, test `PasswordLeakCheckIsOffByDefault`); włączenie tylko świadomą decyzją użytkownika |
| Ujawnienie informacji | rejestracja konta Nexus w serwerze zarządzania urządzeniami Google (Chromium traktował konto z domeną w `hd` jako firmowe) | `userinfo` fasady zwraca zawsze `hd: NO_HOSTED_DOMAIN`; profile firmowe powstają przez zasady platformy |
| Ujawnienie informacji | wyciek tokenów do stron | tokeny tylko dla stron WebUI, na usługę (`nexus.assistant`, `nexus.cloud`), krótkie życie |
| Odmowa usługi | zalanie API Sync | limity żądań (Valkey), limity rozmiaru ciał (Sync 16 MB, pobrania 64 MB) |
| Podniesienie uprawnień | eskalacja przez WebUI | brak `eval`, Trusted Types, walidacja argumentów mostka po stronie C++ (testy `nexus_unittests`) |
| Podniesienie uprawnień | eskalacja w kontenerach | obrazy bez menedżerów pakietów, użytkownik nie root, skan Trivy bez wyników wysokich i krytycznych |
| Wyparcie się | zaprzeczenie zmian bezpieczeństwa | dziennik audytu fasady konta (logowania, wylogowania Home, czyszczenie Sync) widoczny dla właściciela; usunięcie konta nie zostawia wpisu ([Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md)) |
| Podszycie się | fałszywe wywołanie wewnętrzne usunięcia konta albo zdarzenia konta | osobne sekrety tras wewnętrznych (`X-Nexus-One-Sekret`, `X-Nexus-Sekret`), porównanie stałoczasowe, serwer Caddy zwraca 404 z zewnątrz |
| Podszycie się | fałszywy `logout_token` | podpis JWKS Home, `typ`, `iss`, `aud`, `events`, brak `nonce`, jednorazowość `jti`, limit 60 żądań na minutę ([Odbiorca wylogowania jednokrotnego w Sync](../../../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)) |

---

## 4. Ryzyka otwarte

| Ryzyko | Stan |
|---|---|
| Podpis kodu instalatora Windows | opcjonalny do czasu certyfikatu Authenticode; do tego czasu SmartScreen ostrzega, a użytkownik sprawdza sumę SHA-256 ([Windows bez podpisu Authenticode do czasu certyfikatu](../../../adr/nexus-one/0080-windows-unsigned-release.md)) |
| Filtr rodzinny działa na hostach, nie na kategoriach treści | cecha wersji 1.0 ([Rodzaje profili](../../../adr/nexus-one/0028-profile-kinds-and-family-filter.md)) |
| Zasady organizacji i rodzica z Nexusa działają w przeglądarce, ale Nexus wydaje je dopiero po scaleniu etapu rodzin i organizacji | do tego czasu profile służbowe zarządza się zasadami platformy |
| Logowanie do konta Nexus przerywa service worker aplikacji Nexus (`/oauth/` poza listą wykluczeń) | poprawka po stronie Nexusa ([Service worker aplikacji Nexus](../integration/nexus-service-worker-oauth.md)) |
| Nadawca back-channel logout w Nexus Home nie istnieje | do tego czasu działa sprawdzenie planu (do minuty) i odświeżenie sesji (około 10 minut) |
| Pełny przegląd ASVS 5.0 poziom 2 i CodeQL ze śledzeniem budowy | w toku ([OWASP ASVS 5.0 poziom 2](asvs-l2.md)) |

---

## 5. Przegląd powierzchni wejścia z 2026-10-10 i 2026-10-11 (czytaniem, bez uruchomień)

| Powierzchnia | Wejście | Ograniczenia w kodzie | Ocena |
|---|---|---|---|
| Pobranie dokumentu aktywnej karty (`getActivePageFile`) | panel asystenta, tylko na prośbę użytkownika | tylko aktywna karta z `http(s)` i typem PDF, limit 20 MiB, własne poświadczenia karty (`chrome_nexus_bridge_delegate.cc`), nazwa pliku przez `safeFileName` (`document-attachments.ts`) | drugie żądanie GET do adresu, który karta już pobrała; adresy jednorazowe zwrócą błąd zamiast danych; bez nowych uprawnień |
| Odnośnik `nexus://nexus-newtab/?open=<adres>` przy uruchomieniu (łatka `045-pages.patch`) | system przekazuje adres przeglądarce | tylko ta strona i jeden parametr `open`, adres `http(s)`, bez fragmentu; otwarcie przez mostek tylko dla `http(s)` (`nexus_bridge_handler.cc`) | otwiera zwykłą stronę w karcie; strony `chrome://` pozostają odrzucone |
| Wyjątek „Przejdź mimo to” strony ostrzeżenia | przycisk na stronie ostrzeżenia | host w profilu do zamknięcia profilu (`nexus_protection.cc`, `AllowHost`), adres `http(s)`, okrojony mostek (`NexusBridgeScope::kThemeOnly`) | wyjątek obejmuje cały host, a nie adres, zgodnie z ochroną na poziomie hosta |
| Odbiornik back-channel logout w Sync | `POST /oauth2/backchannel-logout` | podpis JWKS Home, `typ`, `iss`, `aud`, `events`, brak `nonce`, jednorazowość `jti`, limit 60 żądań na minutę | wejście publiczne, ale bez ważnego tokenu Home nic nie robi |
| Strona godzin dostępu (`chrome://access-blocked`) | filtr nawigacji z parametrem `next` | parametr tylko liczbą milisekund (do 15 cyfr), zakres motywu bez dostępu do sieci | strona tylko wyświetla godzinę i niczego nie wykonuje |

---

*Koniec dokumentu. Model zagrożeń — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
