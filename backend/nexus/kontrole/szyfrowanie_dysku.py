"""Kontrola „szyfrowanie dysku”: czy katalog danych leży na wolumenie szyfrowanym (dm-crypt, LUKS).

Dane osobiste i poczta leżą na dysku serwera. Szyfrowanie w spoczynku chroni je przed odczytem
zdjętego nośnika, ale nie przed kontem usług na działającym serwerze — to inna granica niż
izolacja kont. Wolumen szyfrowany wdraża się przy zakładaniu dysku (decyzja: ``ARCHITEKTURA-DOCELOWA.md``,
rozdział 11); kontrola odczytuje łańcuch urządzeń blokowych katalogu danych w ``/sys/dev/block``
i szuka w nim urządzenia ``dm-crypt``. Bez szyfrowania wynik jest ostrzeżeniem, a po ustawieniu
``NEXUS_SZYFROWANIE_DYSKU_WYMAGANE=1`` — błędem.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import TYPE_CHECKING

from nexus.kontrole import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "szyfrowanie dysku"
SYS_BLOCK = Path("/sys/dev/block")
#: Najgłębsze zagnieżdżenie urządzeń (partycja → macierz → wolumen); chroni przed pętlą w ``slaves``.
MAKS_GLEBOKOSC = 8


def _urzadzenia(korzen: Path, numer: str, glebokosc: int = 0) -> list[Path]:
    """Urządzenie o numerze ``major:minor`` i wszystkie urządzenia pod nim (``slaves``).

    Wolumen szyfrowany stoi nad partycją albo macierzą, więc wystarczy iść w dół łańcucha od
    urządzenia systemu plików; dysk nadrzędny partycji leży poza łańcuchem.
    """
    katalog = korzen / numer
    if not katalog.exists() or glebokosc > MAKS_GLEBOKOSC:
        return []
    znalezione = [katalog.resolve()]
    slaves = katalog.resolve() / "slaves"
    if slaves.is_dir():
        for dziecko in sorted(slaves.iterdir()):
            plik_numeru = dziecko / "dev"
            if plik_numeru.exists():
                numer_dziecka = plik_numeru.read_text(encoding="ascii").strip()
                znalezione += _urzadzenia(korzen, numer_dziecka, glebokosc + 1)
    return znalezione


def szyfrowany(sciezka: Path, korzen: Path = SYS_BLOCK) -> bool:
    """Czy system plików ze ``sciezka`` leży na urządzeniu dm-crypt (bezpośrednio lub niżej w łańcuchu)."""
    istniejaca = sciezka.resolve()
    while not istniejaca.exists() and istniejaca != istniejaca.parent:
        istniejaca = istniejaca.parent
    stan = os.stat(istniejaca)
    numer = f"{os.major(stan.st_dev)}:{os.minor(stan.st_dev)}"
    for urzadzenie in _urzadzenia(korzen, numer):
        uuid_dm = urzadzenie / "dm" / "uuid"
        if uuid_dm.exists() and uuid_dm.read_text(encoding="ascii", errors="replace").startswith("CRYPT-"):
            return True
    return False


@kontrola(LEKKA, kolejnosc=39)
def sprawdz(settings: Settings, korzen: Path | None = None) -> Check:
    katalog = settings.data_dir
    try:
        zaszyfrowany = szyfrowany(katalog, SYS_BLOCK if korzen is None else korzen)
    except OSError as blad:
        return Check(NAZWA, False, f"nie da się odczytać urządzeń katalogu danych {katalog}: {blad}"[:300])
    if zaszyfrowany:
        return Check(NAZWA, True, f"katalog danych {katalog} leży na wolumenie szyfrowanym (dm-crypt)")
    opis = f"katalog danych {katalog} nie leży na wolumenie szyfrowanym (dm-crypt, LUKS)"
    if settings.szyfrowanie_dysku_wymagane:
        return Check(NAZWA, False, f"{opis}; NEXUS_SZYFROWANIE_DYSKU_WYMAGANE=1")
    return Check(NAZWA, True, opis, ostrzezenie=True)
