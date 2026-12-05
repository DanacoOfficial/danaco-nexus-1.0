<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Nexus Mail — aplikacja desktopowa

## Cel

Aplikacja Nexus Mail na komputery (Windows, Linux, macOS): poczta, kalendarz, zadania, kontakty, notatki i asystent Nexus na kopii skrzynki zapisanej na komputerze.

Tauri 2 z własnym interfejsem React (`src/`, budowany Vite do `dist/`), nie z oknem webmaila. Powłoka Rust (`src-tauri/`)
dodaje to, czego strona sama nie zrobi: tokeny w pęku kluczy systemu, ikonę w zasobniku z licznikiem nieprzeczytanych,
obsługę `mailto:` oraz plików `.eml` i `.ics`, okna wiadomości, zdalne obrazy bez ujawniania adresu czytającego,
aktualizacje i jedną instancję programu. Poczta, kalendarz, zadania, kontakty i notatki działają na kopii skrzynki
zapisanej na komputerze (IndexedDB widoku WebView, `@nexus-mail/sync`), którą interfejs uzgadnia z serwerem poczty osoby
(JMAP) przez `@nexus-mail/client-core` i `@nexus-mail/jmap-client`, tak jak aplikacja mobilna.

## Kto korzysta

- osoby używające Nexus Mail na komputerze;
- programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail (pakiety `deb`, `appimage`, `msi`, `dmg`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` | zależności, polecenia, ustawienia typów i budowy interfejsu | zespół (git) | tak |
| `src/` | interfejs React; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `src-tauri/` | powłoka Rust (Tauri 2); opis w [src-tauri/README.md](src-tauri/README.md) | zespół (git) | tak |
| `e2e/` | testy end-to-end WebdriverIO; opis w [e2e/README.md](e2e/README.md) | zespół (git) | tak |
| `scripts/` | skrypty ikon i podpisu; opis w [scripts/README.md](scripts/README.md) | zespół (git) | tak |
| `dist/` | wynik budowy interfejsu (Vite) | `vite build` | nie, nie wchodzi do gita |

## Logowanie i rejestracja

Aplikacja jest publicznym klientem OIDC Nexus Home `nexus-mail-desktop`: logowanie kontem Nexus w przeglądarce systemowej
z PKCE, powrót na schemat `pl.danaco-core.nexus-mail://callback` (RFC 8252; adres musi być wpisany w
`DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` etapu Home), tokeny Home w pęku kluczy (Secret Service, Keychain, Menedżer
poświadczeń; `src-tauri/src/keyring_store.rs`; dozwolone wpisy: `tokens`, `key-wrap` (klucz urządzenia pieczętujący klucze prywatne szyfrowania) i `local-key` (klucz kopii lokalnej), ADR-0097 i ADR-0099). Klucze rozmówców z katalogów WKD pobiera powłoka (`src-tauri/src/directory.rs`, tylko publiczne `https`). Token serwera poczty wymienia aplikacja za token Home w płaszczyźnie sterowania
(`POST /v1/me/mail-token`, ADR-0031) i trzyma tylko w pamięci. Odnawianie tokenów działa w jednym oknie naraz.

Adresy produkcyjne są domyślne; stos deweloperski podaje `VITE_NEXUS_URL`, `VITE_NEXUS_ISSUER`,
`VITE_NEXUS_MAIL_TOKEN_URL`, `VITE_NEXUS_ASSISTANT_URL` (poza HTTPS tylko loopback).

Ekran logowania ma dwa przyciski: „Zaloguj się kontem Nexus” i „Utwórz konto Nexus”. Drugi otwiera w przeglądarce systemowej stronę rejestracji konta Nexus Home (`NativeAuth.begin({ register: true })`, adres z `registrationUrl`, ADR-0108). Po rejestracji Home wraca do żądania logowania, więc aplikacja loguje się na nowe konto bez drugiego logowania. Adres konta `…@nexus.mail.pl` jest jednocześnie skrzynką, którą zakłada Home (decyzje 33 i 34); aplikacja nie ma własnej ścieżki zakładania skrzynki, a konto, którego skrzynka jeszcze powstaje, widzi komunikat, że skrzynka jest przygotowywana. Poczta nie ma limitów wysyłania ani odbioru widocznych w aplikacji (decyzja 37, ADR-0109).

## Praca bez połączenia

`src/data/replica.ts` otwiera kopię każdej skrzynki w osobnej bazie IndexedDB (`SyncEngine`, `MessageOutbox` i kontrolery
kalendarza, kontaktów i notatek z `client-core/collab`). Listy i wiadomości czyta kopia; zmiany trafiają do kolejki
silnika i wychodzą po połączeniu (`src/data/use-background-sync.ts`: runda co 30 s, po zdarzeniu `online` i po powiadomieniu o zmianie). Wiadomość napisana bez serwera zostaje w kolejce wychodzącej (okno wiadomości, `ComposeSession` z `queue`) i wychodzi
po połączeniu; wiadomość odrzucona przez serwer czeka z powodem i przyciskami „Wyślij ponownie” i „Odrzuć”. Gdy serwer nie
odpowiada przy starcie, aplikacja otwiera się na kopii ostatniej sesji (`AccountGate`) i sama wraca do serwera. Zmiany
kalendarzy i książek adresowych oraz odpowiedzi na zaproszenia wymagają połączenia i mówią o tym. Wylogowanie usuwa
kopie z komputera.

## Reguły, odpowiedź automatyczna, kategorie, odkładanie

Ustawienia mają działy: Ogólne, Reguły (skrypt Sieve `nexus-rules`, warunki „wszystkie albo którykolwiek”, wyjątki,
działania, kolejność, próba na przykładzie), Odpowiedź automatyczna (jeden tekst albo osobny dla własnej domeny, zakres
dat), Kategorie, Konta zewnętrzne (kreator i lista na trasach `/v1/me/external-accounts*`) i Dostęp do skrzynki
(delegacje JMAP Sharing). Wiadomości można kategoryzować, przypinać, oznaczać do załatwienia i odkładać (folder `Snoozed`,
słowa kluczowe `$snoozed` i `$snooze-<czas>`); aplikacja budzi odłożone wiadomości w każdej rundzie
(`wakeDue`), webmail robi to samo, a budzenie po stronie serwera ma stosować tę samą regułę (`wakeChange`: powrót do
Odebranych, nieprzeczytana, bez słów kluczowych odkładania). Moduł „Wszystkie skrzynki” pokazuje odebrane ze skrzynek
dostępnych w sesji i z kont zewnętrznych w jednej liście. Przełącznik skrzynek (po lewej) otwiera skrzynkę udostępnioną
przez kolegę; kalendarz i kontakty zostają własne.

## Zakres

| Obszar                                                                                            | Gdzie                                                                           |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| zasobnik z licznikiem nieprzeczytanych, praca w tle, uruchamianie z systemem                      | `src-tauri/src/tray.rs`, `badge.rs`, `src/settings.ts`                          |
| `mailto:`, pliki `.eml` i `.ics` (skojarzenia w pakiecie), jedna instancja przekazująca argumenty | `src-tauri/src/incoming.rs`, `files.rs`, `src/incoming-router.ts`, `src/eml.ts` |
| wiele okien: osobne okno każdej nowej wiadomości, szkic w oknie                                   | `src-tauri/src/windows.rs`, `src/windows/`                                      |
| asystent Nexus w panelu bocznym (usługa `assistant`, token Home z zakresem `nexus.assistant`)     | `src/components/assistant-sidebar/`                                             |
| powiadomienia o poczcie bez nadawcy i tematu (strumień zmian JMAP)                                          | `src/push-stream.ts`, `src/unread.ts`                                           |
| aktualizacje podpisane kluczem wydania (wyłączone, gdy adres zwraca 404 albo brak klucza)         | `src/updates.ts`, wtyczka `updater`                                             |
| kopia offline, kolejka wychodząca, kalendarz, kontakty i notatki na kopii                         | `src/data/`, `client-core/src/offline/`, `client-core/src/collab/`              |
| reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne, delegacje, wspólna skrzynka          | `src/components/rules-editor/` i sąsiednie, `src/components/unified-view/`      |
| motywy (jasny, ciemny, AMOLED, północ) i język (polski, angielski)                                | `@nexus-mail/design-system`, `@nexus-mail/i18n`, `src/i18n.tsx`                 |

## Polecenia

Magazyn pakietów Rust (crate) w `$DANACO_NEXUS_1_PROGRAMS_DIR/code/rust` jest tylko do odczytu, więc `CARGO_HOME` wskazuje
pamięć podręczną konta:

```bash
export PATH=$DANACO_NEXUS_1_PROGRAMS_DIR/code/rust/cargo/bin:$PATH CARGO_HOME=$DANACO_NEXUS_1_HOST_CACHE_DIR/accounts/$USER/cargo
cd apps/nexus-mail-desktop
pnpm run typecheck                # interfejs i testy E2E
pnpm run check                    # ikony marki i cargo check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm run build:linux              # pakiety deb i AppImage w src-tauri/target/release/bundle/
```

Ikony pakietów (ICO, ICNS, PNG i kafle Windows) i znak do interfejsu pochodzą z zatwierdzonego zestawu `dispatch-depth`
(`packages/nexus-mail-brand/assets/`): `pnpm run icons` kopiuje je do `src-tauri/icons` i `src/brand`, a kopie nie wchodzą do gita.
Znak widać na ekranie startowym (`components/splash`), na ekranie logowania i w ustawieniach, w dziale „O aplikacji”
(`components/about-panel`: logo poziome 32 px, wersja, producent, prawa).

## Stan funkcji

Stan opisują ścieżki w kodzie; to, co zależy od serwera i nie było sprawdzone na działającym serwerze, jest oznaczone jako
„niepotwierdzone uruchomieniem”.

| Obszar | Gdzie |
| --- | --- |
| okno wiadomości: edytor HTML (TipTap), tryb tekstowy, podpis i szablony, „odpowiedzi na”, ważność, potwierdzenie odczytu, wysyłka o wybranej godzinie, pomoc asystenta | `src/components/compose-window/`, `src/components/rich-editor/`, `src/components/compose-assistant/` |
| załączniki: przesył fragmentami z rejestrem i postępem, przeciąganie plików, obrazy w treści jako części `cid:` | `src/components/compose-window/compose-window.tsx` (`UploadQueue` z `client-core`); przesył wznawialny — niepotwierdzone uruchomieniem (`Blob/upload`, `packages/nexus-mail-jmap-client/src/upload.ts:125`) |
| czytnik: ostrzeżenie o podszywaniu, karta zaproszenia, druk, źródło, zapis `.eml`, potwierdzenie odczytu według ustawienia konta, zgłoszenie phishingu, zadanie, wydarzenie i notatka z wiadomości | `src/components/reader-pane/`, `src/components/invitation-card/`; potwierdzenie odczytu — niepotwierdzone uruchomieniem (`MDN/send`, `packages/nexus-mail-jmap-client/src/mail.ts:207`) |
| lista: przypięte na górze, pomoc składni wyszukiwania (`label:`), przeciąganie na folder, kategorię, „Zadania” i „Kalendarz”, kategorie w nawigacji | `src/components/message-list-pane/`, `src/components/folder-list/`, `src/components/mail-view/` |
| foldery: zakładanie, nazwa, przeniesienie, subskrypcja, usunięcie z potwierdzeniem | `src/components/folder-list/folder-list.tsx` |
| ustawienia konta jak w webmailu: czas na cofnięcie wysłania, potwierdzenia odczytu, adres do zgłaszania phishingu, strefa, pierwszy dzień tygodnia, przypomnienie nowego wydarzenia (ADR-0121) | `src/components/sending-panel/`, `src/components/calendar-preferences/`, `loadUserSettings` w `client-core` |
| skróty klawiszowe z pomocą pod „?” i własnymi przypisaniami (Ustawienia → Skróty klawiszowe) | `src/components/shortcuts/`, `src/settings.ts` |
| tożsamości i podpisy HTML, szablony (Ustawienia) | `src/components/identities-panel/`, `src/components/templates-panel/` |
| kalendarz (dzień, tydzień, miesiąc, agenda, wiele kalendarzy z nazwą i kolorem, subskrypcje kalendarzy z internetu, powtarzanie z zakresem serii, goście, sale, wolne terminy, udostępnianie, ICS), zadania, kontakty, notatki | `src/components/{calendar-view,event-dialog,calendars-dialog,tasks-view,task-dialog,contacts-view,notes-view}/` (zadania z listami zapisanymi w koncie); wolne terminy i udostępnianie — niepotwierdzone uruchomieniem (`Principal/getAvailability`, `packages/nexus-mail-jmap-client/src/principals.ts:89`; `shareWith`, `packages/nexus-mail-jmap-client/src/calendars.ts:247`) |
| przypomnienia wydarzeń i zadań: powiadomienie systemowe i komunikat w chwili terminu, także zapadłe, gdy aplikacja była zamknięta (`ReminderScheduler` z `client-core`) | `src/components/app-shell/app-shell-body.tsx` |
| asystent Nexus: wszystkie zadania, propozycje po potwierdzeniu | `src/components/assistant-sidebar/`, `packages/nexus-mail-client-core/src/assistant-session.ts` |
| obrazy zdalne i kalendarze z adresu przez proxy serwera | `src/runtime.ts` (`serverProxy`), `src/data/use-replica.ts`; trasy serwera: ADR-0077 |

## Pakiety

`tauri.conf.json` ma cele `deb`, `appimage`, `msi`, `dmg`; każdy buduje się na swoim systemie. Pakiety buduje kontrola lokalna
wydań (ADR-0038, decyzja właściciela 47: bez GitHub Actions); plik przepływu `klienci-natywne.yaml` usunięto.
`createUpdaterArtifacts` wymaga klucza wydania aktualizacji: `TAURI_SIGNING_PRIVATE_KEY` (plik) i
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; klucz publiczny jest w konfiguracji, a aktualizacje czytają
`https://poczta.danaco-nexus.pl/desktop-releases/{{target}}-{{arch}}/{{current_version}}` (`src-tauri/tauri.conf.json:83-85`,
trasa po stronie serwera: ADR-0079). Dopóki trasa nie jest wdrożona na produkcji (404), a klucz podpisu nie jest przygotowany
(wpis w `dokumentacja/blokady.md`), `UpdateService`
wyłącza sprawdzanie po pierwszej odpowiedzi 404 albo błędzie klucza i ustawienia pokazują, że aktualizacje nie są włączone;
nową wersję pobiera się ze strony produktu. Stare pakiety `deb` w `src-tauri/target/` zawierają poprzedni znak i
przy następnej budowie należy je usunąć (polecenie `rm` przenosi je do kosza).

Podpisy kodu są przygotowane, ale bez certyfikatów pakiety zostają niepodpisane:

- Windows: `scripts/sign-windows.mjs` (Authenticode, `signtool`) czyta `DANACO_NEXUS_1_MAIL_CODESIGN_PFX_FILE`,
  `DANACO_NEXUS_1_MAIL_CODESIGN_PASSWORD_FILE`, opcjonalnie `DANACO_NEXUS_1_MAIL_CODESIGN_TIMESTAMP_URL`; bez nich zostawia plik
  niepodpisany i mówi o tym.
- macOS: tryb ograniczonych uprawnień programu (`hardenedRuntime`) jest włączony; podpis i notaryzację (certyfikat Developer ID, `APPLE_*`) robi job macOS.

## Testy

Testy jednostkowe: `pnpm exec vitest run --project unit apps/nexus-mail-desktop` z katalogu monorepo.

Testy E2E (`e2e/`, WebdriverIO przez `tauri-driver`): `launch.e2e.ts` sprawdza okno, ekran logowania, motyw, język i jedną
instancję przy `mailto:`; `mailbox.e2e.ts`, `new-features.e2e.ts` i `mail-desktop.e2e.ts` (skróty i ich pomoc, tożsamości,
szablony, kontakty, notatki, widoki kalendarza i zadań, zadania asystenta) wymagają stosu deweloperskiego i tokenów w
`DANACO_NEXUS_1_E2E_TOKENS` (wpisują je do pęku kluczy przed startem). Uruchomienie: `pnpm run test:e2e` po `pnpm run build:e2e` (budowa z uprawnieniami stosu deweloperskiego z `src-tauri/tauri.dev.conf.json`; wydanie ich nie ma), na maszynie z
`WebKitWebDriver` i `tauri-driver`, bez ekranu pod `xvfb-run`. Zmienne przebiegu: `DANACO_NEXUS_1_E2E_APPLICATION` (ścieżka
binarki, gdy `CARGO_TARGET_DIR` wskazuje inny katalog niż `src-tauri/target`), `DANACO_NEXUS_1_E2E_DRIVER_PORT` (port mostu,
domyślnie 4444; sterownik natywny dostaje następny), `TAURI_DRIVER` (ścieżka mostu; domyślnie `~/.cargo/bin/tauri-driver`,
a bez niego `tauri-driver` z `PATH`), osobne `XDG_DATA_HOME` dla każdego przebiegu. Przykład:
`DANACO_NEXUS_1_E2E_APPLICATION=$CARGO_TARGET_DIR/release/nexus-mail-desktop DANACO_NEXUS_1_E2E_DRIVER_PORT=24561 XDG_DATA_HOME=$(mktemp -d) xvfb-run -a pnpm run test:e2e`.

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalogów `dist/` i `src-tauri/target/` (stare pakiety zawierają poprzedni znak) nie zatwierdza się; ikony pakietów powstają z `pnpm run icons`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
