# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: wersja Chromium +
numer wydania Nexus.

## [Unreleased]

### Dodane
- Godziny dostępu dziecka (ADR-0060): pole `access_windows` zasad profilu, filtr nawigacji poza oknem, strona `chrome://access-blocked`.

### Zmienione
- Chromium 154.0.8037.57 -> 156.0.8078.25 (ADR-0073): przypięcie, łatki 010, 040, 045, 050, 070, 140 przeniesione na kontekst
  156, poprawki dryfu API (`SidePanelUI::From`, `WriteBehavior`, enum omnibox). Niepotwierdzone budową.
- `update-chromium.py bump` zapisuje `source` z kontroli wszystkich czterech platform.
- Zasady komputera Windows czytane z `HKLM\Software\Policies\Danaco\NexusOne` zamiast `Software\Policies\Chromium`
  (ADR-0075; migracja w `docs/wdrozenie-firmowe.md`).
- MSI instaluje też Nexus One Updater (`INSTALL_UPDATER=0` pomija); generator zasad zapisuje szablon
  `nexus-one-updater.admx` dla `Software\Policies\Danaco\Update` (ADR-0076).

### Bezpieczeństwo
- Logowanie OIDC: `id_token` po wymianie kodu musi zawierać `nonce` wysłany w żądaniu autoryzacji; bez zgodnego
  `nonce` (lub bez `id_token`) nic nie jest zapisywane i Sync nie jest łączony (NO-021).
- Strona ostrzeżenia ochrony ma okrojony most (tylko `getDarkVariant`) i `connect-src 'self'`; wyjście, przejście
  mimo ostrzeżenia i zgłoszenie błędu obsługuje własny moduł obsługi strony.
- Safe Browsing Google: klucz wchodzi do budowy tylko przez `NEXUS_GOOGLE_API_KEY_FILE` (plik poza repozytorium);
  bez klucza stan „włączone” nie jest nigdy zgłaszany (NO-045, blokada B-03).
- Sync: token odrzucony przez Nexus Home (401 przy odczycie planu) dostaje w Sync 401 `token_revoked`, a nie plan
  „free”; w stosie kontenery konta i Sync mają kontrolę zdrowia.
- Sync przyjmuje back-channel logout Nexus Home (`POST /oauth2/backchannel-logout`, ADR-0063): podpis JWKS Home, `iss`,
  `aud`, `events`, brak `nonce`, jednorazowość po `jti`.
- Polityki łańcucha dostaw pnpm (ADR-0036) także w `webui/`, `update-server/` i `e2e/`; host listy zagrożeń dłuższy niż
  253 znaki odrzucany przed wyrażeniem regularnym.

### Dodane
- Windows: rejestracja przeglądarki w Nexus One Updater (łatki 120 i 180, ADR-0050), skrypty `package-windows.sh`
  (instalator, `NexusOneSetup.exe` z oznaczeniem, sumy) i `sign-windows.sh` (Authenticode, po dostarczeniu
  certyfikatu); publikacja wydań Windows i wykaz pobrań dla strony produktu (`katalog-wydan.py`).
- Nowa karta jak na makiecie: kolekcje z opisem zawartości („strony, notatki”), przestrzenie robocze
  z dopiskiem „zsynchronizowane” przy aktywnym Sync.
- Android: nazwa „Nexus One” i ikony aplikacji (zwykła, adaptacyjna, monochromatyczna).
- Szablony zasad dla administratorów IT generowane z katalogu zasad Nexusa (`scripts/generate-policy-templates.py`):
  ADMX/ADML, `.reg`, profil macOS i JSON; definicja instalatora MSI (`windows-msi/`) i opis wdrożenia
  (`docs/wdrozenie-firmowe.md`, ADR-0061). Zasady dziecka i organizacji z konta Nexus (ADR-0059).
- Znak Nexus One jako ikona kart nowej karty, ustawień Nexus i powitania (makieta).
- Pasek adresu jak na makiecie: „Zapytaj Nexus, szukaj w … albo wpisz adres”; pod podpowiedziami
  każdego wpisanego pytania (nie adresu) wiersz „@nexus – Zapytaj Nexus” (łatka 190, ADR-0049).
- Podpowiedzi nowej karty z makiety: „Podsumuj otwarte karty” i „Porównaj otwarte strony” (treść
  stron otwartych w oknie idzie do asystenta jako dane strony, tylko na to żądanie), „Znajdź plik
  w Cloud”; cztery karty nowej karty w dwóch rzędach po dwie.
- Panel asystenta jak na makiecie: nagłówek ze znakiem, odpowiedzi w kartach z podpisem „Asystent
  Nexus”, pytania w gradientowych dymkach, pole „Napisz do Nexusa…” z przyciskiem wysyłania na dole.
- Zasady profilu z konta Nexus (`/api/nexus-one/zasady-profilu`) jako zasady Chromium profilu,
  „Zarządzany przez” w ustawieniach (ADR-0048); wiersz stanu Sync i Cloud na nowej karcie.
- `@nexus <pytanie>` w pasku adresu pyta asystenta Nexusa (w miejscu `@gemini`, ADR-0049).
- Edycja plików tekstowych Nexus Cloud w panelu, karta „Dziś w kalendarzu”, rozmowy incognito,
  przełącznik Google Safe Browsing (ADR-0047); pakiet `.rpm`.
- Ikony aplikacji z rodziny Danaco Nexus (ADR-0020) i nazwa produktu „Nexus One” (`BRANDING`,
  podmiana w tekstach interfejsu).
- Schemat `nexus://` jako wyświetlana postać stron wewnętrznych (ADR-0011).
- Wbudowana konfiguracja Gaia: logowanie kontem Nexus i synchronizacja z Nexus Sync (ADR-0019).
- Sidebar: Asystent, Cloud, Kolekcje (z Workspaces), Notatki, Historia (własny moduł), Zakładki
  (upstream); `Ctrl+Shift+.` przełącza sidebar (ADR-0026).
- Weryfikacja odpowiedzi serwera aktualizacji kluczem CUP Nexus (tylko host Nexus; CWS bez zmian).
- Logowanie kontem Nexus (OAuth 2.1 + PKCE) i tokeny per usługa dla paneli.
- Motywy z tokenów Nexus Design System, warianty ciemne Dark/AMOLED/Midnight.
- Synchronizacja kolekcji i Workspaces przez prefy Sync (ADR-0027).
- Wpis „Nexus settings” w menu aplikacji otwierający `chrome://nexus-settings`.
- Przełączniki `--nexus-account-origin`, `--nexus-sync-url`, `--nexus-portal-origin`,
  `--nexus-assistant-api`, `--nexus-cloud-api` (ADR-0034; tylko https albo http pętli zwrotnej).
- Rodzaje profili i filtr treści profilu rodzinnego; katalog polityk `/etc/nexus-one/policies`
  (ADR-0028).
- Nexus One Updater: tożsamość i serwer aktualizacji Nexus (`chrome/updater/branding.gni`).
- Strona nowej karty `chrome://nexus-newtab` pod `chrome://newtab` (ADR-0030).
- Strona powitalna przy pierwszym uruchomieniu (konto, rodzaj profilu; ADR-0031) i ustawienia Nexus
  `chrome://nexus-settings`.
- „Zapisz w Cloud” dla pobranych plików i kopia zapasowa danych Nexus profilu do Cloud (ADR-0032).
- Pakiety Linux `.deb` i `.tar.xz` (`scripts/package.sh`).
- Test dostarczania prefów rodzinnych przez Sync (`sync_integration_tests`, ADR-0033), test MV3 + CWS.

### Usunięte
- Własny filtr stron dziecka w przeglądarce (`FamilyNavigationThrottle`, `FamilyFilter`, prefy `nexus.family.*`,
  synchronizacja prefu rodzaju profilu i test `family_prefs_sync_test.cc`); filtr to wyłącznie zasady Chromium z
  Nexusa (ADR-0059). Tryb „tylko wskazane strony” zawiera strony Nexus One (nowa karta, ustawienia, powitanie).

### Poprawione
- Pakiet MSI nie przerywa instalacji na komputerze, na którym przeglądarka jest już zainstalowana (kody wyjścia
  instalatora „nowsza wersja”, naprawa, aktualizacja; ADR-0061).
- Strony WebUI ładują teksty przeglądarki (wcześniej zawsze po angielsku).
- Sekcja Workspaces nie nadpisuje `Element.remove()`.
- Przełączanie sidebara nie zamyka panelu, który dopiero się ładuje.
- Logowanie kontem Nexus zaczyna autoryzację na originie portalu, gdzie jest sesja użytkownika;
  wcześniej niezalogowany użytkownik nie wracał z portalu do przeglądarki (ADR-0023).

### Dodane (cd.)
- `nexus_unittests`, skrypty `export-patches.sh`, `rebrand-strings.py`, `generate-strings.py`.

### Realizacja audytu 11.10.2026 (rejestr N-02, N-04…N-06, N-08, N-22)
- Skróty `Alt+Shift+1…5` otwierają moduły sidebara na Windows i Linuksie (łatka 040, ADR-0038).
- Własne identyfikatory COM i mutexy Nexus One Updater w łatce 080 (ADR-0050); schemat `nexus://` w MSI dla komputera.
- Tytuł strony asystenta „Nexus” zamiast „Nexus Copilot”.
- Test dwóch przeglądarek obejmuje kolekcję, przestrzeń roboczą i historię; raport `update-chromium.py conflicts` ma sekcję o `AccountManagerDelegate` Androida.

### Runda 2 — decyzje właściciela 33–42 (12.10.2026)
- Strona powitalna i ustawienia: przycisk „Załóż konto” otwiera rejestrację w Nexus Home, tekst o koncie z adresem
  `@nexus.mail.pl` (ADR-0072); przeglądarka nie ma własnej rejestracji.
- Sync: usunięcie konta w Home kasuje od razu konto Nexus One ze wszystkimi danymi i dziennikiem audytowym, bez wpisu
  o usunięciu (ADR-0070). Brak opłaty nie usuwa danych Sync, bo plan bezpłatny je obejmuje (ADR-0071).
- ADR-0040: bez Helm i Terraform, wdrożenie przez Docker Compose i skrypty wydań.
