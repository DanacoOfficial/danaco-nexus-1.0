"""Kontrola kopii zapasowej: czy kopia powstaje, czy jest świeża i kompletna."""

from __future__ import annotations

import time

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola

#: Po ilu godzinach brak nowej kopii zapasowej jest błędem.
#:
#: Timer chodzi raz na dobę (`danaco-nexus-kopia.timer`), więc czterdzieści osiem godzin
#: to dwie przepuszczone doby — czyli nie „opóźnienie”, tylko coś nie działa.
KOPIA_ALARM_H = 48


#: Składniki, bez których kopia nie jest kopią. Nazwy z `deploy/kopia-zapasowa.sh`.
SKLADNIKI_KOPII = ("zrodla.tar.zst", "sekrety.tar.zst", "SUMY.sha256")
#: Poniżej tego rozmiaru plik jest urwany, a nie mały (najmniejszy z trójki to SUMY.sha256).
KOPIA_MIN_BAJTOW = 128


@kontrola(LEKKA, kolejnosc=100)
def check_kopia_zapasowa(settings: Settings) -> Check:
    """Czy kopia zapasowa w ogóle powstaje — i czy nie jest sprzed tygodnia.

    Kopia robi się z timera i nie mówi o sobie nic, dopóki jej nie potrzeba. Zepsuty
    timer, pełny dysk albo zmieniona ścieżka wychodzą wtedy dopiero w dniu, w którym
    trzeba coś odtworzyć — czyli najgorszym możliwym. Dlatego pyta o to diagnostyka.
    """
    # Kopie leżą w dane/kopie (CEL w deploy/kopia-zapasowa.sh). Katalog danych aplikacji to
    # w układzie repozytorium dane/app, a w układzie ns341156 samo dane/ — bez tego rozróżnienia
    # pusta ścieżka oznaczała bieżący katalog i jego podkatalogi liczyły się jako kopie.
    dane = settings.data_dir.parent if settings.data_dir.name == "app" else settings.data_dir
    katalog = dane / "kopie"
    if not katalog.is_dir():
        return Check("kopia zapasowa", False, f"nie ma katalogu kopii ({katalog})")
    kopie = sorted((p for p in katalog.iterdir() if p.is_dir()), key=lambda p: p.name)
    if not kopie:
        return Check("kopia zapasowa", False, f"katalog {katalog} jest pusty — kopia nigdy nie powstała")
    najnowsza = kopie[-1]
    wiek_h = (time.time() - najnowsza.stat().st_mtime) / 3600
    opis = f"{najnowsza.name}, sprzed {wiek_h:.0f} h, kopii na dysku: {len(kopie)}"
    if wiek_h > KOPIA_ALARM_H:
        return Check("kopia zapasowa", False, f"{opis} — sprawdź danaco-nexus-kopia.timer")

    # Sama obecność katalogu nie wystarcza. Skrypt kopii kończy każdy krok `|| true`, żeby
    # jeden nieudany element nie przewrócił całego biegu — skutek uboczny jest taki, że
    # brakujący składnik nie zgłasza się sam. Najdotkliwszy byłby brak kodu: od 21 września
    # 2026 kopia obejmuje `zrodla.tar.zst`, bo drzewo robocze bywa jedynym miejscem, gdzie
    # kod istnieje (praca poza commitami).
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
