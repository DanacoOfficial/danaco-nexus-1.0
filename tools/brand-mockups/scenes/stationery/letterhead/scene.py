# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/letterhead/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Papier firmowy A4 na biurku: arkusz z listem na drugim arkuszu, lekko uniesiony rog; opcjonalnie wizytowka.

Grafika: --arkusz (A4 pionowo, na przykład 2480x3508 px) albo --logo + --kolor (znak w naglowku).
Ujecia: calosc (arkusze z gory pod katem), detal (naglowek z bliska pod niskim katem).
Przyklad:
  mockup letterhead --arkusz list.png --ujecie oba -o papier.png
  mockup letterhead --logo logo.png --kolor '#FBF9F7' --folia auto --kolor-folii zloto --cien okno -o papier.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import mk

p = mk.parser(
    __doc__, blat="dab-jasny", hdri="studio_small_08", hdri_moc=0.35, przyslona=5.6, kolor="#FBF9F7"
)
g = p.add_argument_group("papier firmowy")
g.add_argument("--arkusz", help="grafika arkusza A4 (proporcje 210:297)")
g.add_argument("--drugi", help="grafika drugiego arkusza (domyslnie ta sama)")
g.add_argument("--wizytowka", help="grafika wizytowki (85:55) polozonej obok")
g.add_argument("--papier", default="papier-offset", choices=list(mk.PODLOZA), help="podloze druku")
g.add_argument("--kat", type=float, default=30.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, H = 0.210, 0.297
auto = None
if a.arkusz:
    ark = a.arkusz
elif a.logo:
    ark, auto = mk.sklad(1240, 1754, a.kolor, a.logo, 0.2, 0.075, 0.22)
else:
    sys.exit("Podaj --arkusz albo --logo")

m1 = mk.material_druku(
    "arkusz",
    ark,
    podloze=a.papier,
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.15,
)
m2 = mk.material_druku("arkusz2", a.drugi, podloze=a.papier) if a.drugi else m1
spod = mk.material_prosty("spod", "#F3F1EC", 0.8)

mk.kartka("arkusz_dolny", W, H, m2, poz=(-0.035, 0.03, 0.0), rot_z=math.radians(9), material_spod=spod)
mk.kartka(
    "arkusz",
    W,
    H,
    m1,
    poz=(0.01, -0.005, 0.00012),
    rot_z=math.radians(-4),
    uniesienie=0.012,
    rog=(1, -1),
    zasieg=0.22,
    falowanie=0.0008,
    material_spod=spod,
)
if a.wizytowka:
    mw = mk.material_druku("wizytowka", a.wizytowka, podloze="papier", wykonczenie=a.wykonczenie)
    mk.arkusz(
        "wizytowka", 0.085, 0.055, 0.00045, mw, spod, spod, poz=(0.155, -0.09, 0), rot_z=math.radians(-14)
    )

mk.podloze(a, rozmiar=4.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=0.8, moc=75, azymut=-60, wysokosc=48)


def calosc():
    return mk.kamera_orbita(
        (0.0, 0.0, 0.0), 0.72, 8, 90 - a.kat, ogniskowa=50, przyslona=a.przyslona, fokus=(0.01, -0.005, 0)
    )


def detal():
    f = (-0.03, 0.105, 0.0)  # Opis obejmuje: naglowek (znak w lewym gornym rogu).
    return mk.kamera_orbita(
        f,
        0.34,
        -15,
        40,
        ogniskowa=90,
        przyslona=max(a.przyslona * 0.7, 2.8) if a.przyslona else 0,
        fokus=(-0.07, 0.125, 0),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
