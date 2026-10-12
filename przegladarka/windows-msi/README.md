# przegladarka/windows-msi — Instalator MSI Nexus One dla organizacji

## Cel
Definicja pakietu MSI do wdrożeń firmowych (GPO, Intune, SCCM). MSI osadza instalator przeglądarki (`mini_installer.exe` z budowy `win-x64`) i uruchamia go dla całego komputera (`--system-level`); potem instaluje Nexus One
Updater (osadzony `UpdaterSetup.exe`, `--install --system --silent`), który prowadzi kolejne aktualizacje ([Instalator MSI instaluje też Nexus One Updater](../../docs/adr/0076-msi-with-updater.md)). Pakiet nie jest zbudowany
ani podpisany: budowę wykonuje runner Windows z WiX Toolset 4 i certyfikatem podpisu (wiersz „certyfikat Authenticode” w [Blokady](../../BLOCKERS.md)); na hoście Linux nie da się go zbudować.

## Kto korzysta
Zespół wydań (budowa na runnerze Windows) i administratorzy IT organizacji (wdrożenie: [Wdrożenie Nexus One w organizacji](../docs/wdrozenie-firmowe.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz i zasady pakietu | człowiek | tak |
| `nexus-one.wxs` | definicja pakietu WiX 4: instalacja, odinstalowanie, aktualizacja w miejscu | człowiek | tak |
| `build-msi.ps1` | skrypt budowy: wersja MSI z pliku `VERSION`, `wix build`, opcjonalny podpis, suma SHA-256 | człowiek | tak |

## 1. Zasady pakietu

- **Wersja MSI** to `MAJOR.(PATCH-1000).BUILD`, na przykład 156.4.8078 dla przeglądarki 156.0.8078.1004. MSI porównuje tylko trzy pierwsze pola, a numer wydania Nexus mieści się w drugim; `MajorUpgrade` zastępuje starszą wersję.
- **Kod aktualizacji** (`UpgradeCode`) jest stały dla całego produktu; zmiana odłączyłaby nowe pakiety od zainstalowanych.
- **Aktualizacje po instalacji** prowadzi Nexus One Updater ([Automatyczne aktualizacje na Windows](../../docs/adr/0050-windows-auto-update.md)), instalowany razem z przeglądarką (po niej: updater bez zarejestrowanej aplikacji
  sam się odinstalowuje). Parametr `INSTALL_UPDATER=0` (`msiexec /i … INSTALL_UPDATER=0`) pomija updater, gdy aktualizacjami zarządza administrator. Zainstalowany updater wyłącza zasada grupy
  `Software\Policies\Danaco\Update` (`Update{appid}=0`), szablon `nexus-one-updater.admx` z generatora zasad. Kolejne MSI służą do ponownego wdrożenia.
- **Odinstalowanie** z MSI wykonuje polecenie z `UninstallString` w kluczu `HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\Nexus One` (zapisuje je `setup.exe`), więc działa także po aktualizacji przez updater. Nazwa
  klucza wynika z `base_app_name` w łatce `120-windows-install-identity.patch` i wymaga sprawdzenia na pierwszej zbudowanej instalacji.
- **Schemat `nexus`**: komponent `SchematNexus` rejestruje `nexus://` dla komputera (otwieranie odnośników z aplikacji Nexus). Ścieżka `Program Files\Danaco\Nexus One\Application\chrome.exe` wynika z łatki
  `120-windows-install-identity.patch` i wymaga sprawdzenia na pierwszej zbudowanej instalacji.
- Budowa: `pwsh build-msi.ps1 -InstalatorPrzegladarki <mini_installer.exe> -InstalatorAktualizatora <UpdaterSetup.exe> -PlikWersji ..\overrides\chrome\VERSION [-OdciskCertyfikatu <sha1> -ServerZnacznikaCzasu <url>]`.

## Sprzątanie
Pliki `.msi`, `.wixpdb` i `.sha256` powstają w katalogu wyjściowym budowy, nie tutaj; nie dodaje się ich do repozytorium.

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



---

*Koniec dokumentu. przegladarka/windows-msi — Instalator MSI Nexus One dla organizacji

## Cel
Definicja pakietu MSI do wdrożeń firmowych (GPO, Intune, SCCM). MSI osadza instalator przeglądarki (`mini_installer.exe` z budowy `win-x64`) i uruchamia go dla całego komputera (`--system-level`); potem instaluje Nexus One
Updater (osadzony `UpdaterSetup.exe`, `--install --system --silent`), który prowadzi kolejne aktualizacje ([Instalator MSI instaluje też Nexus One Updater](../../docs/adr/0076-msi-with-updater.md)). Pakiet nie jest zbudowany
ani podpisany: budowę wykonuje runner Windows z WiX Toolset 4 i certyfikatem podpisu (wiersz „certyfikat Authenticode” w [Blokady](../../BLOCKERS.md)); na hoście Linux nie da się go zbudować.

## Kto korzysta
Zespół wydań (budowa na runnerze Windows) i administratorzy IT organizacji (wdrożenie: [Wdrożenie Nexus One w organizacji](../docs/wdrozenie-firmowe.md)).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz i zasady pakietu | człowiek | tak |
| `nexus-one.wxs` | definicja pakietu WiX 4: instalacja, odinstalowanie, aktualizacja w miejscu | człowiek | tak |
| `build-msi.ps1` | skrypt budowy: wersja MSI z pliku `VERSION`, `wix build`, opcjonalny podpis, suma SHA-256 | człowiek | tak |

## 1. Zasady pakietu

- **Wersja MSI** to `MAJOR.(PATCH-1000).BUILD`, na przykład 156.4.8078 dla przeglądarki 156.0.8078.1004. MSI porównuje tylko trzy pierwsze pola, a numer wydania Nexus mieści się w drugim; `MajorUpgrade` zastępuje starszą wersję.
- **Kod aktualizacji** (`UpgradeCode`) jest stały dla całego produktu; zmiana odłączyłaby nowe pakiety od zainstalowanych.
- **Aktualizacje po instalacji** prowadzi Nexus One Updater ([Automatyczne aktualizacje na Windows](../../docs/adr/0050-windows-auto-update.md)), instalowany razem z przeglądarką (po niej: updater bez zarejestrowanej aplikacji
  sam się odinstalowuje). Parametr `INSTALL_UPDATER=0` (`msiexec /i … INSTALL_UPDATER=0`) pomija updater, gdy aktualizacjami zarządza administrator. Zainstalowany updater wyłącza zasada grupy
  `Software\Policies\Danaco\Update` (`Update{appid}=0`), szablon `nexus-one-updater.admx` z generatora zasad. Kolejne MSI służą do ponownego wdrożenia.
- **Odinstalowanie** z MSI wykonuje polecenie z `UninstallString` w kluczu `HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\Nexus One` (zapisuje je `setup.exe`), więc działa także po aktualizacji przez updater. Nazwa
  klucza wynika z `base_app_name` w łatce `120-windows-install-identity.patch` i wymaga sprawdzenia na pierwszej zbudowanej instalacji.
- **Schemat `nexus`**: komponent `SchematNexus` rejestruje `nexus://` dla komputera (otwieranie odnośników z aplikacji Nexus). Ścieżka `Program Files\Danaco\Nexus One\Application\chrome.exe` wynika z łatki
  `120-windows-install-identity.patch` i wymaga sprawdzenia na pierwszej zbudowanej instalacji.
- Budowa: `pwsh build-msi.ps1 -InstalatorPrzegladarki <mini_installer.exe> -InstalatorAktualizatora <UpdaterSetup.exe> -PlikWersji ..\overrides\chrome\VERSION [-OdciskCertyfikatu <sha1> -ServerZnacznikaCzasu <url>]`.

## Sprzątanie
Pliki `.msi`, `.wixpdb` i `.sha256` powstają w katalogu wyjściowym budowy, nie tutaj; nie dodaje się ich do repozytorium. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
