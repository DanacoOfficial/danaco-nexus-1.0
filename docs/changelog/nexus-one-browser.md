<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-one-browser.md -->
<!-- Responsibility:   Documents nexus-one-browser.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Dziennik zmian

Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/), wersjonowanie: wersja Chromium i numer wydania Nexus.

## [Unreleased]

### Dodane
- Kopia zapasowa profilu szyfrowana hasłem użytkownika (PBKDF2-HMAC-SHA256 i AES-256-GCM) z importem i przywracaniem ustawień, karta w ustawieniach Nexus i punkt mostka `importWorkspace`
  ([Kopia profilu: stan i warianty](../adr/nexus-one/0055-profile-backup-options.md)). Testy napisane i nieuruchomione.
- Godziny dostępu dziecka ([Kontrola czasu u dziecka](../adr/nexus-one/0060-child-screen-time-control.md)): pole `access_windows` zasad profilu, filtr nawigacji poza oknem, strona `chrome://access-blocked`.

### Zmienione

- Instalatory Windows wychodzą bez podpisu Authenticode (certyfikat opcjonalny): `NexusOneSetup.exe` powstaje zawsze, bez certyfikatu z podpisem nośnikowym tylko na oznaczenie, `publish-windows.sh` publikuje z ostrzeżeniem ([Windows bez podpisu Authenticode do czasu certyfikatu](../adr/nexus-one/0080-windows-unsigned-release.md)). Niepotwierdzone budową.
- Instalator Windows rejestruje schemat `nexus://` (łatka `120-windows-install-identity.patch`: `direct_launch_url_scheme = "nexus"`), więc odnośnik „Otwórz w Nexus One” działa także po instalacji z `NexusOneSetup.exe` ([Schemat nexus rejestrowany przez instalator Windows](../adr/nexus-one/0079-nexus-scheme-in-the-windows-installer.md)). Niepotwierdzone budową.
- Panel plików nie zapisuje już jawnej kopii profilu (przycisk „Kopia zapasowa profilu” przeniesiony do ustawień jako kopia szyfrowana); pliki kopii w wersji 1 nie są odczytywane.
- Pierwsze wydanie to Windows x64 i Android; Linux, Windows ARM64 i macOS później ([Platformy i formaty pierwszego wydania](../adr/nexus-one/0057-first-release-platforms.md)).
- Chromium od 156.0.8078.25 do 157.0.8103.78, wspólna wersja stabilna Linuksa, Windows, Mac i Androida z 15.11.2026
  ([Raport konfliktów Chromium 157.0.8103.78](../architecture/nexus-one/releases/chromium-157.0.8103.78-conflicts.md)): przypięcie, łatki `010`, `040`, `090`, `190`, `200`
  przeniesione na kontekst 157, źródła Nexus z `//chrome` kompiluje cel `//nexus:chrome_browser_ui`; `apply-patches.sh` 22 z 22. Niepotwierdzone budową.
- Chromium od 154.0.8037.57 do 156.0.8078.25 ([Przejście na Chromium 156.0.8078.25](../adr/nexus-one/0073-chromium-156.md)): przypięcie, łatki `010-build-hooks`, `040-side-panel`, `045-pages`, `050-color-mixers`, `070-sync-prefs`, `140-module-rail` przeniesione na kontekst
  156, poprawki dryfu API (`SidePanelUI::From`, `WriteBehavior`, enum omnibox). Niepotwierdzone budową.
- `update-chromium.py bump` zapisuje `source` z kontroli wszystkich czterech platform.
- Zasady komputera Windows czytane z `HKLM\Software\Policies\Danaco\NexusOne` zamiast `Software\Policies\Chromium`
  ([Własny klucz zasad Windows Software\Policies\Danaco\NexusOne](../adr/nexus-one/0075-own-windows-policy-key.md); migracja w `docs/deployment-letterhead.md`).
- MSI instaluje też Nexus One Updater (`INSTALL_UPDATER=0` pomija); generator zasad zapisuje szablon
  `nexus-one-updater.admx` dla `Software\Policies\Danaco\Update` ([Instalator MSI instaluje też Nexus One Updater](../adr/nexus-one/0076-msi-with-updater.md)).

### Bezpieczeństwo
- Logowanie OIDC: `id_token` po wymianie kodu musi zawierać `nonce` wysłany w żądaniu autoryzacji; bez zgodnego
  `nonce` (lub bez `id_token`) nic nie jest zapisywane i Sync nie jest łączony.
- Strona ostrzeżenia ochrony ma okrojony most (tylko `getDarkVariant`) i `connect-src 'self'`; wyjście, przejście
  mimo ostrzeżenia i zgłoszenie błędu obsługuje własny moduł obsługi strony.
- Safe Browsing Google: klucz wchodzi do budowy tylko przez `NEXUS_GOOGLE_API_KEY_FILE` (plik poza repozytorium);
  bez klucza stan „włączone” nie jest nigdy zgłaszany (wiersz „klucz Google API” w Blokady).
- Sync: token odrzucony przez Nexus Home (401 przy odczycie planu) dostaje w Sync 401 `token_revoked`, a nie plan
  „free”; w stosie kontenery konta i Sync mają kontrolę zdrowia.
- Sync przyjmuje back-channel logout Nexus Home (`POST /oauth2/backchannel-logout`, [Odbiorca wylogowania jednokrotnego](../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)): podpis JWKS Home, `iss`,
  `aud`, `events`, brak `nonce`, jednorazowość po `jti`.
- Polityki łańcucha dostaw pnpm ([Polityki łańcucha dostaw pnpm](../adr/nexus-one/0036-pnpm-supply-chain-policies.md)) także w `webui/`, `update-server/` i `e2e/`; host listy zagrożeń dłuższy niż
  253 znaki odrzucany przed wyrażeniem regularnym.

### Dodane
- Windows: rejestracja przeglądarki w Nexus One Updater (łatki `120-windows-install-identity` i `180-updater-registration`, [Automatyczne aktualizacje na Windows](../adr/nexus-one/0050-windows-auto-update.md)), skrypty `package-windows.sh`
  (instalator, `NexusOneSetup.exe` z oznaczeniem, sumy) i `sign-windows.sh` (Authenticode, po dostarczeniu
  certyfikatu); publikacja wydań Windows i wykaz pobrań dla strony produktu (`catalog-releases.py`).
- Nowa karta jak na makiecie: kolekcje z opisem zawartości („strony, notatki”), przestrzenie robocze
  z dopiskiem „zsynchronizowane” przy aktywnym Sync.
- Android: nazwa „Nexus One” i ikony aplikacji (zwykła, adaptacyjna, monochromatyczna).
- Szablony zasad dla administratorów IT generowane z katalogu zasad Nexusa (`scripts/generate-policy-templates.py`):
  ADMX/ADML, `.reg`, profil macOS i JSON; definicja instalatora MSI (`windows-msi/`) i opis wdrożenia
  (`docs/deployment-letterhead.md`, [Szablony zasad i instalator MSI dla administratorów IT](../adr/nexus-one/0061-enterprise-deployment-templates.md)). Zasady dziecka i organizacji z konta Nexus ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../adr/nexus-one/0059-families-and-organisations-in-nexus.md)).
- Znak Nexus One jako ikona kart nowej karty, ustawień Nexus i powitania (makieta).
- Pasek adresu jak na makiecie: „Zapytaj Nexus, szukaj w … albo wpisz adres”; pod podpowiedziami
  każdego wpisanego pytania (nie adresu) wiersz „@nexus – Zapytaj Nexus” (łatka `190-omnibox-ask`, [„@nexus” w pasku adresu zamiast „@gemini”](../adr/nexus-one/0049-nexus-keyword-in-address-bar.md)).
- Podpowiedzi nowej karty z makiety: „Podsumuj otwarte karty” i „Porównaj otwarte strony” (treść
  stron otwartych w oknie idzie do asystenta jako dane strony, tylko na to żądanie), „Znajdź plik
  w Cloud”; cztery karty nowej karty w dwóch rzędach po dwie.
- Panel asystenta jak na makiecie: nagłówek ze znakiem, odpowiedzi w kartach z podpisem „Asystent
  Nexus”, pytania w gradientowych dymkach, pole „Napisz do Nexusa…” z przyciskiem wysyłania na dole.
- Zasady profilu z konta Nexus (`/api/nexus-one/zasady-profilu`) jako zasady Chromium profilu,
  „Zarządzany przez” w ustawieniach ([Zasady profilu z konta Nexus jako zasady Chromium](../adr/nexus-one/0048-nexus-profile-policies.md)); wiersz stanu Sync i Cloud na nowej karcie.
- `@nexus <pytanie>` w pasku adresu pyta asystenta Nexusa (w miejscu `@gemini`, [„@nexus” w pasku adresu zamiast „@gemini”](../adr/nexus-one/0049-nexus-keyword-in-address-bar.md)).
- Edycja plików tekstowych Nexus Cloud w panelu, karta „Dziś w kalendarzu”, rozmowy incognito,
  przełącznik Google Safe Browsing ([Domknięcie luk z decyzji właściciela](../adr/nexus-one/0047-closing-owner-gaps.md)); pakiet `.rpm`.
- Ikony aplikacji z rodziny Danaco Nexus ([Znak w rodzinie Danaco Nexus](../adr/nexus-one/0020-logo-danaco-nexus-family.md)) i nazwa produktu „Nexus One” (`BRANDING`,
  podmiana w tekstach interfejsu).
- Schemat `nexus://` jako wyświetlana postać stron wewnętrznych ([Schemat nexus](../adr/nexus-one/0011-nexus-url-scheme.md)).
- Wbudowana konfiguracja Gaia: logowanie kontem Nexus i synchronizacja z Nexus Sync ([Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../adr/nexus-one/0019-browser-authentication.md)).
- Sidebar: Asystent, Cloud, Kolekcje (z Workspaces), Notatki, Historia (własny moduł), Zakładki
  (upstream); `Ctrl+Shift+.` przełącza sidebar ([Budowa stron WebUI i panel boczny](../adr/nexus-one/0026-webui-build-and-side-panel.md)).
- Weryfikacja odpowiedzi serwera aktualizacji kluczem CUP Nexus (tylko host Nexus; CWS bez zmian).
- Logowanie kontem Nexus (OAuth 2.1 + PKCE) i tokeny per usługa dla paneli.
- Motywy z tokenów Nexus Design System, warianty ciemne Dark/AMOLED/Midnight.
- Synchronizacja kolekcji i Workspaces przez prefy Sync ([Synchronizacja kolekcji przez typ PREFERENCES](../adr/nexus-one/0027-collections-sync-via-preferences.md)).
- Wpis „Nexus settings” w menu aplikacji otwierający `chrome://nexus-settings`.
- Przełączniki `--nexus-account-origin`, `--nexus-sync-url`, `--nexus-portal-origin`,
  `--nexus-assistant-api`, `--nexus-cloud-api` ([Przełączniki adresów usług Nexus w czasie uruchomienia](../adr/nexus-one/0034-service-endpoint-switches.md); tylko https albo http pętli zwrotnej).
- Rodzaje profili i filtr treści profilu rodzinnego; katalog polityk `/etc/nexus-one/policies`
  ([Rodzaje profili](../adr/nexus-one/0028-profile-kinds-and-family-filter.md)).
- Nexus One Updater: tożsamość i serwer aktualizacji Nexus (`chrome/updater/branding.gni`).
- Strona nowej karty `chrome://nexus-newtab` pod `chrome://newtab` ([Strona nowej karty](../adr/nexus-one/0030-new-tab-page.md)).
- Strona powitalna przy pierwszym uruchomieniu (konto, rodzaj profilu; [Strona powitalna i wybór rodzaju profilu](../adr/nexus-one/0031-welcome-page.md)) i ustawienia Nexus
  `chrome://nexus-settings`.
- „Zapisz w Cloud” dla pobranych plików i kopia zapasowa danych Nexus profilu do Cloud ([Zapis pobranych plików do Nexus Cloud](../adr/nexus-one/0032-save-downloads-to-cloud.md)).
- Pakiety Linux `.deb` i `.tar.xz` (`scripts/package.sh`).
- Test dostarczania prefów rodzinnych przez Sync (`sync_integration_tests`, [Panel rodzica i dostarczanie filtra rodzinnego](../adr/nexus-one/0033-family-parent-panel.md)), test MV3 + CWS.

### Usunięte
- Własny filtr stron dziecka w przeglądarce (`FamilyNavigationThrottle`, `FamilyFilter`, prefy `nexus.family.*`,
  synchronizacja prefu rodzaju profilu i test `family_prefs_sync_test.cc`); filtr to wyłącznie zasady Chromium z
  Nexusa ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](../adr/nexus-one/0059-families-and-organisations-in-nexus.md)). Tryb „tylko wskazane strony” zawiera strony Nexus One (nowa karta, ustawienia, powitanie).

### Poprawione
- Pakiet MSI nie przerywa instalacji na komputerze, na którym przeglądarka jest już zainstalowana (kody wyjścia
  instalatora „nowsza wersja”, naprawa, aktualizacja; [Szablony zasad i instalator MSI dla administratorów IT](../adr/nexus-one/0061-enterprise-deployment-templates.md)).
- Strony WebUI ładują teksty przeglądarki (wcześniej zawsze po angielsku).
- Sekcja Workspaces nie nadpisuje `Element.remove()`.
- Przełączanie sidebara nie zamyka panelu, który dopiero się ładuje.
- Logowanie kontem Nexus zaczyna autoryzację na originie portalu, gdzie jest sesja użytkownika;
  wcześniej niezalogowany użytkownik nie wracał z portalu do przeglądarki ([Wspólny origin portali i tokeny usług](../adr/nexus-one/0023-portal-origin-and-service-tokens.md)).

### Dodane (cd.)
- `nexus_unittests`, skrypty `export-patches.sh`, `rebrand-strings.py`, `generate-strings.py`.

### Realizacja audytu z 11.10.2026
- Skróty `Alt+Shift+1…5` otwierają moduły panelu bocznego na Windows i Linuksie (łatka `040-side-panel`, [Dostęp do modułów panelu bocznego z menu i klawiatury](../adr/nexus-one/0038-sidebar-module-access.md)).
- Własne identyfikatory COM i mutexy Nexus One Updater w łatce `080-updater` ([Automatyczne aktualizacje na Windows](../adr/nexus-one/0050-windows-auto-update.md)); schemat `nexus://` w MSI dla komputera.
- Tytuł strony asystenta „Nexus” zamiast „Nexus Copilot”.
- Test dwóch przeglądarek obejmuje kolekcję, przestrzeń roboczą i historię; raport `update-chromium.py conflicts` ma sekcję o `AccountManagerDelegate` Androida.

### Decyzje właściciela z 12.10.2026
- Strona powitalna i ustawienia: przycisk „Załóż konto” otwiera rejestrację w Nexus Home, tekst o koncie z adresem
  `@nexus.mail.pl` ([Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl](../adr/nexus-one/0072-browser-account-is-the-home-account.md)); przeglądarka nie ma własnej rejestracji.
- Sync: usunięcie konta w Home kasuje od razu konto Nexus One ze wszystkimi danymi i dziennikiem audytowym, bez wpisu
  o usunięciu ([Natychmiastowe usunięcie konta Nexus One po usunięciu konta w Nexus Home](../adr/nexus-one/0070-immediate-account-erasure.md)). Brak opłaty nie usuwa danych Sync, bo plan bezpłatny je obejmuje ([Brak opłaty subskrypcji a dane Sync](../adr/nexus-one/0071-lapse-of-payment-and-sync-data.md)).
- [Decyzje właściciela z 30.09.2026](../adr/nexus-one/0040-owner-decisions.md): bez Helm i Terraform, wdrożenie przez Docker Compose i skrypty wydań.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
