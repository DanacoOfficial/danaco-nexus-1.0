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

## Windows ARM64
`scripts/build.sh win-arm64 chrome mini_installer updater`, potem `scripts/package-windows.sh --variant win-arm64`
(`NexusOne-<wersja>-win-arm64.exe`, `NexusOneSetup-arm64.exe`, `SHA256SUMS-win-arm64`). Nie zbudowano; publikuje tylko win-x64
(ADR-0057).

## Linux arm64
Drzewo musi mieć sysroot arm64: `NEXUS_TARGET_CPU=x64,arm64 scripts/sync.sh`. Potem
`scripts/build.sh linux-arm64 chrome chrome_sandbox` i `scripts/package.sh linux-arm64` (nazwy z `arm64`/`aarch64`). Nie zbudowano.

## macOS (na Macu, ADR-0056)
```bash
scripts/build.sh mac-arm64 chrome chrome/installer/mac
scripts/package-macos.sh [--require-signature] mac-arm64 ../dist
```
Wynik w `../dist/macos`: `NexusOne-<wersja>-mac-arm64.dmg` i `SHA256SUMS-mac-arm64`. Podpis Developer ID i notaryzację robi potok
Chromium (`chrome/installer/mac/sign_chrome.py`); sekrety to pliki (`apple-developer-id.p12`, `apple-developer-id-haslo`,
`apple-notary.p8`, `apple-notary.env` albo ścieżki `NEXUS_ONE_APPLE_*`). Bez certyfikatu podpis ad hoc (tylko ten Mac).
Wymaga komputera z macOS i konta Apple Developer (`BLOCKERS.md`, B-09). Nie zbudowano.

## Android (ADR-0040, `docs/android-plan.md`)
```bash
scripts/build.sh android-arm64 chrome_public_apk chrome_public_bundle
scripts/package-android.sh [--require-signature] android-arm64 ../dist
scripts/publish-play.sh ../dist/android/NexusOne-<wersja>-android-arm64.aab   # wersja robocza ścieżki wewnętrznej
```
Wynik w `../dist/android`: APK (klucz wydania), AAB (klucz wysyłkowy) i `SHA256SUMS-android-arm64`. Klucze i konto usługi Google
Play to pliki (`NEXUS_ONE_ANDROID_*`, `NEXUS_ONE_PLAY_KEY`). Nie zbudowano (etap A niewykonany, B-10).

## Nowa wersja Chromium
`scripts/update-chromium.py check|conflicts <wersja>|bump <wersja>` (ADR-0058).

## Instalator MSI dla organizacji
Definicja i skrypt budowy w `windows-msi/` (WiX 4, runner Windows), wdrożenie w `wdrozenie-firmowe.md` (ADR-0061).
