"""Kontrole katalogu z tests/test_katalog_serwera.py na kopii katalogu z nałożonym pakietem (.proba).

Uruchomienie (interpreter środowiska testów, z katalogu backend drzewa wydania):
  NEXUS_REJESTR_PROGRAMOW=… NEXUS_SKILLE_PROGRAMOW=… python sprawdz_proba.py <drzewo-backend> <proba>
Kopia .proba to /danaco/programy/katalog/{skille,rejestr} z plikami pakietu na wierzchu, wierszem
`programy` w lista.tsv i ścieżką wpisu `programy` wskazującą plik pakietu (programu jeszcze nie ma
w /danaco/programy/bin). Próby programów (test_proby_programow_z_rejestru) się tu nie odbywają.
"""

import importlib.util
import io
import sys
import traceback
from contextlib import redirect_stderr
from pathlib import Path

backend, proba = Path(sys.argv[1]), Path(sys.argv[2])
sys.path.insert(0, str(backend))
spec = importlib.util.spec_from_file_location("katalog_proba", backend / "tests" / "test_katalog_serwera.py")
modul = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modul)
modul.SKILLE = proba / "skille"
modul.REJESTR = proba / "rejestr"

generator = modul._generator()
print("indeks skilli (budowa w kopii):", generator.main(["--skille", str(modul.SKILLE), "--rejestr", str(modul.REJESTR)]))
bledy = io.StringIO()
with redirect_stderr(bledy):
    kod = generator.main(["--skille", str(modul.SKILLE), "--rejestr", str(modul.REJESTR), "--sprawdz"])
braki = [w for w in bledy.getvalue().splitlines() if "bez skilla" in w or "w przygotowaniu" in w or "nie mówi" in w]
print(f"indeks skilli --sprawdz: kod {kod}, braków {len(braki)}")
print("\n".join(braki[:20]))

KONTROLE = [
    "test_kazdy_program_ma_skill",
    "test_skille_maja_poprawny_naglowek",
    "test_sciezki_w_skillach_istnieja",
    "test_skille_nie_opisuja_przeprowadzki",
    "test_skille_nie_opisuja_starego_serwera",
    "test_wpisy_rejestru_wskazuja_istniejace_programy",
]
for nazwa in KONTROLE:
    try:
        getattr(modul, nazwa)()
        print(f"OK    {nazwa}")
    except AssertionError as blad:
        print(f"BŁĄD  {nazwa}: {str(blad)[:1500]}")
    except Exception:
        print(f"WYJĄTEK {nazwa}:\n{traceback.format_exc()[-1500:]}")
