# ADR-0057: Platformy i formaty pierwszego wydania (Windows ARM64, Linux arm64)

- Status: proponowana (pytanie P-02 audytu do właściciela)
- Data: 2026-10-11

## Kontekst
PRD §4 (Platformy) wymienia Windows x64/ARM64, macOS x64/arm64 i Linux x64 (deb, rpm, AppImage). ADR-0040 wymienia Linux, Windows,
macOS i Android bez architektur. ADR-0052 (proponowana) wyłącza AppImage. W repozytorium były tylko `win-arm64.gn` i
`linux-arm64.gn` bez drogi do pakietu.

## Stan repozytorium (11.10.2026)
| Wariant | Argumenty GN | Budowa | Pakiet | Publikacja |
|---|---|---|---|---|
| Windows ARM64 | `win-arm64.gn` (opisana droga budowy) | krzyżowa na serwerze; pakiet MSVC ma biblioteki arm64, profil PGO pobiera hak gclient; cele `chrome mini_installer updater` | `package-windows.sh --variant win-arm64` (`NexusOne-<wersja>-win-arm64.exe`, `NexusOneSetup-arm64.exe`, `SHA256SUMS-win-arm64`) | `publish-windows.sh` publikuje tylko win-x64; serwer aktualizacji rozpoznaje `arm64` |
| Linux arm64 | `linux-arm64.gn` | krzyżowa; **drzewo budowy nie ma sysrootu arm64** (są amd64 i i386); potrzebne `NEXUS_TARGET_CPU=x64,arm64 scripts/sync.sh` | `package.sh linux-arm64` (.tar.xz, .deb, .rpm; architektura arm64/aarch64 była już obsłużona) | `publish-packages.sh` tworzy tylko indeks `binary-amd64` |
| AppImage | — | — | brak (ADR-0052) | — |

Nie sprawdzono żadnej z dwóch budów ani uruchomienia na sprzęcie ARM; nie ma maszyny testowej Windows ARM64 ani urządzenia
z Linuksem arm64 (strefa `windows` to x64 w KVM).

## Warianty
1. **Pierwsze wydanie bez ARM**: Linux x64, Windows x64, macOS, Android. Windows na ARM uruchamia x64 w emulacji, a Linux arm64 jest
   rzadki na komputerach osobistych. Wykreślić ARM z PRD §4 albo przesunąć na wydanie późniejsze.
2. **Windows ARM64 w pierwszym wydaniu**, Linux arm64 później: wymaga maszyny do prób (Windows 11 ARM) i rozszerzenia
   `publish-windows.sh` o drugi wariant.
3. **Oba ARM**: dodatkowo sysroot arm64 (pobranie) i urządzenie do prób Linuksa arm64, rozszerzenie `publish-packages.sh`
   o `binary-arm64`.

## Rekomendacja
Wariant 1 dla pierwszego wydania; Windows ARM64 jako pierwszy kolejny krok (kod pakowania jest gotowy), Linux arm64 po zgłoszeniu
potrzeby. AppImage zgodnie z ADR-0052 (przyjęta 12.10.2026) nie jest wytwarzany; PRD §4 poprawiony.

## Do właściciela
Wybór wariantu. Dla 2 i 3: dostęp do sprzętu ARM do prób (`BLOCKERS.md` B-17).
