<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0057-first-release-platforms.md -->
<!-- Responsibility:   Documents 0057-first-release-platforms.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Platformy i formaty pierwszego wydania: Windows ARM64 i Linux arm64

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
| **Tytuł** | Platformy i formaty pierwszego wydania: Windows ARM64 i Linux arm64 |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzja właściciela z 12.10.2026): pierwsze wydanie to Windows x64 i Android; Linux, architektury ARM64 i macOS później |
| **Odbiorcy** | właściciel produktu · wydawca przeglądarki |
| **Przeznaczenie** | Ustala zakres pierwszego wydania (Windows x64 i Android) i opisuje stan przygotowania pozostałych platform, w tym architektur ARM, oraz stan już opublikowanych pakietów Linux. |
| **Zakres** | zakres pierwszego wydania, stan repozytorium dla Windows ARM64 i Linux arm64, warianty rozważone, decyzja, skutki dla skryptów wydań i katalogu pobierania |
| **Poza zakresem** | AppImage — [Brak formatu AppImage](0052-no-appimage.md); macOS — [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](0040-owner-decisions.md) · [Brak formatu AppImage](0052-no-appimage.md) · [Budowa Windows na serwerze Linux i maszyna testowa Windows](0039-windows-cross-build-and-test-machine.md) · Blokady |
| **Źródła normatywne** | `przegladarka/build/args/win-arm64.gn` · `przegladarka/build/args/linux-arm64.gn` · `przegladarka/scripts/package-windows.sh` · `przegladarka/scripts/package.sh` · `infrastruktura/deploy/publish-windows.sh` · `infrastruktura/deploy/publish-packages.sh` |
| **Zasada nadrzędna** | Pierwsze wydanie obejmuje Windows x64 i Android; kod i pakiety pozostałych platform zostają w repozytorium, ale nie są częścią pierwszego wydania. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Stan repozytorium](#2-stan-repozytorium)
3. [Warianty](#3-warianty)
4. [Decyzja właściciela](#4-decyzja-właściciela)
5. [Skutki dla wydań i stan opublikowanych pakietów](#5-skutki-dla-wydań-i-stan-opublikowanych-pakietów)

## 1. Kontekst

[Wymagania produktu](../../architecture/nexus-one/architecture/prd.md) wymieniają Windows x64 i ARM64, macOS x64 i arm64 oraz Linux x64. Decyzje właściciela z
2026-09-30 ([Decyzje właściciela z 30.09.2026](0040-owner-decisions.md)) wymieniają Linux, Windows, macOS i Android bez
architektur. W repozytorium są `win-arm64.gn` i `linux-arm64.gn`; formaty Linuksa określa
[Brak formatu AppImage](0052-no-appimage.md).

---

## 2. Stan repozytorium

| Wariant | Argumenty GN | Budowa | Pakiet | Publikacja |
|---|---|---|---|---|
| Windows ARM64 | `win-arm64.gn` | krzyżowa na serwerze; pakiet MSVC ma biblioteki arm64, profil PGO pobiera hak gclient; cele `chrome`, `mini_installer`, `updater` | `package-windows.sh --variant win-arm64` (`NexusOne-<wersja>-win-arm64.exe`, `NexusOneSetup-arm64.exe`, `SHA256SUMS-win-arm64`) | `publish-windows.sh` publikuje tylko win-x64; serwer aktualizacji rozpoznaje `arm64` |
| Linux arm64 | `linux-arm64.gn` | krzyżowa; drzewo budowy nie ma sysrootu arm64 (są amd64 i i386); potrzebne `DANACO_NEXUS_1_TARGET_CPU=x64,arm64 scripts/sync.sh` | `package.sh linux-arm64` (`.tar.xz`, `.deb`, `.rpm`; architektura arm64 i aarch64 była już obsłużona) | `publish-packages.sh` tworzy tylko indeks `binary-amd64` |

Żadna z dwóch budów ani uruchomienie na sprzęcie ARM nie zostały sprawdzone; nie ma maszyny testowej Windows ARM64 ani urządzenia z
Linuksem arm64 (strefa `windows` to x64 w KVM).

---

## 3. Warianty

| Wariant | Zakres | Wymaga |
|---|---|---|
| Pierwsze wydanie bez ARM | pierwsze wydanie bez ARM: Linux x64, Windows x64, macOS, Android; Windows na ARM uruchamia x64 w emulacji, a Linux arm64 jest rzadki na komputerach osobistych | wykreślenia ARM z wymagań albo przesunięcia na wydanie późniejsze |
| Windows ARM64 w pierwszym wydaniu | Windows ARM64 w pierwszym wydaniu, Linux arm64 później | maszyny do prób (Windows 11 ARM) i rozszerzenia `publish-windows.sh` o drugi wariant |
| Oba ARM w pierwszym wydaniu | oba ARM | dodatkowo sysrootu arm64 (pobranie), urządzenia do prób Linuksa arm64 i rozszerzenia `publish-packages.sh` o `binary-arm64` |

---

## 4. Decyzja właściciela

Pierwsze wydanie obejmuje Windows x64 i Android (12.10.2026). Linux (x64 i arm64), Windows ARM64 i macOS (x64 i arm64) wchodzą w późniejszych wydaniach; warianty ARM zostają do czasu zdobycia sprzętu do prób
(Blokady). Z wariantów powyżej wybrano rozwiązanie węższe niż wariant „Pierwsze wydanie bez ARM”: do pierwszego wydania nie należy też Linux ani macOS.

---

## 5. Skutki dla wydań i stan opublikowanych pakietów

- Skrypty `publish-packages.sh` (Linux), `package-macos.sh` i opis ARM zostają w kodzie bez zmian; nie są częścią pierwszego wydania i nie uruchamia się ich przy jego publikacji.
- Wykaz pobrań dla strony produktu (`wydania.json`, `catalog-releases.py strona`) obejmuje pliki Windows (`publish-windows.sh`) i Androida (`publish-android.sh`, [Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](0077-android-apk-publication.md)); wpisy Linux i macOS pojawią się dopiero z ich wydaniami, więc strona produktu na początku pokazuje pobieranie tylko dla Windows i Androida.
- Android jest dystrybuowany przez Google Play (ścieżka wewnętrzna) i jako APK z serwera (Android — plan); opublikowanie wymaga zasobów z Blokady. Do wysyłki do Google Play jest `publish-play.sh`, a plik APK na serwer publikuje `publish-android.sh` (staging i production, wpis w wykazie pobrań przez `catalog-releases.py strona`; napisane 2026-10-12, nieuruchomione).
- Stan na 12.10.2026: repozytorium apt i dnf Nexus One leży w katalogu `releases/nexus-one/repo` i do tego dnia było serwowane przez serwer aktualizacji pod `https://api.danaco-nexus.pl/nexus-one2/update/repo/` (odpowiedź 200 dla `nexus-one.repo`).
  Zawiera pakiety `.deb` 154.0.8037.57, 154.0.8037.1002 i 154.0.8037.1003 oraz `.rpm` 154.0.8037.1002 i 154.0.8037.1003, podpisane kluczem OpenPGP pakietów. Wydania 1004 i nowszego tam nie ma, a katalog wydań Omaha obu etapów jest pusty.
  Właściciel rozstrzygnął (pozycja 71, 12.10.2026), że repozytorium jest niedostępne publicznie do wydania Linuksa, a pakiety zostają na serwerze: serwer Caddy platformy odpowiada 404 na ścieżki Linuksa pod tym adresem, a `windows/`, `android/` i `wydania.json` zostają
  ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](0078-package-repository-not-public.md)); żaden plik nie został usunięty.

---

*Koniec dokumentu. Platformy i formaty pierwszego wydania: Windows ARM64 i Linux arm64 — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
