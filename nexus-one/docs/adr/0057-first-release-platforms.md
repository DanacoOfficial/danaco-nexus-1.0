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
| **Status decyzji** | Proponowana; wybór wariantu należy do właściciela |
| **Odbiorcy** | właściciel produktu · wydawca przeglądarki |
| **Przeznaczenie** | Opisuje stan przygotowania architektur ARM i trzy warianty zakresu pierwszego wydania z rekomendacją. |
| **Zakres** | stan repozytorium dla Windows ARM64 i Linux arm64, warianty, rekomendacja, pytanie do właściciela |
| **Poza zakresem** | AppImage — [Brak formatu AppImage](0052-no-appimage.md); macOS — [Budowa, podpis i notaryzacja na macOS](0056-macos-build-and-signing.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](../../DECISIONS.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](0040-owner-decisions-2026-09-30.md) · [Brak formatu AppImage](0052-no-appimage.md) · [Budowa Windows na serwerze Linux i maszyna testowa Windows](0039-windows-cross-build-and-test-machine.md) · [Blokady](../../BLOCKERS.md) |
| **Źródła normatywne** | `przegladarka/build/args/win-arm64.gn` · `przegladarka/build/args/linux-arm64.gn` · `przegladarka/scripts/package-windows.sh` · `przegladarka/scripts/package.sh` · `infrastruktura/deploy/publish-windows.sh` · `infrastruktura/deploy/publish-packages.sh` |
| **Zasada nadrzędna** | Do decyzji właściciela pierwsze wydanie obejmuje architektury x64 i arm64 na macOS oraz x64 na Windows i Linuksie. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Stan repozytorium](#2-stan-repozytorium)
3. [Warianty](#3-warianty)
4. [Rekomendacja](#4-rekomendacja)
5. [Do właściciela](#5-do-właściciela)

---

## 1. Kontekst

[Wymagania produktu](../architecture/prd.md) wymieniają Windows x64 i ARM64, macOS x64 i arm64 oraz Linux x64. Decyzje właściciela z
2026-09-30 ([Decyzje właściciela z 30.09.2026](0040-owner-decisions-2026-09-30.md)) wymieniają Linux, Windows, macOS i Android bez
architektur. W repozytorium są `win-arm64.gn` i `linux-arm64.gn`; formaty Linuksa określa
[Brak formatu AppImage](0052-no-appimage.md).

---

## 2. Stan repozytorium

| Wariant | Argumenty GN | Budowa | Pakiet | Publikacja |
|---|---|---|---|---|
| Windows ARM64 | `win-arm64.gn` | krzyżowa na serwerze; pakiet MSVC ma biblioteki arm64, profil PGO pobiera hak gclient; cele `chrome`, `mini_installer`, `updater` | `package-windows.sh --variant win-arm64` (`NexusOne-<wersja>-win-arm64.exe`, `NexusOneSetup-arm64.exe`, `SHA256SUMS-win-arm64`) | `publish-windows.sh` publikuje tylko win-x64; serwer aktualizacji rozpoznaje `arm64` |
| Linux arm64 | `linux-arm64.gn` | krzyżowa; drzewo budowy nie ma sysrootu arm64 (są amd64 i i386); potrzebne `NEXUS_TARGET_CPU=x64,arm64 scripts/sync.sh` | `package.sh linux-arm64` (`.tar.xz`, `.deb`, `.rpm`; architektura arm64 i aarch64 była już obsłużona) | `publish-packages.sh` tworzy tylko indeks `binary-amd64` |

Żadna z dwóch budów ani uruchomienie na sprzęcie ARM nie zostały sprawdzone; nie ma maszyny testowej Windows ARM64 ani urządzenia z
Linuksem arm64 (strefa `windows` to x64 w KVM).

---

## 3. Warianty

| Wariant | Zakres | Wymaga |
|---|---|---|
| 1 | pierwsze wydanie bez ARM: Linux x64, Windows x64, macOS, Android; Windows na ARM uruchamia x64 w emulacji, a Linux arm64 jest rzadki na komputerach osobistych | wykreślenia ARM z wymagań albo przesunięcia na wydanie późniejsze |
| 2 | Windows ARM64 w pierwszym wydaniu, Linux arm64 później | maszyny do prób (Windows 11 ARM) i rozszerzenia `publish-windows.sh` o drugi wariant |
| 3 | oba ARM | dodatkowo sysrootu arm64 (pobranie), urządzenia do prób Linuksa arm64 i rozszerzenia `publish-packages.sh` o `binary-arm64` |

---

## 4. Rekomendacja

Wariant 1 dla pierwszego wydania; Windows ARM64 jako pierwszy kolejny krok (kod pakowania jest gotowy), Linux arm64 po zgłoszeniu
potrzeby.

---

## 5. Do właściciela

Wybór wariantu. Dla wariantów 2 i 3: dostęp do sprzętu ARM do prób ([Blokady](../../BLOCKERS.md)).

---

*Koniec dokumentu. Platformy i formaty pierwszego wydania: Windows ARM64 i Linux arm64 — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
