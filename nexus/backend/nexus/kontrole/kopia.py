"""Kontrola kopii zapasowej: czy kopia powstaje, czy jest świeża i kompletna.

Mechanizm kopii aplikacji (skrypt i jednostki) usunął właściciel. Brak katalogu kopii albo pustego
katalogu diagnostyka zgłasza więc ostrzeżeniem — stan zamierzony, ale wymagający świadomości
właściciela — a nie błędem przy każdym przebiegu. Kopie, które jednak leżą w katalogu kopii, są
sprawdzane jak dotąd: świeżość i komplet składników.
"""

from __future__ import annotations

import time

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola

#: Po ilu godzinach brak nowej kopii zapasowej jest błędem: kopia dobowa, więc czterdzieści osiem
#: godzin to dwie przepuszczone doby — czyli nie „opóźnienie”, tylko coś nie działa.
KOPIA_ALARM_H = 48

#: Opis stanu bez kopii: mechanizm kopii usunięty decyzją właściciela.
BEZ_KOPII = (
    "kopie zapasowe aplikacji wyłączone decyzją właściciela — serwer nie ma kopii bazy ani danych kont"
)


#: Składniki, bez których kopia nie jest kopią: baza, dane kont, konfiguracja i sekrety obu etapów,
#: baza wiedzy, pakiety marki, kod i historia git.
SKLADNIKI_KOPII = (
    "nexus.dump",
    "uzytkownicy.tar.zst",
    "sekrety.tar.zst",
    "qdrant.snapshot",
    "materialy.tar.zst",
    "zrodla.tar.zst",
    "repozytorium.bundle",
    "SUMY.sha256",
)
#: Poniżej tego rozmiaru plik jest urwany, a nie mały (najmniejszy ze składników to SUMY.sha256).
KOPIA_MIN_BAJTOW = 128


@kontrola(LEKKA, kolejnosc=100)
def check_kopia_zapasowa(settings: Settings) -> Check:
    """Czy kopia zapasowa w ogóle powstaje — i czy nie jest sprzed tygodnia.

    Kopia robi się z timera i nie mówi o sobie nic, dopóki jej nie potrzeba. Zepsuty
    timer, pełny dysk albo zmieniona ścieżka wychodzą wtedy dopiero w dniu, w którym
    trzeba coś odtworzyć — czyli najgorszym możliwym. Dlatego pyta o to diagnostyka.
    """
    # Kopie leżą w dane/kopie. Katalog danych aplikacji to w układzie repozytorium dane/app,
    # a w układzie produkcyjnym samo dane/ — bez tego rozróżnienia pusta ścieżka oznaczała bieżący
    # katalog i jego podkatalogi liczyły się jako kopie.
    dane = settings.data_dir.parent if settings.data_dir.name == "app" else settings.data_dir
    katalog = dane / "kopie"
    if not katalog.is_dir():
        return Check("kopia zapasowa", True, f"{BEZ_KOPII} (nie ma katalogu {katalog})", ostrzezenie=True)
    # Katalogi ukryte (.w-toku-<znacznik>) to przebiegi w toku albo przerwane — nie są kopiami.
    kopie = sorted(
        (p for p in katalog.iterdir() if p.is_dir() and not p.name.startswith(".")), key=lambda p: p.name
    )
    if not kopie:
        return Check("kopia zapasowa", True, f"{BEZ_KOPII} (katalog {katalog} jest pusty)", ostrzezenie=True)
    najnowsza = kopie[-1]
    wiek_h = (time.time() - najnowsza.stat().st_mtime) / 3600
    opis = f"{najnowsza.name}, sprzed {wiek_h:.0f} h, kopii na dysku: {len(kopie)}"
    if wiek_h > KOPIA_ALARM_H:
        return Check("kopia zapasowa", False, f"{opis} — nowa kopia nie powstaje")

    # Sama obecność katalogu nie wystarcza: skrypt przerywa kopię przy brakującym składniku,
    # ale katalog mógł powstać starszą wersją skryptu albo zostać okrojony ręcznie. Dlatego
    # składniki są sprawdzane z nazwy i rozmiaru.
    braki = [nazwa for nazwa in SKLADNIKI_KOPII if not (najnowsza / nazwa).is_file()]
    if braki:
        return Check("kopia zapasowa", False, f"{opis} — brakuje: {', '.join(braki)}")
    pusty = [
        nazwa
        for nazwa in SKLADNIKI_KOPII
        if (najnowsza / nazwa).stat().st_size < KOPIA_MIN_BAJTOW
    ]
    if pusty:
        return Check("kopia zapasowa", False, f"{opis} — plik pusty albo urwany: {', '.join(pusty)}")
    return Check("kopia zapasowa", True, opis)
