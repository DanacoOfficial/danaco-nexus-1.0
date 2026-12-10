<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/docs/packaging.md -->
<!-- Responsibility:   Documents packaging.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Pakowanie przeglądarki

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Pakowanie przeglądarki |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | autor wydań · administrator serwera budującego |
| **Przeznaczenie** | Opisuje budowę i pakowanie Nexus One dla Linuksa, Windows, macOS i Androida, nazwy wyników, podpisy oraz stan, w jakim każda platforma jest zbudowana. |
| **Zakres** | pakiety Linux, instalator Windows, Windows ARM64, Linux arm64, macOS, Android, nowa wersja Chromium, instalator MSI |
| **Poza zakresem** | publikacja wydań na etapy — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md); decyzje o platformach — [Platformy i formaty pierwszego wydania](../../../docs/adr/nexus-one/0057-first-release-platforms.md) |
| **Dokument nadrzędny** | [Przeglądarka Nexus One](../README.md) |
| **Dokumenty powiązane** | [Kontrola wydań](../../../docs/runbooks/nexus-one/check-releases.md) · [Budowa, podpis i notaryzacja na macOS](../../../docs/adr/nexus-one/0056-macos-build-and-signing.md) · [Automatyczne aktualizacje na Windows](../../../docs/adr/nexus-one/0050-windows-auto-update.md) · Plan wersji Android · Blokady |
| **Źródła normatywne** | `apps/nexus-one-browser/scripts/package.sh` · `apps/nexus-one-browser/scripts/package-windows.sh` · `apps/nexus-one-browser/scripts/package-macos.sh` · `apps/nexus-one-browser/scripts/package-android.sh` · `apps/nexus-one-browser/scripts/sign-windows.sh` |
| **Zasada nadrzędna** | Wersja pakietu wynika z wersji Chromium i numeru wydania Nexus, a każdy instalator Windows ma wyższą wersję niż zainstalowana. |

---

## Spis treści

1. [Linux (x64, arm64)](#1-linux-x64-arm64)
2. [Windows (x64)](#2-windows-x64)
3. [Windows ARM64](#3-windows-arm64)
4. [Linux arm64](#4-linux-arm64)
5. [macOS](#5-macos)
6. [Android](#6-android)
7. [Nowa wersja Chromium](#7-nowa-wersja-chromium)
8. [Instalator MSI dla organizacji](#8-instalator-msi-dla-organizacji)

---

## 1. Linux (x64, arm64)

Linux, Windows ARM64 i macOS nie należą do pierwszego wydania (Windows x64 i Android, [Platformy i formaty pierwszego wydania](../../../docs/adr/nexus-one/0057-first-release-platforms.md)); skrypty i pakiety zostają w repozytorium.

```bash
scripts/build.sh linux-x64 chrome chrome_sandbox
scripts/package.sh linux-x64 ../dist
```

Wynik w `../dist`:

- `nexus-one-<wersja>-amd64.tar.xz`: katalog `nexus-one/` do rozpakowania w `/opt`;
- `nexus-one_<wersja>_amd64.deb`: instaluje `/opt/nexus-one`, `/usr/bin/nexus-one`, wpis `.desktop` (także obsługa `nexus://`) i ikony; `postinst` ustawia setuid na `chrome-sandbox` i rejestruje przeglądarkę jako `x-www-browser`;
- `SHA256SUMS-amd64`.

Wersja pakietu to wersja produktu z `overrides/chrome/VERSION`: MAJOR.MINOR.BUILD Chromium (`CHROMIUM_VERSION`) i PATCH Nexus = 1000 + numer wydania Nexus na tej bazie (1001, 1002 i kolejne). Każdy instalator Windows musi mieć
wyższą wersję niż zainstalowana, bo instalator tej samej wersji nie podmienia plików. Pakiet `.deb` dla wariantu `*-testing` (budowa komponentowa) zawiera biblioteki `*.so` i służy tylko do prób; wydania są budowane wariantem
`linux-x64` (`is_official_build=true`).

Format AppImage nie jest wytwarzany ([Brak formatu AppImage](../../../docs/adr/nexus-one/0052-no-appimage.md)): Linux dostaje `.deb`, `.rpm` i `.tar.xz`.

---

## 2. Windows (x64)

Budowa krzyżowa na hoście serwera ([Budowa Windows na serwerze Linux i maszyna testowa Windows](../../../docs/adr/nexus-one/0039-windows-cross-build-and-test-machine.md)): `scripts/build.sh win-x64 mini_installer` oraz cel
metainstalatora aktualizatora (`UpdaterSetup.exe`), a na hoście narzędzie oznaczania `chrome/updater/tools:tag_exe` (`out/linux-x64/tag_exe`, zmienna `DANACO_NEXUS_1_TAG_TOOL`). Potem:

```bash
scripts/package-windows.sh [--require-signature] ../dist
```

Wynik w `../dist/windows`:

- `NexusOne-<wersja>-win-x64.exe`: instalator przeglądarki (`mini_installer.exe`), z którego `deploy/publish-windows.sh` składa pakiet CRX3 dla aktualizatora;
- `NexusOneSetup.exe`: metainstalator Nexus One Updater oznaczony identyfikatorem przeglądarki ([Automatyczne aktualizacje na Windows](../../../docs/adr/nexus-one/0050-windows-auto-update.md)); jedyny plik, który pobiera użytkownik;
  instaluje aktualizator i pobiera aktualną wersję przeglądarki z serwera aktualizacji;
- `SHA256SUMS-win-x64`.

Podpis Authenticode wykonuje `scripts/sign-windows.sh` (`osslsigncode`, certyfikat PKCS#12 i plik hasła ze ścieżek `DANACO_NEXUS_1_ONE_AUTHENTICODE_PFX` i `DANACO_NEXUS_1_ONE_AUTHENTICODE_PASSWORD_FILE`, domyślnie w
`$DANACO_NEXUS_1_SECRETS_DIR/nexus-one/`). Certyfikat jest opcjonalny ([Windows bez podpisu Authenticode do czasu certyfikatu](../../../docs/adr/nexus-one/0080-windows-unsigned-release.md)): bez niego pakiet powstaje niepodpisany z ostrzeżeniem, a metainstalator dostaje podpis nośnikowy tylko na oznaczenie (certyfikat jednorazowy, niezaufany); `--require-signature` wymusza prawdziwy podpis. Oznaczenie metainstalatora jest zapisywane po podpisie. Pliki wewnątrz
archiwum metainstalatora (aktualizator) ten skrypt nie podpisuje; to ograniczenie opisuje wiersz „certyfikat Authenticode” w Blokady.

---

## 3. Windows ARM64

`scripts/build.sh win-arm64 chrome mini_installer updater`, potem `scripts/package-windows.sh --variant win-arm64` (`NexusOne-<wersja>-win-arm64.exe`, `NexusOneSetup-arm64.exe`, `SHA256SUMS-win-arm64`). Nie zbudowano;
publikowany jest tylko win-x64 ([Platformy i formaty pierwszego wydania](../../../docs/adr/nexus-one/0057-first-release-platforms.md)).

---

## 4. Linux arm64

Drzewo musi mieć sysroot arm64: `DANACO_NEXUS_1_TARGET_CPU=x64,arm64 scripts/sync.sh`. Potem `scripts/build.sh linux-arm64 chrome chrome_sandbox` i `scripts/package.sh linux-arm64` (nazwy z `arm64` i `aarch64`). Nie zbudowano.

---

## 5. macOS

Budowa na Macu ([Budowa, podpis i notaryzacja na macOS](../../../docs/adr/nexus-one/0056-macos-build-and-signing.md)):

```bash
scripts/build.sh mac-arm64 chrome chrome/installer/mac
scripts/package-macos.sh [--require-signature] mac-arm64 ../dist
```

Wynik w `../dist/macos`: `NexusOne-<wersja>-mac-arm64.dmg` i `SHA256SUMS-mac-arm64`. Podpis Developer ID i notaryzację robi potok Chromium (`chrome/installer/mac/sign_chrome.py`); sekrety to pliki
(`apple-developer-id.p12`, `apple-developer-id-haslo`, `apple-notary.p8`, `apple-notary.env` albo ścieżki `DANACO_NEXUS_1_ONE_APPLE_*`). Bez certyfikatu powstaje podpis ad hoc (tylko dla tego Maca). Wymaga komputera z macOS i konta
Apple Developer (wiersz „komputer Mac i konto Apple Developer” w Blokady). Nie zbudowano.

---

## 6. Android

Plan: [Decyzje właściciela z 30.09.2026](../../../docs/adr/nexus-one/0040-owner-decisions.md) i Plan wersji Android.

```bash
scripts/build.sh android-arm64 chrome_public_apk chrome_public_bundle
scripts/package-android.sh [--require-signature] android-arm64 ../dist
scripts/publish-play.sh ../dist/android/NexusOne-<wersja>-android-arm64.aab   # wersja robocza ścieżki wewnętrznej
../tools/nexus-one-stack/scripts/publish-android.sh staging ../dist/android      # plik APK na serwer: staging, potem production
```

Wynik w `../dist/android`: APK (klucz wydania), AAB (klucz wysyłkowy) i `SHA256SUMS-android-arm64`. APK na serwer publikuje `tools/nexus-one-stack/scripts/publish-android.sh`
([Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](../../../docs/adr/nexus-one/0077-android-apk-publication.md)); AAB trafia do Google Play przez `publish-play.sh`. Klucze i konto usługi Google Play to pliki (`DANACO_NEXUS_1_ONE_ANDROID_*`, `DANACO_NEXUS_1_ONE_PLAY_KEY`). Nie zbudowano
(pierwszy etap planu Androida niewykonany; wiersz „Android” w Blokady).

---

## 7. Nowa wersja Chromium

`scripts/update-chromium.py check|conflicts <wersja>|bump <wersja>` ([Procedura przejścia na nową wersję Chromium](../../../docs/adr/nexus-one/0058-chromium-update-procedure.md)).

---

## 8. Instalator MSI dla organizacji

Definicja i skrypt budowy w [Instalator MSI Nexus One](../windows-msi/README.md) (WiX 4, runner Windows); wdrożenie opisuje [Wdrożenie Nexus One w organizacji](deployment-letterhead.md)
([Szablony zasad i instalator MSI dla administratorów IT](../../../docs/adr/nexus-one/0061-enterprise-deployment-templates.md)).

---

*Koniec dokumentu. Pakowanie przeglądarki — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
