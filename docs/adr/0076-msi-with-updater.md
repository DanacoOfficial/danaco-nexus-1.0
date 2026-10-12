# ADR-0076: Instalator MSI instaluje też Nexus One Updater (wyłączalny zasadą grupy)

- Status: zaakceptowana (decyzja właściciela z 12.10.2026, pozycja 51 rejestru); MSI niezbudowany i niesprawdzony na Windowsie
- Data: 2026-10-12
- Powiązane: ADR-0050 (aktualizacje Windows), ADR-0061 (szablony i MSI), ADR-0075

## Kontekst
ADR-0061 zostawiał pytanie, czy MSI ma instalować updater razem z przeglądarką. Decyzja 51: tak, z możliwością wyłączenia
zasadą grupy.

## Decyzja
- `windows-msi/nexus-one.wxs` osadza dodatkowo `UpdaterSetup.exe` (bez oznaczenia aplikacji; `build-msi.ps1 -InstalatorAktualizatora`)
  i uruchamia go po przeglądarce: `--install --system --silent`. Kolejność ma znaczenie: updater bez zarejestrowanej
  aplikacji sam się odinstalowuje, a przeglądarka rejestruje się w nim sama (`Clients\<appid>`, łatka 180). Błąd instalacji
  updatera przerywa MSI (`Return="check"`), żeby komputer nie został bez aktualizacji bez wiedzy administratora.
- Wyłączenie przy wdrożeniu: parametr `INSTALL_UPDATER=0`. Wyłączenie po instalacji: zasada grupy updatera
  `Software\Policies\Danaco\Update` (`Update{8a4e2b91-5c3d-4f76-a1e8-6b9d0c2f4e37}`: 0 wyłączone, 1 włączone, 2 tylko
  ręczne, 3 tylko automatyczne; `UpdateDefault`; `AutoUpdateCheckPeriodMinutes`). Nazwy wartości i klucz wzięto z kodu
  Chromium Updater 156.0.8078.25 (`policy_manager.cc`, `win_constants.h`; nazwa firmy „Danaco” z łatki 080). Generator
  zasad zapisuje je w osobnym szablonie `nexus-one-updater.admx` (klasa Machine).
- Odrzucono wariant, w którym MSI osadza oznaczony `NexusOneSetup.exe` (instalator online, bundle Burn): MSI ma działać
  bez dostępu do serwera aktualizacji w chwili instalacji, a przeglądarkę instaluje osadzony `mini_installer.exe`.

## Konsekwencje
- Niesprawdzone: parametry wiersza poleceń `UpdaterSetup.exe` (zgodne z kodem 156: `install`, `system`, `silent`),
  zachowanie `Return="check"` przy zainstalowanym już updaterze, samoodinstalowanie updatera po usunięciu MSI, działanie zasad
  updatera (Chromium Updater stosuje zasady komputera tylko na komputerach domenowych lub zarządzanych). Wymaga budowy
  na maszynie Windows (B-05 podpis `UpdaterSetup.exe`).
- Updater opiera się na łatkach 080 i 180 (własne identyfikatory COM, rejestracja aplikacji; ADR-0050), też niezbudowanych.
