---
name: pyside6
description: Kompilatory zasobów i interfejsu Qt 6.11.2 dla PySide6 – pyside6-uic (plik .ui z Qt Designer na klasę Pythona Ui_…) oraz pyside6-rcc (plik zasobów .qrc na moduł Pythona albo binarny .rcc, z kompresją zstd lub zlib). Sięgaj po ten skill, gdy aplikacja desktopowa w Pythonie używa okien projektowanych w Qt Designer, gdy ikony, obrazy lub tłumaczenia mają być wbudowane w program albo gdy trzeba odtworzyć wygenerowane pliki ui_*.py i *_rc.py po zmianie projektu okna.
license: Qt for Python (PySide6) – LGPL v3 dla bibliotek; narzędzia uic i rcc z Qt 6.11.2 – LGPL/GPL. Kod wygenerowany przez uic i rcc nie zmienia licencji aplikacji.
---

# pyside6 – uic i rcc dla aplikacji Qt w Pythonie

## 1. Do czego służy i kiedy sięgać

Dwie nakładki w `/danaco/programy/bin/` uruchamiają narzędzia Qt z środowiska `python-aplikacje` (`/danaco/programy/kod/python-aplikacje/srodowisko`):

| Polecenie | Wejście | Wynik |
|---|---|---|
| `pyside6-uic okno.ui -o ui_okno.py` | plik `.ui` (albo XML ze standardowego wejścia) | moduł z klasą `Ui_NazwaOkna` i metodą `setupUi` |
| `pyside6-rcc zasoby.qrc -o zasoby_rc.py` | plik zasobów `.qrc` | moduł Pythona z danymi zasobów (dostęp przez ścieżki `:/…`) |
| `pyside6-rcc --binary zasoby.qrc -o zasoby.rcc` | plik `.qrc` | binarny plik zasobów ładowany w czasie działania (`QResource.registerResource`) |

Wygenerowanych plików nie edytuje się ręcznie – po zmianie `.ui` lub `.qrc` generuje się je od nowa. Pakowanie gotowej aplikacji w plik wykonywalny opisuje skill `pyinstaller`.

## 2. Opcje

**pyside6-uic**: `-o PLIK` (wynik; bez niego standardowe wyjście), `-g python|cpp` (generator), `--from-imports` (importy względne w pakiecie, np. `from . import zasoby_rc`), `-v` (wersja: `uic 6.11.2`), `--help-all` (opcje ogólne Qt).

**pyside6-rcc**: `-o PLIK`, `--binary` (plik `.rcc`), `--compress POZIOM`, `--compress-algo zstd|zlib|none`, `--no-zstd` (zgodność ze starszymi Qt), `--threshold POZIOM` (kiedy warto kompresować), `--list` (tylko lista wpisów pliku `.qrc`), `--list-mapping` (mapowanie ścieżek zasobów na pliki), `--version` (`rcc 6.11.2`).

## 3. Próby na serwerze

- `pyside6-uic okno.ui -o ui_okno.py` dla okna z przyciskiem `QPushButton` w układzie `QVBoxLayout` – plik zawiera importy `PySide6.QtCore`, `QtGui`, `QtWidgets` i klasę `Ui_Okno` z `setupUi`.
- `pyside6-rcc zasoby.qrc -o zasoby_rc.py` dla jednego pliku tekstowego – moduł (811 bajtów) z nagłówkiem „Resource Compiler for Qt version 6.11.2”, `from PySide6 import QtCore` i tablicą `qt_resource_data`.
- `pyside6-rcc --binary zasoby.qrc -o zasoby.rcc` – powstaje plik binarny.
- Użycie w aplikacji: `from ui_okno import Ui_Okno`, potem `self.ui = Ui_Okno(); self.ui.setupUi(self)` w klasie okna dziedziczącej po `QWidget` lub `QMainWindow`.

## 4. Pułapki

- Ścieżki plików w `.qrc` są względne wobec katalogu tego pliku, więc `pyside6-rcc` uruchamia się w jego katalogu albo z pełną ścieżką pliku `.qrc`.
- Moduł `zasoby_rc` trzeba zaimportować w programie (nawet bez użycia nazwy), inaczej zasoby `:/…` nie zostaną zarejestrowane.
- Duże zasoby (obrazy, czcionki) w module Pythona powiększają czas importu; dla nich lepszy jest plik `.rcc` ładowany w czasie działania.
- Środowisko `python-aplikacje` jest osobne od środowisk analitycznych – bibliotekę PySide6 importuje się interpretatorem z tego środowiska.
- Do uruchamiania okna bez ekranu (testy) potrzebna jest zmienna `QT_QPA_PLATFORM=offscreen`.
