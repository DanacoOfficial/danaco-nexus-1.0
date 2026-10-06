# Rozdział witryny i aplikacji Danaco Nexus — plan

| | |
|---|---|
| **Produkt** | Rodzina Danaco Nexus — witryna `danaco-nexus.pl` i aplikacja Nexus |
| **Rodzaj** | Plan wdrożenia (W7 planu przeprowadzki, rozszerzony o rozdział repozytoriów) |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Status** | Do realizacji |
| **Data** | 2026-09-28 |

**Decyzja właściciela (28.09.2026):** aplikacja i witryna internetowa to osobne produkty i osobne
repozytoria git. Witryna przedstawia całą rodzinę produktów Nexus (Nexus, Nexus Mail, przeglądarka
i kolejne), więc nie może być częścią jednej aplikacji.

## 1. Stan dzisiejszy

Jedno repozytorium `DanacoGroup/danaco-nexus`. Witrynę renderuje interfejs aplikacji:

| Część | Gdzie jest dziś |
|---|---|
| Strona główna (13 sekcji, scena aplikacji, tła) | `frontend/src/landing/` (trasa `/`) |
| Strony portalu: główna, oferta, funkcje, narzędzia, zastosowania, cennik, kontakt, szukaj, blog, wiedza, dokumentacja, strony `/s`, prywatność, regulamin, cookies | `frontend/src/portal/` (trasy `/portal/*`, `trasy.ts`), treści prawne `tresc-prawna.ts` |
| Konto klienta, panel, administracja treści | `frontend/src/portal/` (konto, panel, admin) |
| SEO (znaczniki, dane strukturalne) | `frontend/src/seo.ts`, `frontend/src/portal/seo.ts`, `backend/nexus/api/app.py` |
| API portalu | `backend/nexus/api/modules/portal.py`: `/api/portal` (publiczne), `/api/portal/konto`, `/api/portal/admin`, kanały RSS/Atom |
| Logika portalu | `backend/nexus/portal/` (konta, treść, kanały, materiały, poczta portalu, ustawienia) |

Poza gitem (pakiety marki na ns341156, `/danaco-projects/danaco-nexus-1.0/nexus/kod/`): `landing/` 395 MB (w tym
prototyp statyczny `landing/strona`, makiety, tła WebGL, ekran ładowania), `logo/`, `branding/`,
`motion/`, `promocja/` 3,2 GB, `design-system/`, `prezentacja/`, `product/`, `ui-kit/`. Aplikacja
korzysta z części z nich (ekran ładowania, logo, tokeny).

## 2. Stan docelowy

| Repozytorium | Zawartość | Adresy |
|---|---|---|
| `DanacoGroup/danaco-nexus` — aplikacja Nexus | backend, interfejs aplikacji, klienci Windows i Android, rozszerzenie; konta klientów (rejestracja, logowanie, reset, potwierdzenie, usunięcie), panel treści i API treści dla witryny, formularz kontaktowy (API), płatności | `app.danaco-nexus.pl`, podgląd `test-app.danaco-nexus.pl` |
| `DanacoGroup/danaco-nexus-witryna` — witryna rodziny | strona główna rodziny, strony produktów, cennik, kontakt, treści prawne, blog/wiedza/dokumentacja (z eksportu treści), SEO (sitemap, Atom, robots, dane strukturalne), zasoby zoptymalizowane pod WWW, skrypty wydań | `danaco-nexus.pl`, `www`, podgląd `test.danaco-nexus.pl` |
| Pakiety marki (do decyzji) | logo, branding, motion, promocja — wspólne dla rodziny; dziś poza gitem | — |

Kolejne produkty rodziny dostają własne repozytoria; witryna ma dla nich strony produktów.

## 3. Etapy

1. **Repozytorium witryny i szkielet.** Generator statyczny (wybór spośród programów serwera),
   prototyp `landing/strona` jako baza wyglądu, treści prawne przeniesione z `tresc-prawna.ts`,
   eksport treści portalu z aplikacji (`portal_content` → JSON, polecenie `nexus-cli`) i budowa blogu,
   wiedzy i dokumentacji; sitemap, Atom, robots, dane strukturalne. Adresy blogu, wiedzy i
   dokumentacji zachowane albo przekierowane 301.
2. **Wydania witryny na ns341156.** `/danaco-projects/danaco-nexus-1.0/nexus/witryna/{wersje,przedsionek,produkcja/biezaca,
   produkcja/poprzednie}`, skrypty budowy, wypchnięcia i cofnięcia (wzorem `deploy/wydania/`),
   bramka: walidacja HTML, odnośniki, dostępność, Lighthouse; Caddy dla `test.danaco-nexus.pl`.
3. **Aplikacja na `app.danaco-nexus.pl`.** Rekordy DNS i certyfikaty (`app`, `test-app`),
   `NEXUS_PUBLIC_URL`, dwa adresy w `portal/ustawienia.py` (witryna: mapa, kanały, adresy kanoniczne;
   aplikacja: odsyłacze w e-mailach), ciasteczka i logowanie jednokrotne do chmury, przedsionek
   aplikacji z bramką hasła.
4. **Przełączenie domeny.** Caddy na `danaco-nexus.pl` podaje witrynę statyczną; ścieżki aplikacji
   (`/api/*`, `/zaloguj*`, `/czat*`, `/c/*`, `/m/*`, `/pobierz/*`, `/share-target`, `/portal/konto*`,
   `/wyprobuj*`) przekazuje do aplikacji albo przekierowuje 308 na `app.`; `/api/*` i `/api/pulpit/ws`
   przez `reverse_proxy` do czasu aktualizacji klientów (nagłówek Authorization ginie przy
   przekierowaniu); PWA na starym pochodzeniu — worker czyszczący.
5. **Klienci.** Desktop (`serverUrl`), Android (`capacitor.config.json`, `build.gradle`, manifest),
   rozszerzenie (zapisany adres), nowe wydania.
6. **Sprzątanie aplikacji.** Po przełączeniu z repozytorium aplikacji znikają `frontend/src/landing/`,
   publiczne strony portalu i ich SEO; zostają konto i panel.

Decyzje otwarte: strony klientów `/s/*` (witryna czy `app.`), iPhone, repozytorium pakietów marki.

## 4. Ryzyka

- Klienci z zapisanym adresem `danaco-nexus.pl` — przejście przez `reverse_proxy`, nie przekierowanie.
- Pozycje w wyszukiwarkach — te same ścieżki treści albo przekierowania 301, mapa witryny od pierwszego dnia.
- Ciasteczka i logowanie do chmury między pochodzeniami — test na przedsionku przed przełączeniem.
