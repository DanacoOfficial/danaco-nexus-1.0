#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           apps/nexus-web/scripts/scene-hero.py
# Responsibility:   Implements scene-hero.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wycina scenę hero strony produktu z filmu „Nexus w pracy”.

Scena to jedno zadanie od początku do końca: polecenie („Zaprojektuj logo i plakat A2 na warsztaty
ceramiki…”), kroki pracy („krok 3 z 3”) i gotowe pliki (logo SVG, plakat PDF, baner PNG). Fragment
z filmu nexus-praca-60s: 22,6–31,6 s (dziewięć sekund czystego ujęcia „Projektowanie”, bez
przenikania z poprzedniego i do następnego), plus 1,5 s zatrzymanej ostatniej klatki z gotowymi
plikami – razem 10,5 s. Krótkie narastanie z czerni na początku i wygaszenie na końcu, żeby pętla
nie robiła skoku.

Wynik: `scena-hero.webm` (VP9), `scena-hero.mp4` (H.264), 1280×720, 30 kl./s, bez dźwięku, oraz plakat
`scena-hero.png` (klatka 9,5 s z gotowymi plikami i podpisem „Grafika od zera.”). Scenę buduje `assets.py`
przy każdej budowie z filmu w `marka/promocja/film-praca/wideo/` (jak zajawki filmów); pliki trafiają do
`frontend/public/film/`, poza katalogiem nagrań, więc spis nagrań startu się nie zmienia.

Użycie:
    python3 frontend/scripts/scene-hero.py [--film SCIEZKA.mp4] [--wyjscie KATALOG]

Rozmiar jest ograniczony do wielkości nagrania, które scena zastępuje (webm 264 kB, mp4 458 kB) –
skrypt kończy się błędem, gdy wynik jest większy.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
DOMYSLNY_FILM = REPO / "apps" / "nexus-web" / "public" / "film" / "nexus-praca-60s.mp4"
NAZWA = "scena-hero"
KLATKA_PLAKATU_S = 9.5

POCZATEK_S = 22.6
KONIEC_S = 31.6
ZATRZYMANIE_S = 1.5
NARASTANIE_S = 0.3
WYGASZANIE_S = 0.4
SZEROKOSC, WYSOKOSC, KLATKI = 1280, 720, 30

# Największe dopuszczalne rozmiary: nagranie „uruchomienie-komputer-ciemny”, które scena zastępuje.
LIMIT_WEBM = 263_782
LIMIT_MP4 = 457_702


def czas_trwania() -> float:
    return round(KONIEC_S - POCZATEK_S + ZATRZYMANIE_S, 3)


def filtr() -> str:
    wygaszanie_od = round(czas_trwania() - WYGASZANIE_S, 3)
    return ",".join(
        [
            f"trim=start={POCZATEK_S}:end={KONIEC_S}",
            "setpts=PTS-STARTPTS",
            f"fps={KLATKI}",
            f"scale={SZEROKOSC}:{WYSOKOSC}:flags=lanczos",
            f"tpad=stop_mode=clone:stop_duration={ZATRZYMANIE_S}",
            f"fade=t=in:st=0:d={NARASTANIE_S}",
            f"fade=t=out:st={wygaszanie_od}:d={WYGASZANIE_S}",
            "format=yuv420p",
        ]
    )


def znajdz_ffmpeg() -> str:
    from_path = shutil.which("ffmpeg")
    if from_path:
        return from_path
    ostatnia = Path(os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", "")) / "video/ffmpeg-9/program/bin/ffmpeg"
    if ostatnia.exists():
        return str(ostatnia)
    sys.exit("Brak programu ffmpeg.")


def polecenia(ffmpeg: str, film: Path, wyjscie: Path) -> list[list[str]]:
    wspolne = [ffmpeg, "-v", "error", "-y", "-i", str(film), "-an", "-vf", filtr()]
    return [
        wspolne
        + [
            "-c:v",
            "libvpx-vp9",
            "-b:v",
            "0",
            "-crf",
            "42",
            "-row-mt",
            "1",
            "-deadline",
            "good",
            "-cpu-used",
            "1",
            "-g",
            "300",
        ]
        + [str(wyjscie / f"{NAZWA}.webm")],
        wspolne
        + [
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "30",
            "-profile:v",
            "high",
            "-movflags",
            "+faststart",
            "-g",
            "300",
        ]
        + [str(wyjscie / f"{NAZWA}.mp4")],
    ]


def plakat(ffmpeg: str, wyjscie: Path) -> list[str]:
    """Plakat sceny z klatki z gotowymi plikami (mp4 z tego samego wyjścia)."""
    cel = wyjscie / f"{NAZWA}.png"
    wynik = subprocess.run(
        [
            ffmpeg,
            "-v",
            "error",
            "-y",
            "-ss",
            str(KLATKA_PLAKATU_S),
            "-i",
            str(wyjscie / f"{NAZWA}.mp4"),
            "-vframes",
            "1",
            str(cel),
        ],
        capture_output=True,
        check=False,
        env={**os.environ, "LC_ALL": "C"},
    )
    return (
        [] if wynik.returncode == 0 and cel.is_file() else [f"plakat {cel.name}: ffmpeg zakończył się błędem"]
    )


def zbuduj(ffmpeg: str, film: Path, wyjscie: Path) -> list[str]:
    """Buduje webm, mp4 i plakat sceny w katalogu `wyjscie`. Zwraca listę błędów (pusta = gotowe).

    Wynik większy od limitu albo nieudane kodowanie usuwa pliki sceny: brak sceny to makieta
    w hero, a nie zbyt ciężkie nagranie na stronie.
    """
    wyjscie.mkdir(parents=True, exist_ok=True)
    bledy: list[str] = []
    for polecenie in polecenia(ffmpeg, film, wyjscie):
        wynik = subprocess.run(polecenie, capture_output=True, check=False, env={**os.environ, "LC_ALL": "C"})
        if wynik.returncode != 0:
            bledy.append(f"{Path(polecenie[-1]).name}: ffmpeg zakończył się błędem")
    if not bledy:
        for rozszerzenie, limit in (("webm", LIMIT_WEBM), ("mp4", LIMIT_MP4)):
            plik = wyjscie / f"{NAZWA}.{rozszerzenie}"
            if plik.stat().st_size > limit:
                bledy.append(f"{plik.name}: {plik.stat().st_size} B, więcej niż limit {limit} B")
    if not bledy:
        bledy = plakat(ffmpeg, wyjscie)
    if bledy:
        for rozszerzenie in ("webm", "mp4", "png"):
            (wyjscie / f"{NAZWA}.{rozszerzenie}").unlink(missing_ok=True)
    return bledy


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--film", type=Path, default=DOMYSLNY_FILM)
    parser.add_argument("--wyjscie", type=Path, default=REPO / "apps" / "nexus-web" / "public" / "film")
    opcje = parser.parse_args()
    if not opcje.film.is_file():
        sys.exit(f"Brak filmu: {opcje.film}")
    bledy = zbuduj(znajdz_ffmpeg(), opcje.film, opcje.wyjscie)
    if bledy:
        sys.exit("; ".join(bledy))
    for rozszerzenie in ("webm", "mp4", "png"):
        plik = opcje.wyjscie / f"{NAZWA}.{rozszerzenie}"
        print(f"{plik}: {plik.stat().st_size} B, {czas_trwania()} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
