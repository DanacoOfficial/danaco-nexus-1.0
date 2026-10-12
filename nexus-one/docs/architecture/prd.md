# Product Requirements Document — Nexus One

| Pole | Wartość |
|---|---|
| Wersja dokumentu | 1.0 |
| Data | 2026-09-29 |
| Właściciel | Nexus One Product |
| Zakres | Nexus One Browser, Nexus Account (z Sync), Nexus Cloud, asystent AI („Asystent Nexus”; nazwa „Nexus Copilot” wypadła, ADR-0043), Nexus Design System, Nexus Infra |

> **Zmiany od 2026-10-01 (decyzje właściciela):** Nexus One należy do pakietu Danaco Nexus —
> jedno konto, ten sam asystent („Asystent Nexus”, historia wspólna z aplikacją Nexus) i ta sama
> chmura plików (ADR-0041, ADR-0043). Tryb lokalny AI zastępują rozmowy incognito (bez zapisu
> w historii Nexusa). Wymagania udostępniania plików obejmują linki zewnętrzne z prawem edycji
> (jak OneDrive) i edycję plików bezpośrednio w chmurze (ADR-0047). Profile firmowe i rodzinne
> dostają zasady od konta Nexus (ADR-0048). Platformy pierwszego wydania: Windows, Linux, macOS,
> Android (ADR-0040). Poniższe wymagania czytać z tymi zmianami.
>
> **Nota z 11.10.2026 (treść wymagań bez zmian; zmiana PRD wymaga właściciela):**
> - Konta (§3.2, AC-01…AC-10) prowadzi Nexus Home, plany i płatności tylko Home (ADR-0051, pozycje rejestru 19, 20).
>   Nexus One zachowuje fasadę Gaia, wymianę tokenu i Sync.
> - Rejestracja (AC-01) jest zawsze w Nexus Home i tworzy konto z adresem `@nexus.mail.pl` (konto, skrzynka e-mail i konto
>   przeglądarki; ADR-0072). Usunięcie konta (AC-09) kasuje konto i wszystkie dane natychmiast, także dziennik audytowy,
>   bez karencji 14 dni z tabeli poniżej (decyzja właściciela z 12.10.2026, ADR-0070). Brak opłaty: dane 30 dni, potem
>   usunięte, a konto zostaje na planie bezpłatnym (ADR-0071).
> - Pliki (§3.4, CL-01…CL-08) to API plików Nexusa (ADR-0041); usługa `nexus-cloud` jest wycofana. Kopia profilu
>   (CL-05, CL-09) czeka na pytanie P-K3 (ADR-0055).
> - Asystent (§3.5): rozmowy Nexusa (ADR-0043); AI-01, AI-02, AI-06 wykonuje Nexus, a tryb lokalny z AI-05 zastąpiły
>   rozmowy incognito; pytanie P-K2 (§7.2, ADR-0054).
> - Platformy (§4): Android należy do pierwszego wydania (ADR-0040 pkt 5), mimo §5; AppImage wykreślony (ADR-0052,
>   decyzja właściciela 12.10.2026), ARM czeka na decyzję (ADR-0057); przejście na Chromium 156 w ADR-0073.
> - Persona Rodzic: filtr z zasad Chromium od Nexusa (ADR-0059); kontrola czasu jako okno godzin dostępu w filtrze nawigacji (ADR-0060, decyzja 12.10.2026; po stronie Nexusa czeka na pole `access_windows`).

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
| Platformy | Windows x64/ARM64, macOS x64/arm64, Linux x64 (deb, rpm z repozytoriów z aktualizacjami; bez AppImage, decyzja właściciela 12.10.2026, ADR-0052) | F8, F12 |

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

## 7. Stan wykonania wymagań widoków i asystenta (11.10.2026, do decyzji właściciela)

Wymagania powyżej nie są zmieniane bez właściciela. Poniżej stan z kodu i pytania.

### 7.1. Widoki WebUI (§3.6, BR-08)
| Widok | Stan | Opis |
|---|---|---|
| Start, New Tab, Settings, Asystent, Cloud, Collections, Workspaces, History, notatki | własne strony WebUI w 4 motywach, pl i en | wzorzec: `docs/design/wzorzec-nowa-karta.md`, zrzuty: `docs/design/zrzuty-2026-10/` |
| Home | = New Tab (`homepage_is_newtabpage`) | bez własnej strony |
| Profile | wybór profilu Chromium + rodzaj profilu na stronie powitalnej i w ustawieniach | upstream + `nexus-welcome` |
| Accounts | portal `my.<domena>` nie istnieje (ADR-0051): konto prowadzi Nexus Home, strona ustawień linkuje do `/portal/konto` | wpis w `f9-webui-plan.md` poprawiony |
| Downloads, Password Manager, Bookmarks, Extensions | strony upstream Chromium (`chrome://downloads`, `chrome://password-manager`, `chrome://bookmarks`, `chrome://extensions`) | motyw tylko przez mikser kolorów (łatka 050) |

Pytanie P-K1 do właściciela: czy strony upstream z motywem wystarczą jako „własne widoki” (BR-08)? Jeśli tak, §3.6
zmienia się na „widoki Nexus: 8 własnych stron; pozostałe upstream z motywem”. Jeśli nie, potrzebny jest projekt własnych
stron Downloads, Password Manager, Bookmarks i Extensions (duży zakres: to dojrzałe strony Chromium z testami i polityką).
Do czasu decyzji nie sprawdzono wyglądu stron upstream w AMOLED i Północ: wymaga zbudowanej przeglądarki (mikser
kolorów definiuje `ui/color/nexus_color_mixer.cc`, testy `nexus_color_mixer_unittest.cc`).

### 7.2. Asystent (§3.5)
ADR-0043 zastąpił bramę modeli rozmowami Nexusa: przeglądarka nie ma wyboru modelu, własnych kluczy ani trybu
lokalnego. Wiersze AI-01, AI-02, AI-05 (tryb lokalny) i AI-06 (fallback) opisują więc to, co robi Nexus, nie
przeglądarka. Nexus nie udostępnia wyboru modelu w API: `POST /api/conversations/{id}/messages` przyjmuje tekst,
`file_ids`, `voice` i `kontekst_strony` (`backend/nexus/api/conversations.py`, `SendMessage`). Szczegóły: ADR-0054.
Pytanie P-K2: potwierdzić, że AI-01, AI-02 i tryb lokalny z AI-05 wypadają z PRD przeglądarki.

### 7.3. Kopia profilu (CL-05, CL-09)
Stan i warianty: ADR-0055. Pytanie P-K3 tamże.
