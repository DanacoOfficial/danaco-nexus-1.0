"""Czy danaco_zasoby.py z pakietu widzi zasoby serwera.

Warunek test_narzedzia_danaco_zwracaja_dane: razem ponad 1000.

Moduł jest ładowany przez importlib i wołana jest tylko funkcja czytająca `wczytaj` – bez uruchamiania pliku.
Uruchomienie interpreterem nakładki danaco-zasoby: .../srodowiska/narzedzia/bin/python3 sprawdz_zasoby.py
"""

import importlib.util
import sys
from collections import Counter
from pathlib import Path

# Bez __pycache__ w pakiecie: pliki idą 1:1 do /danaco/programy.
sys.dont_write_bytecode = True

plik = Path(__file__).resolve().parent / "programy" / "danaco" / "narzedzia" / "danaco_zasoby.py"
spec = importlib.util.spec_from_file_location("danaco_zasoby_pakiet", plik)
modul = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modul)
pozycje = modul.wczytaj(False)
print(f"razem {len(pozycje)}")
print(dict(Counter(pozycja["rodzaj"] for pozycja in pozycje).most_common()))
