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

## Windows i macOS
Instalatory (MSIX/NSIS, `.dmg` z notaryzacją) budują joby CI `infrastruktura/ci` na runnerach z
narzędziami platformy i kluczami podpisu; nie da się ich zbudować na hoście Linux (BLOCKERS).

Instalator MSI dla organizacji: definicja i skrypt budowy w `windows-msi/` (WiX 4, runner Windows),
wdrożenie w `wdrozenie-firmowe.md`.
