# Nexus Mail — aplikacja desktopowa

Tauri 2. Pierwsza wersja to natywne okno z webmailem serwera użytkownika: sesja BFF (ADR-0021) żyje
w magazynie ciasteczek okna, a linki spoza webmaila otwierają się w przeglądarce systemowej.

## Polecenia

Magazyn crate'ów w `/danaco-nexus/danaco-programs/kod/rust` jest tylko do odczytu, więc `CARGO_HOME` wskazuje
pamięć podręczną konta:

```bash
export PATH=/danaco-nexus/danaco-programs/kod/rust/cargo/bin:$PATH CARGO_HOME=/danaco-nexus/danaco-cache/konta/$USER/cargo
cd apps/desktop/src-tauri
cargo test                      # testy jednostkowe (adres webmaila, nawigacja w oknie)
NEXUS_MAIL_URL=http://127.0.0.1:13100/ cargo run   # okno ze stosem deweloperskim
```

Logowanie w Nexus Home zostaje w oknie (ciasteczko sesji i powrót do webmaila są w tym samym
magazynie). Adres wystawcy to domyślnie `https://danaco-nexus.pl/`; stos deweloperski podaje własny
w `NEXUS_ISSUER`.

## Powiadomienia

Okno nie ma Web Push, ale otwarty webmail i tak odbiera push JMAP. Gdy zmiana dotyczy poczty,
a okno jest ukryte, webmail (`apps/web/src/client/desktop-notifications.ts`) wywołuje plugin
`tauri-plugin-notification`. Uprawnienie ma tylko adres webmaila (`capabilities/remote-webmail.json`)
i obejmuje wyłącznie powiadomienia.

## Dalej (F11)

Logowanie PKCE przez przeglądarkę systemową bez BFF,
konta IMAP/SMTP innych dostawców (ADR-0023), paczki instalacyjne (`bundle.active`).
