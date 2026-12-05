# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/integrity_releases.py
# Responsibility:   Implements integrity_releases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Integralność wersji produkcji i przedsionka: pliki zgodne z MANIFEST.sha256 wersji.

Wersja powstaje w kontroli wydań (deploy/server-release/build.sh) z manifestem sum SHA-256 każdego pliku,
należy do root i nie ma prawa zapisu. Kontrola sprawdza, czy pliki wersji, na których stoją
produkcja i przedsionek, nadal mają sumy z manifestu — zmiana choćby jednego bajtu (ręczna
poprawka na serwerze, uszkodzenie dysku) daje czerwony wynik, a timer kontroli wysyła
powiadomienie. Pełne przeliczenie najwyżej raz na godzinę na wersję: wynik czeka w pliku stanu
w katalogu danych, a nowy manifest (inna wersja) liczy się od razu.

Kod bajtowy (`__pycache__`) kontrola pomija (decyzja D33): interpreter zapisuje go przy imporcie, gdy
proces bez PYTHONDONTWRITEBYTECODE=1 ma prawo zapisu w wersji, a o wykonywanym kodzie rozstrzygają
źródła `.py`, które kontrola sprawdza.

Magazyn wersji wynika z położenia tego modułu (…/releases/nexus/<znacznik>/backend/nexus/kontrole,
w poprzednim układzie …/nexus/wersje/<znacznik>/…) — nie z ustawień: DANACO_NEXUS_1_VERSIONS_DIR ma domyślnie
katalog serwera i kontrola w testach sięgałaby do prawdziwych wersji. Poza magazynem wersji
(repozytorium, testy) nie dotyczy.
"""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import TYPE_CHECKING

from nexus.checks import LEKKA, Check, kontrola
from nexus.layout import dowiazania_etapow, magazyn_wersji
from nexus.repo_layout import CODE_ROOT

if TYPE_CHECKING:
    from nexus.config import Settings

ODSTEP_S = 3600
KOD_BAJTOWY = "__pycache__"


def magazyn_wersji_modulu() -> Path | None:
    """Magazyn wersji, z której działa ten moduł; None, gdy moduł leży poza magazynem."""
    return magazyn_wersji(CODE_ROOT)


def sprawdz_wersje(katalog: Path) -> tuple[int, list[str]]:
    """Liczba sprawdzonych plików manifestu i rozbieżności (brak pliku, inna suma, wiersz nie do odczytu).

    Wpisy w katalogach `__pycache__` nie są liczone ani sprawdzane (D33).
    """
    liczba = 0
    rozbieznosci: list[str] = []
    for wiersz in (katalog / "MANIFEST.sha256").read_text(encoding="utf-8").splitlines():
        if not wiersz.strip():
            continue
        suma, _, sciezka = wiersz.partition("  ")
        if KOD_BAJTOWY in Path(sciezka).parts:
            continue
        liczba += 1
        if len(suma) != 64 or not sciezka:
            rozbieznosci.append(f"wiersz nie do odczytu: {wiersz[:80]}")
            continue
        plik = katalog / sciezka.removeprefix("./")
        try:
            with plik.open("rb") as strumien:
                if hashlib.file_digest(strumien, "sha256").hexdigest() != suma:
                    rozbieznosci.append(f"inna suma: {sciezka}")
        except OSError:
            rozbieznosci.append(f"brak: {sciezka}")
    return liczba, rozbieznosci


def _stan(settings: Settings) -> Path:
    return Path(settings.data_dir) / "checks" / "integralnosc-wydan.json"


def _wynik(settings: Settings, wersja: Path) -> tuple[int, list[str]]:
    """Wynik z pliku stanu, jeśli świeży i dla tego samego manifestu; inaczej przeliczenie."""
    manifest = wersja / "MANIFEST.sha256"
    klucz = f"{wersja}:{manifest.stat().st_mtime_ns}"
    plik_stanu = _stan(settings)
    try:
        stan = json.loads(plik_stanu.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        stan = {}
    zapis = stan.get(klucz)
    if zapis and time.time() - zapis.get("czas", 0) < ODSTEP_S:
        return zapis["liczba"], zapis["rozbieznosci"]
    liczba, rozbieznosci = sprawdz_wersje(wersja)
    stan = {k: v for k, v in stan.items() if time.time() - v.get("czas", 0) < 24 * ODSTEP_S}
    stan[klucz] = {"czas": time.time(), "liczba": liczba, "rozbieznosci": rozbieznosci}
    try:
        plik_stanu.parent.mkdir(parents=True, exist_ok=True)
        plik_stanu.write_text(json.dumps(stan, ensure_ascii=False), encoding="utf-8")
    except OSError:
        pass  # bez zapisu stanu kontrola liczy przy każdym przebiegu — wynik ten sam
    return liczba, rozbieznosci


@kontrola(LEKKA)
def integralnosc_wydan(settings: Settings) -> list[Check]:
    return sprawdz_etapy(settings, magazyn_wersji_modulu())


def sprawdz_etapy(settings: Settings, magazyn: Path | None) -> list[Check]:
    if magazyn is None:
        return [Check("integralność wersji", True, "poza układem wersji (repozytorium) — nie dotyczy")]
    wyniki: list[Check] = []
    for etap, sciezka in dowiazania_etapow(magazyn):
        if not sciezka.exists():
            continue
        wersja = sciezka.resolve()
        nazwa = f"integralność wersji: {etap}"
        if not (wersja / "MANIFEST.sha256").is_file():
            wyniki.append(
                Check(
                    nazwa, True, f"{wersja.name}: bez MANIFEST.sha256 (wersja sprzed manifestu)",
                    ostrzezenie=True,
                )
            )
            continue
        liczba, rozbieznosci = _wynik(settings, wersja)
        if rozbieznosci:
            wyniki.append(
                Check(
                    nazwa,
                    False,
                    f"{wersja.name}: {len(rozbieznosci)} z {liczba} plików niezgodnych z MANIFEST.sha256: "
                    + ", ".join(rozbieznosci[:5]),
                )
            )
        else:
            opis = f"{wersja.name}: {liczba} plików zgodnych z MANIFEST.sha256 (bez {KOD_BAJTOWY})"
            wyniki.append(Check(nazwa, True, opis))
    return wyniki or [Check("integralność wersji", True, "żaden etap nie wskazuje wersji")]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
