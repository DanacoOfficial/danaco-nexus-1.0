# ADR-0039: Budowa Windows na serwerze Linux i maszyna testowa Windows

- Status: zaakceptowana
- Data: 2026-09-30

## Kontekst
Właściciel pracuje na Windows; wersja tylko na Linux nie wystarcza. Chromium buduje Windows
krzyżowo z Linuksa (`docs/win_cross.md`), ale wymaga pakietu narzędzi Microsoftu (MSVC, Windows
SDK z Debugging Tools) w układzie `package_from_installed.py`, który normalnie powstaje na
maszynie z Windows. Do sprawdzania uruchomienia i klikania aplikacji potrzebny jest ekran Windows.

## Decyzja
- Narzędzia to zasób serwera w `/danaco-nexus/danaco-programs/kod/msvc` (nie w projekcie):
  MSVC 14.51 z VS 2026 pobrany od Microsoftu przez msvc-wine (`vsdownload.py --only-unpack`),
  Windows SDK 10.0.28000.2270 (ta sama wersja co pakiet Google) z oficjalnego ISO rozpakowany
  `msiextract`. `zbuduj-pakiet-chromium.py` składa z nich pakiet `<hash>.zip` według reguł
  depot_tools (lista plików, `SetEnv.*`, skrót). `pakiet-chromium/chromium.env` mapuje skrót
  Google (`GYP_MSVS_HASH_3bfcb536c8`) na pakiet serwera; `scripts/env.sh` go wczytuje.
- Rozpakowany pakiet trzyma ciopfs (system plików bez rozróżniania wielkości liter) w
  `/danaco-nexus/danaco-cache/msvc-chromium`; profil AppArmor `fusermount3` ma lokalny wyjątek tylko dla
  `/danaco-nexus/**/win_toolchain/vs_files/` (`/etc/apparmor.d/local/fusermount3`).
- `.gclient`: `target_os = ["linux", "win"]`; `scripts/sync.sh` przyjmuje `NEXUS_TARGET_OS=linux,win`.
- Maszyna testowa: Windows 11 Enterprise (wersja ewaluacyjna, 90 dni) w kontenerze
  dockur/windows na KVM, zasób `/danaco-nexus/danaco-programs/kod/maszyna-windows`, polecenie `maszyna-windows`
  (start/stop, zrzut ekranu, mysz i klawiatura przez VNC, PowerShell przez SSH, folder wymiany).
  Porty tylko na `127.0.0.1`.

## Konsekwencje
- Budowa `out/win-x64` (`chrome`, `mini_installer`) na tym samym hoście co Linux.
- Testy `browser_tests` dla Windows buduje się tu, uruchamia w maszynie testowej.
- W budowie krzyżowej Crashpad nie wysyła raportów (`.asm` zastąpione) — dla wydania do
  klientów trzeba to rozwiązać osobno.
- Bez certyfikatu Authenticode (B-05) SmartScreen ostrzega przy instalacji.
- Wersja ewaluacyjna Windows wygasa po 90 dniach; odnowienie = ponowna instalacja maszyny
  (skrypt robi to sam) albo klucz licencyjny właściciela.
