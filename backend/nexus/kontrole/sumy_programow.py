"""Kontrola „sumy programów”: programy agenta są tymi, które zainstalowano (Z80).

Katalog programów należy do konta administratora, na którym pracują też sesje zautomatyzowane —
podmieniony plik programu wykonałby się w zadaniu agenta. Operator zapisuje przy wpisie rejestru sumę
SHA-256 (``repozytorium/platforma/kontrole/sumy-programow.py wpisz``); kontrola porównuje sumy
plików programów z rejestrem.
Katalogi (np. SDK) sprawdza sam skrypt (``sumy-programow.py sprawdz``) — ich suma to spis tysięcy plików.
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import TYPE_CHECKING

from nexus.kontrole import CIEZKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "sumy programów"
BLOK = 1 << 20


def suma_pliku(sciezka: Path) -> str:
    skrot = hashlib.sha256()
    with sciezka.open("rb") as plik:
        while kawalek := plik.read(BLOK):
            skrot.update(kawalek)
    return skrot.hexdigest()


@kontrola(CIEZKA, kolejnosc=75)
def sprawdz(settings: Settings, rejestr: Path | None = None) -> Check:
    from nexus.programy_serwera import wpisy_katalogu

    try:
        wpisy = wpisy_katalogu(rejestr)
    except FileNotFoundError as blad:
        return Check(NAZWA, True, f"{blad} — nie dotyczy")
    z_suma = [w for w in wpisy if w.get("sha256")]
    niezgodne: list[str] = []
    katalogi = 0
    for wpis in z_suma:
        sciezka = Path(wpis["sciezka"])
        if sciezka.is_dir():
            katalogi += 1
            continue
        try:
            if suma_pliku(sciezka.resolve(strict=True)) != wpis["sha256"]:
                niezgodne.append(wpis.get("prawdziwe") or wpis["polecenie"])
        except OSError:
            niezgodne.append(wpis.get("prawdziwe") or wpis["polecenie"])
    opis = f"z sumą {len(z_suma)} z {len(wpisy)} programów (katalogi: {katalogi} — sprawdza skrypt)"
    if niezgodne:
        return Check(
            NAZWA,
            False,
            f"suma inna niż w rejestrze: {', '.join(sorted(niezgodne)[:10])} — {opis}; "
            "sprawdź zmianę pliku przed kolejnym zadaniem agenta",
        )
    if len(z_suma) < len(wpisy):
        return Check(
            NAZWA,
            True,
            f"{opis} — bez sumy {len(wpisy) - len(z_suma)} "
            "(repozytorium/platforma/kontrole/sumy-programow.py wpisz, Z80)",
            ostrzezenie=True,
        )
    return Check(NAZWA, True, opis)
