# Nexus Mail — aplikacja desktopowa

Tauri 2 z własnym interfejsem React (`src/`, budowany Vite do `dist/`), nie z oknem webmaila. Powłoka Rust (`src-tauri/`)
dodaje to, czego strona sama nie zrobi: tokeny w pęku kluczy systemu, ikonę w zasobniku z licznikiem nieprzeczytanych,
obsługę `mailto:` oraz plików `.eml` i `.ics`, okna wiadomości, zdalne obrazy bez ujawniania adresu czytającego,
aktualizacje i jedną instancję programu. Poczta, kalendarz, zadania, kontakty i notatki działają na kopii skrzynki
zapisanej na komputerze (IndexedDB widoku WebView, `@nexus-mail/sync`), którą interfejs uzgadnia z serwerem poczty osoby
(JMAP) przez `@nexus-mail/client-core` i `@nexus-mail/jmap-client`, tak jak aplikacja mobilna.

## Praca bez połączenia

`src/data/replica.ts` otwiera kopię każdej skrzynki w osobnej bazie IndexedDB (`SyncEngine`, `MessageOutbox` i kontrolery
kalendarza, kontaktów i notatek z `client-core/collab`). Listy i wiadomości czyta kopia; zmiany trafiają do kolejki
silnika i wychodzą po połączeniu (`src/data/use-background-sync.ts`: runda co 30 s, po zdarzeniu `online` i po powiadomieniu
push). Wiadomość napisana bez serwera zostaje w kolejce wychodzącej (okno wiadomości, `ComposeSession` z `queue`) i wychodzi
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

## Logowanie

Aplikacja jest publicznym klientem OIDC Nexus Home `nexus-mail-desktop`: logowanie kontem Nexus w przeglądarce systemowej
z PKCE, powrót na schemat `pl.danaco-core.nexus-mail://callback` (RFC 8252; adres musi być wpisany w
`NEXUS_HOME_OIDC_ADRESY_KLIENTOW` etapu Home), tokeny Home w pęku kluczy (Secret Service, Keychain, Menedżer
poświadczeń; `src-tauri/src/secrets.rs`). Token serwera poczty wymienia aplikacja za token Home w płaszczyźnie sterowania
(`POST /v1/me/mail-token`, ADR-0031) i trzyma tylko w pamięci. Odnawianie tokenów działa w jednym oknie naraz.

Adresy produkcyjne są domyślne; stos deweloperski podaje `VITE_NEXUS_URL`, `VITE_NEXUS_ISSUER`,
`VITE_NEXUS_MAIL_TOKEN_URL`, `VITE_NEXUS_ASSISTANT_URL` (poza HTTPS tylko loopback).

## Zakres

| Obszar                                                                                            | Gdzie                                                                           |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| zasobnik z licznikiem nieprzeczytanych, praca w tle, uruchamianie z systemem                      | `src-tauri/src/tray.rs`, `badge.rs`, `src/settings.ts`                          |
| `mailto:`, pliki `.eml` i `.ics` (skojarzenia w pakiecie), jedna instancja przekazująca argumenty | `src-tauri/src/incoming.rs`, `files.rs`, `src/incoming-router.ts`, `src/eml.ts` |
| wiele okien: osobne okno każdej nowej wiadomości, szkic w oknie                                   | `src-tauri/src/windows.rs`, `src/windows/`                                      |
| asystent Nexus w panelu bocznym (usługa `assistant`, token Home z zakresem `nexus.assistant`)     | `src/components/assistant-sidebar/`                                             |
| powiadomienia o poczcie bez nadawcy i tematu (JMAP push)                                          | `src/push-stream.ts`, `src/unread.ts`                                           |
| aktualizacje podpisane kluczem wydania (wyłączone, gdy adres zwraca 404 albo brak klucza)         | `src/updates.ts`, wtyczka `updater`                                             |
| kopia offline, kolejka wychodząca, kalendarz, kontakty i notatki na kopii                         | `src/data/`, `client-core/src/offline/`, `client-core/src/collab/`              |
| reguły, odpowiedź automatyczna, kategorie, konta zewnętrzne, delegacje, wspólna skrzynka          | `src/components/rules-editor/` i sąsiednie, `src/components/unified-view/`      |
| motywy (jasny, ciemny, AMOLED, północ) i język (polski, angielski)                                | `@nexus-mail/design-system`, `@nexus-mail/i18n`, `src/i18n.tsx`                 |

## Polecenia

Magazyn crate'ów w `/danaco-nexus/danaco-programs/kod/rust` jest tylko do odczytu, więc `CARGO_HOME` wskazuje
pamięć podręczną konta:

```bash
export PATH=/danaco-nexus/danaco-programs/kod/rust/cargo/bin:$PATH CARGO_HOME=/danaco-nexus/danaco-cache/konta/$USER/cargo
cd apps/desktop
pnpm run typecheck                # interfejs i testy E2E
pnpm run check                    # ikony marki i cargo check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
pnpm run build:linux              # pakiety deb i AppImage w src-tauri/target/release/bundle/
```

Ikony pakietów powstają z generatora `packages/brand` (aktywny kierunek; znak Nexus Mail nie jest zatwierdzony) przez
`pnpm run icons` i nie wchodzą do gita.

## Pakiety

`tauri.conf.json` ma cele `deb`, `appimage`, `msi`, `dmg`; każdy buduje się na swoim systemie (job CI: Linux, Windows,
macOS). `createUpdaterArtifacts` wymaga klucza wydania aktualizacji: `TAURI_SIGNING_PRIVATE_KEY` (plik) i
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; klucz publiczny jest w konfiguracji, a aktualizacje czytają
`https://mail.danaco-nexus.pl/desktop-releases/{{target}}-{{arch}}/{{current_version}}`. Brama poczty nie obsługuje jeszcze
tego adresu (404), a klucz podpisu nie jest przygotowany (wpis w `dokumentacja/blokady.md`), więc `UpdateService`
wyłącza sprawdzanie po pierwszej odpowiedzi 404 albo błędzie klucza i ustawienia pokazują, że aktualizacje nie są włączone;
nową wersję pobiera się ze strony produktu. Stare pakiety `deb` w `src-tauri/target/` zawierają niezatwierdzony znak i
przy następnej budowie należy je usunąć (`rm` przenosi do kosza).

Podpisy kodu są przygotowane, ale bez certyfikatów pakiety zostają niepodpisane:

- Windows: `scripts/sign-windows.mjs` (Authenticode, `signtool`) czyta `NEXUS_MAIL_CODESIGN_PFX_FILE`,
  `NEXUS_MAIL_CODESIGN_PASSWORD_FILE`, opcjonalnie `NEXUS_MAIL_CODESIGN_TIMESTAMP_URL`; bez nich zostawia plik
  niepodpisany i mówi o tym.
- macOS: tryb ograniczonych uprawnień programu (`hardenedRuntime`) jest włączony; podpis i notaryzację (certyfikat Developer ID, `APPLE_*`) robi job macOS.

## Testy

Testy jednostkowe: `pnpm exec vitest run --project unit apps/desktop` z katalogu monorepo.

Testy E2E (`e2e/`, WebdriverIO przez `tauri-driver`): `launch.e2e.ts` sprawdza okno, ekran logowania, motyw, język i jedną
instancję przy `mailto:`; `mailbox.e2e.ts` wymaga stosu deweloperskiego i tokenów w `NEXUS_E2E_TOKENS` (wpisuje je do
pęku kluczy przed startem). Uruchomienie: `pnpm run test:e2e` po `tauri build --no-bundle`, na maszynie z
`WebKitWebDriver` i `tauri-driver`, bez ekranu pod `xvfb-run`.
