"""Ścieżki /danaco/programy/… w plikach README.md katalogu programów, których nie ma na dysku.

Ta sama reguła co test_sciezki_w_skillach_istnieja (tests/test_katalog_serwera.py): wzorce
(<nazwa>, *, $ZMIENNA), miejsca do wypełnienia WIELKIMI LITERAMI i nazwy urwane na spacji się nie liczą.
Uruchomienie: python sprawdz_readme.py <drzewo-backend>   (wynik na standardowe wyjście)
"""

import importlib.util
import sys
from pathlib import Path

backend = Path(sys.argv[1])
sys.path.insert(0, str(backend))
spec = importlib.util.spec_from_file_location("katalog_readme", backend / "tests" / "test_katalog_serwera.py")
modul = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modul)

PROGRAMY = Path("/danaco/programy")
pliki = sorted(
    plik
    for plik in PROGRAMY.glob("**/README.md")
    if len(plik.relative_to(PROGRAMY).parts) <= 4
    and "node_modules" not in plik.parts
    and "skille" not in plik.parts
)
braki = {}
for plik in pliki:
    tekst = plik.read_text(encoding="utf-8", errors="replace")
    for trafienie in modul.SCIEZKA.finditer(tekst):
        sciezka = modul._brakujaca(tekst, trafienie)
        if sciezka:
            braki.setdefault(sciezka, set()).add(str(plik.relative_to(PROGRAMY)))
print(f"README.md sprawdzonych: {len(pliki)}, brakujących ścieżek: {len(braki)}")
print("\n".join(f"  {sciezka}  ({', '.join(sorted(zrodla))})" for sciezka, zrodla in sorted(braki.items())))
