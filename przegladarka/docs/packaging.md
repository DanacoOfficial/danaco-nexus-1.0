# Pakowanie Nexus One

## Linux (x64, arm64)

```bash
scripts/build.sh linux-x64 chrome chrome_sandbox
scripts/package.sh linux-x64 ../dist
```

Wynik w `../dist`:
- `nexus-one-<wersja>-amd64.tar.xz` — katalog `nexus-one/` do rozpakowania w `/opt`;
- `nexus-one_<wersja>_amd64.deb` — instaluje `/opt/nexus-one`, `/usr/bin/nexus-one`, wpis `.desktop`
  (także obsługa `nexus://`) i ikony; `postinst` ustawia setuid na `chrome-sandbox` i rejestruje
  przeglądarkę jako `x-www-browser`;
- `SHA256SUMS-amd64`.

Wersja pakietu = wersja produktu z `overrides/chrome/VERSION`: MAJOR.MINOR.BUILD Chromium (`CHROMIUM_VERSION`) i PATCH Nexus = 1000 + numer wydania Nexus na tej bazie (1001, 1002, …). Każdy instalator Windows musi mieć wyższą wersję niż zainstalowana — instalator tej samej wersji nie podmienia plików. Pakiet `.deb` dla wariantu `*-testing` (budowa komponentowa)
zawiera biblioteki `*.so` i służy tylko do prób; wydania budowane są wariantem `linux-x64`
(`is_official_build=true`).

Formatu AppImage nie wytwarzamy (ADR-0052): Linux dostaje `.deb`, `.rpm` i `.tar.xz`.

## Windows (x64)

Budowa krzyżowa na tym hoście (ADR-0039): `scripts/build.sh win-x64 mini_installer` oraz cel metainstalatora
aktualizatora (`UpdaterSetup.exe`), a na hoście narzędzie oznaczania `chrome/updater/tools:tag_exe`
(`out/linux-x64/tag_exe`, zmienna `NEXUS_TAG_TOOL`). Potem:

```bash
scripts/package-windows.sh [--require-signature] ../dist
```

Wynik w `../dist/windows`:
- `NexusOne-<wersja>-win-x64.exe` — instalator przeglądarki (`mini_installer.exe`), z którego
  `deploy/publish-windows.sh` składa pakiet CRX3 dla aktualizatora;
- `NexusOneSetup.exe` — metainstalator Nexus One Updater oznaczony identyfikatorem przeglądarki
  (ADR-0050): jedyny plik, który pobiera użytkownik; instaluje aktualizator i pobiera aktualną wersję
  przeglądarki z serwera aktualizacji;
- `SHA256SUMS-win-x64`.

Podpis Authenticode: `scripts/sign-windows.sh` (`osslsigncode`, certyfikat PKCS#12 i plik hasła ze ścieżek
`NEXUS_ONE_AUTHENTICODE_PFX` i `NEXUS_ONE_AUTHENTICODE_PASSWORD_FILE`, domyślnie w
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`). Bez certyfikatu pakiet powstaje niepodpisany z ostrzeżeniem;
`--require-signature` wymusza podpis. Oznaczenie metainstalatora jest zapisywane po podpisie. Pliki wewnątrz
archiwum metainstalatora (aktualizator) ten skrypt nie podpisuje; to ograniczenie opisuje `BLOCKERS.md` (B-05).

## macOS
Pakietu `.dmg` z notaryzacją nie ma: wymaga komputera z macOS i konta Apple Developer (`BLOCKERS.md`, B-09).
