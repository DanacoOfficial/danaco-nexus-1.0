# Model zagrożeń Nexus One (STRIDE)

Zakres: przeglądarka (nakładka Chromium), Nexus Account (+ Sync), Nexus Cloud (wycofany, ADR-0041), asystent (rozmowy Nexusa, ADR-0043; usługa `nexus-copilot` wycofana)
(`assistant`), serwer aktualizacji, infrastruktura (`nexus-infra`). Stan na 2026-09-30,
uzupełniony 2026-10-01 o integrację z Danaco Nexus (ADR-0041–0049): konto, asystent i pliki
to usługi Nexusa, przeglądarka jest ich klientem OIDC.

## Granice zaufania

| # | Granica | Po obu stronach |
|---|---|---|
| T1 | strona WWW ↔ proces przeglądarki | treść niezaufana ↔ most WebUI, Sync, pobrania |
| T2 | strona WebUI Nexus (`chrome://nexus-*`) ↔ proces przeglądarki | `NexusBridgeHandler` (`chrome.send`) |
| T3 | przeglądarka ↔ usługi Nexus (HTTPS) | tokeny OAuth per usługa, Sync, CUP |
| T4 | portale WWW (`my.<domena>`) ↔ API | sesja cookie + CSRF, tokeny Bearer |
| T5 | API ↔ PostgreSQL / Valkey / MinIO / ClamAV / Ollama i dostawcy AI | sieć wewnętrzna, sekrety |
| T6 | rodzic ↔ konto dziecka | kod zaproszenia, filtr (ADR-0033) |
| T7 | serwer aktualizacji ↔ klient updatera | Omaha 4 + CUP (ADR-0029) |
| T8 | przeglądarka ↔ Danaco Nexus (OIDC, API) | PKCE, tokeny per zasób, zasady profilu (ADR-0045, ADR-0048) |

## Zagrożenia i środki

| Kategoria | Zagrożenie | Środek (stan) |
|---|---|---|
| S | Podszycie się pod serwer aktualizacji | CUP ECDSA P-256, klucz Nexus tylko dla hosta Nexus (ADR-0029); klucz produkcyjny 2 (ADR-0046) |
| S | Przechwycenie kodu logowania Nexusa | PKCE S256 i `state` (kod bez weryfikatora jest bezużyteczny), powrót tylko na adres zwrotny klienta u wystawcy, kod wymieniany raz (ADR-0045) |
| I | Kradzież tokenu odświeżania z profilu | szyfrowany OSCrypt (klucz systemowy), rotowany przy każdym użyciu; ponowne użycie unieważnia sesję po stronie Nexusa |
| T | Podmiana zasad profilu w drodze albo z obcego serwera | zasady tylko od wystawcy Nexusa po HTTPS z tokenem konta; tylko odpowiedź 200 o poprawnym kształcie; wylogowanie nie zdejmuje zasad (ADR-0048) |
| T | Zapis pliku Cloud nadpisuje zmiany z Nexusa | `If-Match` z SHA-256 wczytanej treści; konflikt pokazany użytkownikowi, poprzednia wersja zostaje w wersjach pliku (ADR-0047) |
| S | Kradzież sesji portalu | cookie `HttpOnly`/`Secure`/`SameSite`, CSRF, rotacja refresh tokenów z wykrywaniem ponownego użycia (F4) |
| S | Przekierowanie logowania i paneli na obcy serwer przełącznikami `--nexus-*` | wymaga kontroli nad wierszem poleceń (= dostęp do profilu, jak upstream `--gaia-config`); przyjmowane tylko `https://` albo `http://` pętli zwrotnej (ADR-0034) |
| E | Proces panelu WebUI z dostępem do sieci (Cloud, asystent) | trzy hosty na liście Chromium — panele Cloud i asystenta oraz nowa karta (ADR-0035, ADR-0042, test `OnlyServicePagesMayUseTheNetwork`); `connect-src` ogranicza cele do API usług i lokalnego modelu |
| S | Obca strona wywołuje most WebUI | most tylko na hostach `chrome://nexus-*`; CSP `connect-src` do usług Nexus, Trusted Types (ADR-0026) |
| S | Obce konto przejmuje dziecko | kod jednorazowy 15 min (SHA-256 w bazie), akceptacja przez zalogowane dziecko, limit prób (ADR-0033) |
| T | Dziecko zdejmuje filtr (zmiana prefa, reset Sync) | serwer odrzuca commit (CONFLICT) i odtwarza prefy po resecie; strona nie zmienia rodzaju profilu zarządzanego (ADR-0031, ADR-0033) |
| T | Podmiana plików w Cloud | wersje plików, sumy kontrolne tus, skan ClamAV przed udostępnieniem (F6) |
| T | Wstrzyknięcie treści strony do promptu asystenta | treść strony pobierana tylko na żądanie użytkownika, w izolowanym świecie, ograniczona do 200 000 znaków; odpowiedź renderowana jako Markdown bez HTML (F7) |
| I | Treść wszystkich otwartych kart wysyłana do asystenta („Podsumuj otwarte karty”) | tylko po kliknięciu podpowiedzi, tylko karty `http(s)` okna nowej karty (bez stron wewnętrznych i innych okien), ≤ 12 kart, wspólny limit 60 000 znaków; w Nexusie jako dane strony, nie polecenia; w oknie incognito rozmowa incognito |
| R | Zaprzeczenie zmian bezpieczeństwa | dziennik audytu (logowania, MFA, passkeys, filtr rodzinny, czyszczenie Sync) widoczny dla właściciela |
| I | Wyciek haseł/passkeys przez serwer Sync | typy wrażliwe przyjmowane tylko zaszyfrowane hasłem Sync (ADR-0021) |
| I | Odczyt dowolnego pliku przez most | pobrania wskazywane GUID-em z `DownloadManager`, limit 64 MB (ADR-0032) |
| I | Skróty haseł do usługi Google (sprawdzanie wycieków upstream po wysłaniu formularza logowania — wykryte w E2E F14) | preferencja `password_manager.leak_detection` domyślnie wyłączona (łatka 060, test `PasswordLeakCheckIsOffByDefault`); włączenie tylko świadomą decyzją użytkownika |
| I | Rejestracja konta Nexus w serwerze zarządzania urządzeniami Google (Chromium traktował konto z domeną w `hd` jako firmowe — wykryte w E2E F14) | `userinfo` Account zwraca zawsze `hd: NO_HOSTED_DOMAIN` (ADR-0028: profile firmowe przez polityki platformy) |
| I | Wyciek tokenów do stron | tokeny tylko dla stron WebUI, per usługa (`nexus.assistant`, `nexus.cloud`), krótkie życie |
| D | Zalanie API | limity żądań (Valkey), limity kolejki modeli, limity rozmiaru ciał (Sync 16 MB, pobrania 64 MB) |
| D | Duże odpowiedzi modelu / pętle | limit tokenów per plan, przerwanie strumienia (F7) |
| E | Eskalacja przez WebUI | brak `eval`, Trusted Types, walidacja argumentów mostu po stronie C++ (testy `nexus_unittests`) |
| E | Eskalacja w kontenerach | obrazy bez menedżerów pakietów, użytkownik nie-root, Trivy bez High/Critical (F4–F7) |

## Ryzyka otwarte
- Podpis kodu (Authenticode) — B-05.
- Filtr rodzinny działa na hostach, nie na kategoriach treści (ADR-0028).
- Zasady organizacji i rodzica z Nexusa działają w przeglądarce (ADR-0048), ale Nexus wydaje je
  dopiero od etapu E5 — do tego czasu profile firmowe zarządza się politykami platformy.
- Logowanie do konta Nexus przerywa service worker aplikacji Nexus (`/oauth/` poza `denylist`) — B-13,
  poprawka po stronie Nexusa.
- Pełny przegląd ASVS 5.0 L2 i CodeQL — F10 (w toku); ZAP portali: 0 FAIL (`asvs-l2.md`).

## Przegląd powierzchni wejścia z 10–11.10.2026 (czytaniem, bez uruchomień)
| Powierzchnia | Wejście | Ograniczenia w kodzie | Ocena |
|---|---|---|---|
| Pobranie dokumentu aktywnej karty (`getActivePageFile`, ADR-0054) | panel asystenta, tylko na prośbę użytkownika | tylko aktywna karta z `http(s)` i typem PDF, limit 20 MiB, własne poświadczenia karty (`chrome_nexus_bridge_delegate.cc:215-260`), nazwa pliku przez `safeFileName` (`document-attachments.ts:34-37`) | drugie żądanie GET do adresu, który karta już pobrała; adresy jednorazowe zwrócą błąd „nie można odczytać” zamiast danych; bez nowych uprawnień |
| Odnośnik `nexus://nexus-newtab/?open=<adres>` przy uruchomieniu (łatka 045) | system przekazuje adres przeglądarce | tylko ta strona i jeden parametr `open`, adres `http(s)`, bez fragmentu (`045-pages.patch:50-103`); otwarcie przez most tylko dla `http(s)` (`nexus_bridge_handler.cc:279-288`) | otwiera zwykłą stronę w karcie; strony `chrome://` pozostają odrzucone |
| Wyjątek „Przejdź mimo to” strony ostrzeżenia | przycisk na stronie ostrzeżenia | host w profilu do zamknięcia profilu (`nexus_protection.cc` `AllowHost`), adres `http(s)`, okrojony most (`NexusBridgeScope::kThemeOnly`) | wyjątek obejmuje cały host, nie adres (zgodnie z ADR-0044, ochrona na poziomie hosta) |
| Odbiornik back-channel logout w Sync (ADR-0063) | `POST /oauth2/backchannel-logout` | podpis JWKS Home, `typ`, `iss`, `aud`, `events`, brak `nonce`, jednorazowość `jti`, limit 60 żądań na minutę | wejście publiczne, ale bez ważnego tokenu Home nic nie robi |
