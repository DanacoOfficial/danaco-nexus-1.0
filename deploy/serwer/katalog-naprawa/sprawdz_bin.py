"""Nakładki w /danaco/programy/bin, które wskazują ścieżki /danaco/programy/…, których nie ma na dysku.

Ta sama reguła co test_sciezki_w_skillach_istnieja (wzorce i miejsca do wypełnienia się nie liczą).
Uruchomienie: python sprawdz_bin.py <drzewo-backend>   (wynik na standardowe wyjście)
"""

import importlib.util
import sys
from pathlib import Path

backend = Path(sys.argv[1])
sys.path.insert(0, str(backend))
spec = importlib.util.spec_from_file_location("katalog_bin", backend / "tests" / "test_katalog_serwera.py")
modul = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modul)

BIN = Path("/danaco/programy/bin")
nakladki = sorted(
    plik
    for plik in BIN.iterdir()
    if plik.is_file() and not plik.is_symlink() and plik.stat().st_size < 64_000
)
braki = {}
for plik in nakladki:
    tresc = plik.read_bytes()
    if b"\0" in tresc[:4096]:
        continue
    tekst = tresc.decode("utf-8", errors="replace")
    for trafienie in modul.SCIEZKA.finditer(tekst):
        sciezka = modul._brakujaca(tekst, trafienie)
        if sciezka:
            braki.setdefault(sciezka, set()).add(plik.name)
print(f"nakładek tekstowych: {len(nakladki)}, brakujących ścieżek: {len(braki)}")
print("\n".join(f"  {sciezka}  ({', '.join(sorted(nazwy))})" for sciezka, nazwy in sorted(braki.items())))
