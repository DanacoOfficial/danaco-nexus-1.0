# Instalator MSI Nexus One dla organizacji

## Cel
Definicja pakietu MSI do wdrożeń firmowych (GPO, Intune, SCCM). MSI osadza instalator przeglądarki
(`mini_installer.exe` z budowy `win-x64`) i uruchamia go dla całego komputera (`--system-level`).
Pakiet nie jest zbudowany ani podpisany: budowę wykonuje runner Windows z WiX Toolset 4 i certyfikatem podpisu
(B-05); na hoście Linux nie da się go zbudować.

## Kto korzysta
Zespół wydań (budowa na runnerze Windows) i administratorzy IT organizacji (wdrożenie, `docs/wdrozenie-firmowe.md`).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `nexus-one.wxs` | definicja pakietu WiX 4: instalacja, odinstalowanie, aktualizacja w miejscu | ręcznie | tak |
| `build-msi.ps1` | skrypt budowy: wersja MSI z pliku `VERSION`, `wix build`, opcjonalny podpis, suma SHA-256 | ręcznie | tak |

## Zasady
- **Wersja MSI** to `MAJOR.(PATCH-1000).BUILD`, na przykład 154.4.8037 dla przeglądarki 154.0.8037.1004. MSI porównuje
  tylko trzy pierwsze pola, a numer wydania Nexus mieści się w drugim; `MajorUpgrade` zastępuje starszą wersję.
- **Kod aktualizacji** (`UpgradeCode`) jest stały dla całego produktu; zmiana odłączyłaby nowe pakiety od zainstalowanych.
- **Aktualizacje po instalacji** prowadzi Nexus One Updater (ADR-0050); kolejne MSI są potrzebne tylko do ponownego
  wdrożenia.
- **Odinstalowanie** z MSI wykonuje polecenie z `UninstallString` w kluczu
  `HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\Nexus One` (zapisuje je `setup.exe`), więc działa także po
  aktualizacji przez updater. Nazwa klucza wynika z `base_app_name` w łatce 120 i wymaga sprawdzenia na pierwszej
  zbudowanej instalacji.
- **Schemat `nexus`**: komponent `SchematNexus` rejestruje `nexus://` dla komputera (otwieranie odnośników z aplikacji
  Nexus). Ścieżka `Program Files\Danaco\Nexus One\Application\chrome.exe` wynika z łatki 120 i wymaga sprawdzenia na
  pierwszej zbudowanej instalacji.
- Budowa: `pwsh build-msi.ps1 -InstalatorPrzegladarki <mini_installer.exe> -PlikWersji ..\overrides\chrome\VERSION
  [-OdciskCertyfikatu <sha1> -ServerZnacznikaCzasu <url>]`.

## Sprzątanie
Pliki `.msi`, `.wixpdb` i `.sha256` powstają w katalogu wyjściowym budowy, nie tutaj; nie dodaje się ich do repozytorium.
