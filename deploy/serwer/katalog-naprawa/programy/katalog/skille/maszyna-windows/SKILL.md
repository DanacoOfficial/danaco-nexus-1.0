---
name: maszyna-windows
description: Maszyna testowa Windows 11 (kontener dockur/windows, QEMU/KVM) na serwerze Danaco — uruchamianie i przeklikiwanie programów Windows (.exe, instalatory, przeglądarki), zrzuty ekranu, mysz i klawiatura przez VNC, PowerShell przez SSH, folder wymiany plików z hostem. Sięgaj po ten skill, gdy program zbudowany na serwerze trzeba sprawdzić na prawdziwym Windows, a Wine nie wystarcza, gdy pada „przetestuj na Windows”, „zrzut ekranu aplikacji na Windows”, „uruchom instalator”. Działa z konta serwera z dostępem do Dockera, nie z piaskownicy run_program.
---

# maszyna-windows — Windows 11 do testów programów

## 1. Do czego służy i kiedy NIE używać

Polecenie `maszyna-windows` steruje kontenerem `maszyna-windows` (obraz `dockurr/windows`), w którym
QEMU/KVM uruchamia Windows 11 Enterprise Evaluation (4 CPU, 8 GB RAM, dysk 64 GB). To prawdziwy Windows:
sprawdza instalator, rejestr, sterowniki okien i zachowanie programu tak, jak zobaczy je klient.

Kiedy NIE używać:
- **Program da się sprawdzić pod Wine** (konsolowy `.exe`, prosty instalator NSIS) — skill
  `windows-krzyzowo-z-linuksa` (`wine`) startuje w sekundy, maszyna potrzebuje minut.
- **Piaskownica `run_program`** — nie ma w niej Dockera, `/dev/kvm` ani sieci serwera (porty maszyny
  są na 127.0.0.1 hosta), więc polecenie tam nie zadziała. Maszyną steruje konto serwera.
- **Długotrwała usługa** — wersja ewaluacyjna wygasa po 90 dniach, maszyna służy tylko do testów.

## 2. Ścieżki i porty

| Element | Wartość |
|---|---|
| Polecenie | `/danaco/programy/bin/maszyna-windows` (dowiązanie do skryptu w `kod/maszyna-windows`) |
| Katalog | `/danaco/programy/kod/maszyna-windows` (`compose.yaml`, `oem/install.bat`, `dysk/`, `wymiana/`, `README.md`, `WERSJA`) |
| Folder wymiany | `/danaco/programy/kod/maszyna-windows/wymiana` — w Windows `\\host.lan\Data` (skrót „Shared” na pulpicie) |
| Porty (tylko 127.0.0.1) | 18006 podgląd w przeglądarce, 15900 VNC, 13389 RDP, 12222 SSH |
| Hasło konta Windows | plik sekretów konta admin `maszyna-windows.env` (zmienna `MASZYNA_WINDOWS_SEKRETY` wskazuje inny) — nie wypisuj go |

Wymagania: konto w grupie `docker` (skrypt sam przełącza się przez `sg docker`), `/dev/kvm`,
`vncdo` w PATH (vncdotool) i klucz techniczny `~/.ssh/serwery_ed25519` dla `ssh`.

## 3. Polecenia

| Polecenie | Działanie |
|---|---|
| `maszyna-windows start` | uruchamia kontener; pierwszy start instaluje Windows (ok. 15 min) |
| `maszyna-windows stop` | zamyka Windows i zatrzymuje kontener (do 2 min) |
| `maszyna-windows stan` | stan kontenera i ostatnie wiersze dziennika (domyślne polecenie) |
| `maszyna-windows ekran plik.png` | zrzut ekranu Windows przez VNC |
| `maszyna-windows vnc <polecenia vncdo>` | mysz i klawiatura, np. `move 640 400 click 1`, `type tekst`, `key enter`, `key ctrl-l` |
| `maszyna-windows ssh '<PowerShell>'` | polecenie PowerShell w Windows przez OpenSSH |
| `maszyna-windows wymiana` | wypisuje katalog hosta widoczny w Windows |

## 4. Przepisy

Sprawdzone 2026-10-01 na działającej maszynie: `maszyna-windows ekran` zapisuje PNG 1280x800,
`maszyna-windows ssh 'hostname; $PSVersionTable.PSVersion.ToString()'` zwraca nazwę maszyny i PowerShell 5.1
(ostrzeżenie OpenSSH o algorytmie post-kwantowym jest niegroźne).

### Przepis 1 — instalator z serwera, uruchomienie i zrzut ekranu — WZORZEC

```bash
maszyna-windows stan | head -1                     # „maszyna-windows Up …”, inaczej: maszyna-windows start
cp dist/Instalator.exe "$(maszyna-windows wymiana)/"
maszyna-windows ssh 'Start-Process \\host.lan\Data\Instalator.exe -ArgumentList "/S" -Wait'
maszyna-windows ssh 'Get-ChildItem "C:\Program Files" | Select-Object Name'
maszyna-windows ekran ekran.png                     # obejrzyj zrzut przed kolejnym kliknięciem
```

### Przepis 2 — klikanie w oknie — WZORZEC

```bash
maszyna-windows ekran przed.png
maszyna-windows vnc move 640 400 click 1
maszyna-windows vnc type "Danaco" key enter
maszyna-windows ekran po.png
```

Współrzędne odczytuj ze zrzutu; po każdej akcji rób nowy zrzut, bo okna Windows pojawiają się z opóźnieniem.

## 5. Pułapki

- Pierwszy `start` po usunięciu `dysk/` to pełna instalacja Windows — sprawdzaj postęp `stan` albo
  podglądem na porcie 18006, zanim zaczniesz `ssh`.
- `ssh` działa dopiero po pierwszym logowaniu (`oem/install.bat` instaluje OpenSSH z kluczem technicznym).
- Po 90 dniach Windows ewaluacyjny wygasa: nowa instalacja (usuń zawartość `dysk/` i `maszyna-windows start`)
  albo klucz licencyjny.
- Maszyna zajmuje 8 GB RAM i 4 rdzenie — po testach `maszyna-windows stop`.
