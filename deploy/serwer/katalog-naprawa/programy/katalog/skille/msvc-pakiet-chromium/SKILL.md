---
name: msvc-pakiet-chromium
description: MSVC 14.51 (Visual Studio 2026) i Windows SDK 10.0.28000 z Debugging Tools, pobrane od Microsoftu do /danaco/programy/kod/msvc, oraz polecenie msvc-pakiet-chromium, które składa z nich pakiet narzędzi Windows dla budowy Chromium (albo forka) z Linuksa w układzie depot_tools. Sięgaj po ten skill, gdy trzeba zbudować Chromium na Windows na tym serwerze, gdy hook win_toolchain nie ma pakietu albo gdy nowa wersja Chromium wymaga innego Windows SDK. Do projektów Rust (cargo-xwin) i C bez MSVC (mingw, zig) użyj innych narzędzi.
---

# msvc-pakiet-chromium — pakiet MSVC i Windows SDK dla Chromium z Linuksa

## 1. Do czego służy i kiedy NIE używać

Chromium na Windows buduje się kompilatorem `clang-cl`, ale nagłówki i biblioteki bierze z MSVC
i Windows SDK. `gclient runhooks` (hook `win_toolchain`) pobiera je jako pakiet `<hash>.zip`
z adresu w `DEPOT_TOOLS_WIN_TOOLCHAIN_BASE_URL`. Na tym serwerze pakiet składa się lokalnie
z plików pobranych bezpośrednio od Microsoftu (licencja Build Tools i Windows SDK zaakceptowana przy pobraniu).

Kiedy NIE używać:
- **Rust na Windows** — `cargo-xwin` ma własne pobieranie CRT i SDK.
- **C/C++ bez MSVC** — `x86_64-w64-mingw32-gcc` (skill `windows-krzyzowo-z-linuksa`) albo `zig cc`.
- **Uruchomienie zbudowanego Chrome** — skill `maszyna-windows` (prawdziwy Windows) albo `wine`.

## 2. Ścieżki

| Element | Ścieżka |
|---|---|
| Polecenie | `/danaco/programy/bin/msvc-pakiet-chromium` (dowiązanie do `kod/msvc/msvc-pakiet-chromium`) |
| MSVC, ATL, DIA SDK, CRT | `/danaco/programy/kod/msvc/rozpakowane/vs18` |
| Windows SDK 10.0.28000.2270 | `/danaco/programy/kod/msvc/rozpakowane/sdk-10.0.28000.2270` (w środku `Program Files/Windows Kits/10`) |
| Gotowy pakiet | `/danaco/programy/kod/msvc/pakiet-chromium/<hash>.zip` |
| Zmienne dla gclient i gn | `/danaco/programy/kod/msvc/pakiet-chromium/chromium.env` |
| Skrypt składający | `/danaco/programy/kod/msvc/zbuduj-pakiet-chromium.py` (reguły i skrót jak `package_from_installed.py` z depot_tools) |
| Pobieranie pakietów VS | `/danaco/programy/kod/msvc/msvc-wine` (`vsdownload.py --only-unpack`) |
| Wersje | `/danaco/programy/kod/msvc/WERSJA`, opis: `/danaco/programy/kod/msvc/README.md` |

`chromium.env` ustawia `DEPOT_TOOLS_WIN_TOOLCHAIN_BASE_URL` i `GYP_MSVS_HASH_<hash Chromium>`; wczytuj go
przez `.`, nie wypisuj na ekran.

## 3. Polecenie

`msvc-pakiet-chromium --depot-tools <chromium/src/third_party/depot_tools> [--noarm] [--vs-version …]`
składa nowy `<hash>.zip` i `chromium.env` w `kod/msvc/pakiet-chromium`. Pozostałe argumenty (`--vs`,
`--sdk`, `--sdk-version 10.0.28000.0`, `--out`) podaje nakładka. Katalog pakietu należy do konta admin —
nowy pakiet składa to konto.

## 4. Przepis — budowa Chromium na Windows z Linuksa — WZORZEC

```bash
# .gclient: target_os = ["linux", "win"]
gclient sync
. /danaco/programy/kod/msvc/pakiet-chromium/chromium.env && gclient runhooks
gn gen out/win-x64 --args='target_os="win" target_cpu="x64" is_debug=false'
autoninja -C out/win-x64 chrome mini_installer
```

Hook `win_toolchain` rozpakowuje pakiet na system plików ciopfs (bez rozróżniania wielkości liter);
AppArmor pozwala montować ciopfs w `/danaco/**/win_toolchain/vs_files/`, więc drzewo Chromium musi
leżeć pod `/danaco`.

## 5. Pułapki

- **Inna wersja SDK w Chromium** — `build/vs_toolchain.py` (`SDK_VERSION`) wymaga dokładnie tej wersji.
  Nowa wersja: pobierz ISO Windows SDK z learn.microsoft.com, rozpakuj (`msiextract`) obok obecnej,
  zbuduj pakiet ponownie; w `chromium.env` zmieni się nazwa zmiennej `GYP_MSVS_HASH_<hash>`.
- **Piaskownica `run_program`** — `kod/msvc` jest tam tylko do odczytu, a budowa Chromium potrzebuje
  sieci i wielu godzin; pakiet składa i Chromium buduje konto serwera.
- Próba w rejestrze sprawdza tylko obecność `chromium.env`, nie aktualność pakietu względem drzewa Chromium.
