# Nexus Mail — aplikacja desktopowa

Tauri 2 z własnym interfejsem React (`src/`, budowany Vite do `dist/`), nie z oknem webmaila. Powłoka Rust (`src-tauri/`)
dodaje to, czego strona sama nie zrobi: tokeny w pęku kluczy systemu, ikonę w zasobniku z licznikiem nieprzeczytanych,
obsługę `mailto:` oraz plików `.eml` i `.ics`, okna wiadomości, zdalne obrazy bez ujawniania adresu czytającego,
aktualizacje i jedną instancję programu. Poczta, kalendarz, zadania, kontakty i notatki pobiera interfejs wprost z serwera
poczty osoby (JMAP), przez `@nexus-mail/client-core` i `@nexus-mail/jmap-client`, tak jak aplikacja mobilna.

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
| aktualizacje podpisane kluczem wydania                                                            | `src/updates.ts`, wtyczka `updater`                                             |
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
`https://mail.nexus.danaco-core.pl/desktop-releases/{{target}}-{{arch}}/{{current_version}}`.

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
