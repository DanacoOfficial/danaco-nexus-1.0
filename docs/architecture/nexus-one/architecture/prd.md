<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/prd.md -->
<!-- Responsibility:   Documents prd.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wymagania produktu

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
| **Tytuł** | Wymagania produktu |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | właściciel produktu · deweloper · projektant · tester |
| **Przeznaczenie** | Ustala cel, użytkowników, wymagania funkcjonalne i niefunkcjonalne, zakres wersji 1.0, metryki sukcesu i pytania otwarte do właściciela dla przeglądarki Nexus One. |
| **Zakres** | cel, persony, wymagania przeglądarki, konta, Sync, plików i asystenta, widoki WebUI, wymagania niefunkcjonalne, platformy, poza zakresem wersji 1.0, metryki, pytania otwarte |
| **Poza zakresem** | stan wykonania wymagań — [Stan weryfikacji](../validation/gates.md); architektura — [Architektura techniczna](technical-architecture.md); wymagania usług Nexusa i Nexus Home — ich repozytoria |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Architektura techniczna](technical-architecture.md) · [Doświadczenie użytkownika](ux.md) · [Widoki WebUI](pages-webui.md) · [Stan weryfikacji](../validation/gates.md) · [Rejestr decyzji](../../../adr/nexus-one/decisions.md) |
| **Źródła normatywne** | [Rejestr decyzji](../../../adr/nexus-one/decisions.md) · decyzje właściciela w planie ukończenia (repozytorium główne) · kod w `apps/nexus-one-browser/`, `services/nexus-one-sync/`, `services/nexus-one-update-server/`, `tools/nexus-one-stack/` |
| **Zasada nadrzędna** | Wymagania nie są zmieniane bez właściciela; stan wykonania opisuje [Stan weryfikacji](../validation/gates.md), a nie ten dokument. |

---

## Spis treści

1. [Cel produktu](#1-cel-produktu)
2. [Użytkownicy](#2-użytkownicy)
3. [Wymagania funkcjonalne](#3-wymagania-funkcjonalne)
   - [3.1 Przeglądarka](#31-przeglądarka)
   - [3.2 Konto](#32-konto)
   - [3.3 Sync](#33-sync)
   - [3.4 Pliki](#34-pliki)
   - [3.5 Asystent](#35-asystent)
   - [3.6 Widoki WebUI](#36-widoki-webui)
4. [Wymagania niefunkcjonalne](#4-wymagania-niefunkcjonalne)
5. [Zakres wersji 1.0 i poza nim](#5-zakres-wersji-10-i-poza-nim)
6. [Metryki sukcesu](#6-metryki-sukcesu)
7. [Wymagania wobec zespołów Nexusa i Nexus Home](#7-wymagania-wobec-zespołów-nexusa-i-nexus-home)
8. [Pytania otwarte do właściciela](#8-pytania-otwarte-do-właściciela)

---

## 1. Cel produktu

Nexus One to przeglądarka oparta na Chromium, wchodząca w skład pakietu aplikacji Danaco Nexus: jedno konto Nexus Home, ten sam asystent i te same pliki co w aplikacji Nexus, synchronizacja zakładek, haseł i historii
szyfrowana end-to-end tam, gdzie dotyczy danych wrażliwych, oraz prywatność jako cecha domyślna (bez kluczy i usług Google poza sklepem z rozszerzeniami i listą unieważnionych certyfikatów). Pozycjonowanie: funkcjonalnie
porównywalna z Microsoft Edge, bez zależności od usług Google i Microsoft.

Zmiany od pierwotnej wersji wymagań, wynikające z decyzji właściciela:

| Zmiana | Skutek | Opis decyzji |
|---|---|---|
| Nexus One należy do pakietu Danaco Nexus | konto, asystent i pliki to usługi Nexusa i Nexus Home; tryb lokalny asystenta zastąpiły rozmowy incognito | [Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md) |
| Konta wyłącznie w Nexus Home | rejestracja zawsze w Home i tworzy konto z adresem `@nexus.mail.pl` (konto, skrzynka e-mail i konto przeglądarki); plany i płatności tylko w Home | [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md), [Konto przeglądarki to konto Nexus Home](../../../adr/nexus-one/0072-browser-account-is-the-home-account.md) |
| Usunięcie konta | konto i wszystkie dane (także dziennik audytowy) znikają natychmiast; brak opłaty: dane 30 dni, potem usunięte, a konto zostaje na planie bezpłatnym | [Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md), [Brak opłaty subskrypcji a dane Sync](../../../adr/nexus-one/0071-lapse-of-payment-and-sync-data.md) |
| Profile służbowe i rodzinne | zasady z konta Nexus jako zasady Chromium | [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md), [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../../../adr/nexus-one/0059-families-and-organisations-in-nexus.md) |
| Kontrola czasu dziecka | okno godzin dostępu w filtrze nawigacji | [Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md) |
| Platformy | Windows, Linux, macOS i Android; Linux jako `.deb` i `.rpm` z repozytoriów, bez AppImage | [Decyzje właściciela z 30.09.2026](../../../adr/nexus-one/0040-owner-decisions.md), [Brak formatu AppImage](../../../adr/nexus-one/0052-no-appimage.md) |
| Silnik | Chromium 157 | [Raport konfliktów Chromium 157.0.8103.78](../../../runbooks/nexus-one/chromium-releases/chromium-157.0.8103.78-conflicts.md) |

---

## 2. Użytkownicy

| Persona | Potrzeby | Profil przeglądarki |
|---|---|---|
| Użytkownik prywatny | szybka przeglądarka, synchronizacja między urządzeniami, hasła, asystent | osobisty |
| Pracownik firmy | logowanie jednokrotne przez konto Nexus, zasady zarządzane, rozdzielenie danych służbowych, zgodność z RODO | służbowy |
| Rodzic | ochrona rodzicielska, filtrowanie treści, kontrola czasu (godziny dostępu) | rodzinny (profil dziecka nadzorowany) |
| Administrator IT | zasady (GPO i ADMX, plist, JSON), wdrożenie MSI, kontrola aktualizacji | |
| Użytkownik dbający o prywatność | brak telemetrii, szyfrowanie end-to-end, rozmowy incognito | dowolny |

---

## 3. Wymagania funkcjonalne

### 3.1 Przeglądarka

| Wymaganie | Kryterium akceptacji |
|---|---|
| Marka Nexus One: nazwa, ikony, schemat `nexus://`, „O programie”, agent użytkownika zgodny z Chromium | `nexus://version` pokazuje „Nexus One” i wersję Chromium; agent użytkownika nie zawiera marki Nexus |
| Profile: osobisty, służbowy (zasady, logowanie jednokrotne), rodzinny (nadzór) | każdy profil ma osobny katalog danych, rozszerzenia, ustawienia i konto Sync |
| Panel boczny z modułami: asystent, Zakładki, Historia, Kolekcje, Notatki, Cloud; zmiana szerokości, przypinanie, skróty | skrót `Ctrl+Shift+.` przełącza panel boczny; szerokość zapamiętana na profil |
| Przestrzenie robocze: grupy kart, projekty, zapis i odtwarzanie, synchronizacja | zapisana przestrzeń robocza odtwarza karty na innym urządzeniu |
| Rozszerzenia Manifest V3 ze sklepu Chrome Web Store, na profil | test przeglądarkowy instalacji rozszerzenia |
| Menedżer haseł z synchronizacją end-to-end i kluczami dostępu | hasło zapisane na urządzeniu A jest dostępne na B; serwer ma tylko szyfrogram |
| Automatyczne aktualizacje (Windows: aktualizator, Linux: repozytoria apt i dnf), kanały stabilny, beta i dev, aktualizacje różnicowe, wycofanie | aktualizator pobiera i instaluje wersję wskazaną przez serwer |
| Strony WebUI: 17 widoków ([Widoki WebUI](pages-webui.md)) | opisane w [Widoki WebUI](pages-webui.md) |
| Brak kluczy i usług Google poza sklepem z rozszerzeniami i listą unieważnionych certyfikatów | test sieciowy przy starcie bez żądań do `*.googleapis.com` poza jawnymi wyjątkami ([Brak kluczy Google API i usług Google](../../../adr/nexus-one/0010-no-google-services.md)) |
| Motywy: jasny, ciemny, AMOLED, Północ | przełączenie w ustawieniach zmienia ramę i strony WebUI |
| Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń; Google Safe Browsing jako wybór użytkownika po dostarczeniu klucza | blokada hosta z listy stroną ostrzeżenia ([Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](../../../adr/nexus-one/0044-protection-open-threat-lists.md)) |
| Godziny dostępu dziecka: poza oknem ustawionym przez rodzica nawigacje są anulowane, a strona blokady podaje godzinę otwarcia | test przeglądarkowy filtra z podstawionym zegarem ([Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md)) |

### 3.2 Konto

Konto prowadzi Nexus Home; Nexus One zachowuje fasadę Gaia, wymianę tokenu i Sync.

| Wymaganie | Kryterium akceptacji |
|---|---|
| Rejestracja tylko w Nexus Home; przeglądarka pokazuje „Załóż konto” | przycisk otwiera `<wystawca>/create-account` |
| Logowanie kontem Nexus Home przez OIDC (klient publiczny, PKCE S256, `nonce`) | test przeglądarkowy przepływu na lokalnym wystawcy |
| Dostęp wszystkich aktywnych kont do Nexusa, Nexus One i Nexus Mail; w przeglądarce działają tylko aktywne plany płatne (próbne i gość dostają kod 402) | konto bez planu widzi „Bez planu”, a API Nexusa odpowiada 402 |
| Urządzenia i sesje przeglądarki | sesje wygasają po 30 dniach bezczynności i 180 dniach łącznie; unieważnienie sesji kończy token odświeżania |
| Usunięcie konta w Home usuwa konto Nexus One z danymi natychmiast | kasowanie kaskadowe sprawdzone testem integracyjnym |
| Limity żądań i blokada po nieudanych próbach (po stronie Home) | po stronie Nexus Home |

### 3.3 Sync

| Wymaganie | Kryterium akceptacji |
|---|---|
| Typy: zakładki, hasła, historia, ustawienia, kolekcje, przestrzenie robocze, otwarte karty, rozszerzenia | zmiana na urządzeniu A widoczna na B |
| Rozwiązywanie konfliktów zgodne z semantyką protokołu Chromium Sync | `CONFLICT` i ponowne pobranie po stronie klienta |
| Szyfrowanie end-to-end haseł i danych wrażliwych; opcjonalnie wszystkich typów (hasło synchronizacji) | serwer odrzuca typy wrażliwe w postaci jawnej |
| Wyczyszczenie danych Sync z przeglądarki i z panelu konta w Nexus Home | punkty `DELETE /v1/me/sync` i `DELETE /internal/accounts/{sub}/sync` |

### 3.4 Pliki

Pliki przechowuje API Nexusa; przeglądarka jest jego klientem.

| Wymaganie | Kryterium akceptacji |
|---|---|
| Panel plików: przeglądanie, wysyłanie, edycja plików tekstowych, wersje, kosz, ulubione, udostępnianie linkiem z prawem edycji, hasłem i datą wygaśnięcia | testy WebUI i test dymny na stagingu |
| Zapis pobrań do plików Nexusa | „Zapisz w Cloud” dla ostatnich pobrań, limit 64 MB na plik przez mostek |
| Kopia profilu: eksport szyfrowany hasłem użytkownika (PBKDF2-HMAC-SHA256 i AES-256-GCM, hasło co najmniej 12 znaków) i import z przywracaniem ustawień, interfejs w ustawieniach Nexus | plik `nexus-one-backup-<data>.json` w wersji 2; testy `profile-backup.test.ts` i `backup-section.test.ts` ([Kopia profilu: stan i warianty](../../../adr/nexus-one/0055-profile-backup-options.md)) |

### 3.5 Asystent

Asystent to rozmowy Nexusa ([Asystent w przeglądarce](../../../adr/nexus-one/0054-assistant-models-documents-plan.md)).

| Wymaganie | Kryterium akceptacji |
|---|---|
| Czat ze strumieniowaniem (SSE), Markdown, historia wspólna z aplikacją Nexus | rozmowa widoczna w obu aplikacjach |
| Podsumowanie bieżącej strony i otwartych kart, analiza PDF i dokumentów jako pliki, notatki do Kolekcji | akcje w panelu asystenta |
| Treść strony wysyłana tylko na jawne żądanie użytkownika; rozmowy incognito nie zapisują się w historii Nexusa | okno incognito zawsze używa rozmowy incognito |
| Asystent działa wyłącznie przez asystenta Nexusa: wybór modelu, klucze dostawców i tryb lokalny nie istnieją w przeglądarce; wszędzie ten sam Nexus z pełnym kontekstem, a pamięć osoby jest izolowana dla jej konta | każde żądanie z tokenem konta Nexus Home, brak własnej tożsamości i pamięci w przeglądarce ([Asystent w przeglądarce](../../../adr/nexus-one/0054-assistant-models-documents-plan.md)) |

### 3.6 Widoki WebUI

17 widoków ([Widoki WebUI](pages-webui.md)): własne strony dla funkcji Nexus (powitanie, nowa karta, ustawienia Nexus, asystent, pliki, kolekcje, notatki, historia, ostrzeżenie ochrony, godziny dostępu) i strony
Chromium z motywem (pobrania, hasła, zakładki, rozszerzenia, historia), które wystarczają jako widoki. Każdy widok: cztery motywy, klawiatura, ARIA, stany pusty, ładowania i błędu, lokalizacja polska i angielska.

---

## 4. Wymagania niefunkcjonalne

| Obszar | Wymaganie | Pomiar |
|---|---|---|
| Wydajność | zimny start poniżej 2 s; nowa karta poniżej 300 ms; pamięć niższa niż w Edge w scenariuszu referencyjnym | [Wydajność](../../../../apps/nexus-one-browser/docs/performance.md) |
| Dostępność | WCAG 2.2 AA we wszystkich widokach i motywach | axe bez naruszeń poważnych i krytycznych; test kontrastu tokenów |
| Bezpieczeństwo | OWASP ASVS 5.0 poziom 2; zero ustaleń wysokich i krytycznych w skanach | [OWASP ASVS 5.0 poziom 2](../security/asvs-l2.md) |
| Prywatność | RODO: minimalizacja, eksport (w Nexus Home) i usunięcie; brak telemetrii domyślnie | [Brak kluczy Google API i usług Google](../../../adr/nexus-one/0010-no-google-services.md) |
| Dostępność usług | dostępność 99,9% miesięcznie dla fasady konta i Sync | sondy platformy i alarmy |
| Lokalizacja | polski i angielski (GRIT w przeglądarce) | testy interfejsu |
| Platformy | pierwsze wydanie: Windows x64 (instalator, MSI, aktualizator) i Android; później: Linux x64 i arm64 (`.deb` i `.rpm` z repozytoriów, `.tar.xz`), Windows ARM64, macOS x64 i arm64 ([Platformy i formaty pierwszego wydania](../../../adr/nexus-one/0057-first-release-platforms.md)) | [Stan weryfikacji](../validation/gates.md) |

---

## 5. Zakres wersji 1.0 i poza nim

W zakresie: wszystko z rozdziałów „Wymagania funkcjonalne” i „Wymagania niefunkcjonalne”. Poza zakresem wersji 1.0: iOS, własne listy Safe Browsing, własna wyszukiwarka, powiadomienia push (wymagają FCM), DRM do czasu uzyskania licencji
([Widevine i kodeki własnościowe wyłączone domyślnie](../../../adr/nexus-one/0014-proprietary-codecs-widevine.md)), dzienny limit czasu dziecka. Poza pierwszym wydaniem (ale w zakresie wersji 1.0): Linux, Windows ARM64 i macOS.

---

## 6. Metryki sukcesu

| Metryka | Cel po 6 miesiącach |
|---|---|
| Odsetek sesji bez awarii | co najmniej 99,5% |
| Czas od wydania stabilnego Chromium do wydania Nexus | najwyżej 7 dni; poprawki bezpieczeństwa najwyżej 48 godzin ([Procedura przejścia na nową wersję Chromium](../../../adr/nexus-one/0058-chromium-update-procedure.md)) |

---

## 7. Wymagania wobec zespołów Nexusa i Nexus Home

| Wymaganie | Zakres |
|---|---|
| Pole `access_windows` w odpowiedzi `zasady-profilu` dla dziecka i edytor godzin w panelu rodzica | Nexus i Nexus Home ([Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md)) |
| Nadawca back-channel logout dla klientów Nexus One | Nexus Home ([Odbiorca wylogowania jednokrotnego w Sync](../../../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)) |
| Strona pobierania bez AppImage | Nexus Home ([Brak formatu AppImage](../../../adr/nexus-one/0052-no-appimage.md)) |
| Poprawka service workera przy `/oauth/` | Nexus ([Service worker aplikacji Nexus](../integration/nexus-service-worker-oauth.md)) |

---

## 8. Pytania otwarte do właściciela

| Pytanie | Opis | Stan |
|---|---|---|
| Akcje przenikania | które z akcji poczty, badań i szybkich akcji dodać do panelu asystenta ([Przenikanie Nexus One i Nexusa](../integration/crossfade-app.md)) | **[DO DECYZJI OPERATORA]** |

Rozstrzygnięte przez właściciela 12.10.2026:

| Pytanie | Rozstrzygnięcie |
|---|---|
| Strony Chromium jako widoki | strony Chromium z motywem (pobrania, hasła, zakładki, rozszerzenia, historia) wystarczają jako widoki; własnych odpowiedników nie będzie ([Widoki WebUI](pages-webui.md)) |
| Wybór modelu asystenta | asystent wyłącznie przez asystenta Nexusa, bez wyboru modelu, kluczy dostawców i trybu lokalnego; wszędzie ten sam Nexus z pełnym kontekstem, pamięć izolowana dla użytkownika ([Asystent w przeglądarce](../../../adr/nexus-one/0054-assistant-models-documents-plan.md)) |
| Kopia profilu | eksport szyfrowany hasłem użytkownika i import z przywracaniem ustawień ([Kopia profilu: stan i warianty](../../../adr/nexus-one/0055-profile-backup-options.md)) |
| Platformy pierwszego wydania | Windows x64 i Android; Linux, ARM64 i macOS później ([Platformy i formaty pierwszego wydania](../../../adr/nexus-one/0057-first-release-platforms.md)) |

---

*Koniec dokumentu. Wymagania produktu — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
