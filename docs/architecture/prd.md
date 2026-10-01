# Product Requirements Document — Nexus One

| Pole | Wartość |
|---|---|
| Wersja dokumentu | 1.0 |
| Data | 2026-09-29 |
| Właściciel | Nexus One Product |
| Zakres | Nexus One Browser, Nexus Account (z Sync), Nexus Cloud, asystent AI (marka „Nexus Copilot”), Nexus Design System, Nexus Infra |

> **Zmiany od 2026-10-01 (decyzje właściciela):** Nexus One należy do pakietu Danaco Nexus —
> jedno konto, ten sam asystent („Asystent Nexus”, historia wspólna z aplikacją Nexus) i ta sama
> chmura plików (ADR-0041, ADR-0043). Tryb lokalny AI zastępują rozmowy incognito (bez zapisu
> w historii Nexusa). Wymagania udostępniania plików obejmują linki zewnętrzne z prawem edycji
> (jak OneDrive) i edycję plików bezpośrednio w chmurze (ADR-0047). Profile firmowe i rodzinne
> dostają zasady od konta Nexus (ADR-0048). Platformy pierwszego wydania: Windows, Linux, macOS,
> Android (ADR-0040). Poniższe wymagania czytać z tymi zmianami.

## 1. Cel produktu

Nexus One to przeglądarka oparta na Chromium z własnym ekosystemem usług: kontem, synchronizacją
szyfrowaną end-to-end, przestrzenią plików i asystentem AI z wyborem dostawcy modeli, w tym lokalnego.
Pozycjonowanie: funkcjonalnie porównywalna z Microsoft Edge, bez zależności od usług Google i Microsoft,
z prywatnością jako cechą domyślną.

## 2. Użytkownicy

| Persona | Potrzeby | Profil przeglądarki |
|---|---|---|
| Użytkownik prywatny | szybka przeglądarka, synchronizacja między urządzeniami, hasła, asystent AI | prywatny |
| Pracownik firmy | SSO, polityki zarządzane, rozdzielenie danych służbowych, zgodność z RODO | biznesowy |
| Rodzic | ochrona rodzicielska, filtrowanie treści, kontrola czasu | rodzinny (profil dziecka nadzorowany) |
| Administrator IT | polityki (GPO/ADMX, plist, JSON), wdrożenie MSI/PKG, kontrola aktualizacji | — |
| Użytkownik dbający o prywatność | tryb lokalny AI, brak telemetrii, szyfrowanie E2E | dowolny |

## 3. Wymagania funkcjonalne

### 3.1. Przeglądarka

| ID | Wymaganie | Priorytet | Kryterium akceptacji |
|---|---|---|---|
| BR-01 | Branding Nexus One: nazwa, ikony, `nexus://`, „O programie”, UA zgodny z Chromium | Must | `nexus://version` pokazuje „Nexus One” i wersję Chromium; UA nie zawiera marki Nexus |
| BR-02 | Profile: prywatny, biznesowy (polityki, SSO), rodzinny (nadzór) | Must | każdy profil ma osobny katalog danych, rozszerzenia, ustawienia i konto sync |
| BR-03 | Sidebar z modułami: asystent, Zakładki, Historia, Kolekcje, Notatki, Cloud; zmiana szerokości, przypinanie, skróty | Must | skrót `Ctrl+Shift+.` przełącza sidebar; szerokość zapamiętana per profil |
| BR-04 | Workspaces: grupy kart, projekty, zapis/odtwarzanie, synchronizacja | Must | zapisany workspace odtwarza karty i grupy na innym urządzeniu |
| BR-05 | Rozszerzenia MV3 z Chrome Web Store, per profil | Must | test E2E instalacji rozszerzenia |
| BR-06 | Menedżer haseł z synchronizacją E2E i passkeys | Must | hasło zapisane na urządzeniu A dostępne na B; serwer ma tylko szyfrogram |
| BR-07 | Automatyczne aktualizacje: Stable/Beta/Dev, różnicowe, rollback | Must | updater pobiera i instaluje wersję wskazaną przez serwer |
| BR-08 | Strony WebUI (15 widoków, rozdz. 3.5) | Must | patrz F9 |
| BR-09 | Brak kluczy i usług Google (poza CWS i CRLSet) | Must | ADR-0010; test sieciowy przy starcie bez żądań do `*.googleapis.com` poza jawnymi wyjątkami |
| BR-10 | Motywy: Light, Dark, AMOLED, Midnight | Must | przełączenie w ustawieniach zmienia ramę i WebUI |

### 3.2. Nexus Account

| ID | Wymaganie | Priorytet |
|---|---|---|
| AC-01 | Rejestracja e-mail z weryfikacją (link jednorazowy, ważny 24 h) | Must |
| AC-02 | Logowanie hasłem (Argon2id, parametry OWASP: m=19 MiB, t=2, p=1) | Must |
| AC-03 | Logowanie przez OIDC: Google, Microsoft, Apple, GitHub (OAuth 2.1, PKCE) | Must |
| AC-04 | SSO firmowe: OIDC i SAML 2.0 per domena organizacji | Must |
| AC-05 | MFA: TOTP (RFC 6238) z 10 kodami zapasowymi; passkeys (WebAuthn L3) jako drugi składnik i jako logowanie bez hasła | Must |
| AC-06 | Urządzenia i aktywne sesje z unieważnianiem | Must |
| AC-07 | Avatar (upload do Cloud, walidacja typu, przeskalowanie do 512/128/64 px, usunięcie EXIF) | Must |
| AC-08 | Subskrypcje: plany Free/Plus/Pro/Business, limity, dostawca płatności przez interfejs | Must |
| AC-09 | Eksport danych (RODO art. 20) i usunięcie konta (art. 17) z okresem karencji 14 dni | Must |
| AC-10 | Limity żądań, blokada po nieudanych próbach, audyt zdarzeń bezpieczeństwa | Must |

### 3.3. Nexus Sync

| ID | Wymaganie |
|---|---|
| SY-01 | Typy: zakładki, hasła, historia, ustawienia, kolekcje, workspace'y, otwarte karty, rozszerzenia, profile (ustawienia profilu) |
| SY-02 | Rozwiązywanie konfliktów zgodne z semantyką protokołu Chromium Sync |
| SY-03 | Szyfrowanie E2E haseł i danych wrażliwych; opcjonalnie wszystkich typów (hasło synchronizacji) |
| SY-04 | Wyczyszczenie danych sync z poziomu konta i przeglądarki |

### 3.4. Nexus Cloud

| ID | Wymaganie |
|---|---|
| CL-01 | Upload wieloczęściowy i wznawialny (tus 1.0 / multipart S3) do 50 GB na plik |
| CL-02 | Wersjonowanie plików (do 100 wersji lub 30 dni w planie Free) |
| CL-03 | Kosz z automatycznym opróżnianiem po 30 dniach |
| CL-04 | Udostępnianie linkiem: uprawnienia (podgląd/pobieranie/edycja), hasło, data wygaśnięcia |
| CL-05 | Kopie zapasowe danych profilu przeglądarki (szyfrowane kluczem klienta) |
| CL-06 | Limity według subskrypcji (Free 5 GB, Plus 100 GB, Pro 1 TB, Business 1 TB/użytkownik) |
| CL-07 | Skanowanie antywirusowe uploadów (ClamAV), kwarantanna |
| CL-08 | Szyfrowanie at rest (SSE z kluczem per konto, koperta KEK) |
| CL-09 | Integracja z przeglądarką: panel w sidebarze, zapis pobrań do Cloud, backup profilu |

### 3.5. Asystent AI

| ID | Wymaganie |
|---|---|
| AI-01 | Brama modeli: OpenAI, Anthropic, Google Gemini, Ollama, OpenRouter; nowy dostawca = nowy adapter |
| AI-02 | Klucze serwerowe (subskrypcja) i własne klucze użytkownika (zaszyfrowane) |
| AI-03 | Czat ze streamingiem SSE, Markdown, podświetlanie kodu, historia synchronizowana z kontem |
| AI-04 | Podsumowanie bieżącej strony, analiza PDF i dokumentów, tłumaczenie, notatki do Kolekcji |
| AI-05 | Treść strony wysyłana tylko na jawne żądanie; tryb lokalny (Ollama) bez ruchu poza urządzenie |
| AI-06 | Limity, kolejkowanie, timeouty, fallback między modelami |

### 3.6. Widoki WebUI

Start Page, New Tab, Home, Settings, Profile, Accounts, Asystent, Cloud, Downloads, Password Manager,
History, Bookmarks, Collections, Extensions, Workspaces. Każdy: 4 motywy, klawiatura, ARIA, stany
pusty/ładowanie/błąd, lokalizacja pl i en.

## 4. Wymagania niefunkcjonalne

| Obszar | Wymaganie | Pomiar |
|---|---|---|
| Wydajność | zimny start < 2 s; nowa karta < 300 ms; RAM niższy niż Edge w scenariuszu referencyjnym | `docs/performance/` (F11) |
| Dostępność | WCAG 2.2 AA we wszystkich widokach i motywach | axe bez naruszeń serious/critical; test kontrastu tokenów |
| Bezpieczeństwo | OWASP ASVS 5.0 poziom 2; zero ustaleń High/Critical w skanach | F10 |
| Prywatność | RODO: minimalizacja, eksport, usunięcie; brak telemetrii domyślnie | ADR-0010 |
| Dostępność usług | SLO 99,9% miesięcznie dla Account i Sync | Prometheus, alerty (runbook) |
| Skalowalność | bezstanowe usługi, HPA, multi-region jako parametr | ADR-0006 |
| Lokalizacja | pl, en (GRIT w przeglądarce; ICU MessageFormat w portalach) | testy UI |
| Platformy | Windows x64/ARM64, macOS x64/arm64, Linux x64 (deb, rpm, AppImage) | F8, F12 |

## 5. Poza zakresem wersji 1.0

Przeglądarka mobilna (Android/iOS), własne listy Safe Browsing, własna wyszukiwarka, Web Push (wymaga FCM),
DRM do czasu uzyskania licencji (ADR-0014).

## 6. Metryki sukcesu

| Metryka | Cel po 6 miesiącach |
|---|---|
| Odsetek kont z włączonym MFA | ≥ 40% |
| Awaryjność (crash-free sessions) | ≥ 99,5% |
| Czas od wydania Chromium Stable do wydania Nexus | ≤ 7 dni (łatki bezpieczeństwa ≤ 48 h) |
| Odsetek użytkowników asystenta w trybie lokalnym | mierzone lokalnie, bez telemetrii — badanie ankietowe |
