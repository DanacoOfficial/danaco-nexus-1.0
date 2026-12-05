# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/business-card/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Wizytowka 85x55 mm: przod, tyl i stosik kart na blacie; folia, tloczenie, lakier, barwione krawedzie.

Grafika: --front / --tyl w proporcjach 85:55 (na przykład 1700x1100 px) albo --logo + --kolor (sklad automatyczny).
Ujecia: calosc (dwie karty i stosik z gory pod katem), detal (makro na znak pod niskim katem).
Przyklad:
  mockup business-card --logo znak.png --kolor '#15131A' --folia auto --tloczenie auto --ujecie oba -o business-card.png
  mockup business-card --front front.png --tyl tyl.png --folia maska.png --normal normal.png -o business-card.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import mk

p = mk.parser(__doc__, blat="beton", hdri="studio_small_08", hdri_moc=0.35, przyslona=4.0)
g = p.add_argument_group("wizytowka")
g.add_argument("--front", help="grafika przodu (85:55)")
g.add_argument("--tyl", help="grafika tylu (85:55)")
g.add_argument("--kolor-tyl", default="#FBF9F7", help="kolor tylu przy skladzie z --logo")
g.add_argument("--logo-tyl", help="znak na tyle (domyslnie --logo)")
g.add_argument("--normal", help="mapa normalnych tloczenia (np. z deepbump), zgodna z --front")
g.add_argument("--papier", default="papier", choices=list(mk.PODLOZA), help="podloze druku")
g.add_argument("--grubosc", type=float, default=0.45, help="grubosc karty w mm")
g.add_argument("--kolor-krawedzi", help="barwienie krawedzi (#RRGGBB), domyslnie kolor papieru")
g.add_argument("--kat", type=float, default=38.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, H, T = 0.085, 0.055, a.grubosc / 1000
PX = (1700, 1100)

# Opis obejmuje: grafika przodu.
auto = None
if a.front:
    front = a.front
else:
    if not a.logo:
        sys.exit("Podaj --front albo --logo")
    front, auto = mk.sklad(*PX, a.kolor, a.logo, 0.5, 0.5, 0.34)
if a.tyl:
    tyl = a.tyl
elif a.logo:
    tyl, _ = mk.sklad(*PX, a.kolor_tyl, a.logo_tyl or a.logo, 0.5, 0.5, 0.3)
else:
    tyl = None

m_front = mk.material_druku(
    "front",
    front,
    podloze=a.papier,
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    normalna=a.normal,
)
m_tyl = mk.material_druku("tyl", tyl, kolor=a.kolor_tyl, podloze=a.papier, wykonczenie=a.wykonczenie)
kraw = a.kolor_krawedzi or ("#F4F2EE" if a.papier != "kraft" else "#B08A5E")
m_kraw = mk.material_prosty("krawedz", kraw, 0.8)

# Opis obejmuje: karta przodem na wierzchu, karta tylem obok, stosik z tylu.
mk.arkusz("karta_front", W, H, T, m_front, m_tyl, m_kraw, poz=(0.012, -0.004, 0.0), rot_z=math.radians(-9))
mk.arkusz("karta_tyl", W, H, T, m_tyl, m_front, m_kraw, poz=(-0.062, 0.052, 0.0), rot_z=math.radians(12))
for i in range(7):
    mk.arkusz(
        f"stos_{i}",
        W,
        H,
        T,
        m_front if i == 6 else m_tyl,
        m_tyl,
        m_kraw,
        poz=(0.068 + 0.0004 * math.sin(i * 2.1), 0.07 + 0.0005 * math.cos(i * 1.7), i * T),
        rot_z=math.radians(24 + 0.8 * math.sin(i * 3.3)),
    )

mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0.02, 0), skala=0.35, moc=200)


def calosc():
    return mk.kamera_orbita(
        (0.0, 0.03, 0.0), 0.36, 0, 90 - a.kat, ogniskowa=55, przyslona=a.przyslona, fokus=(0.012, -0.004, 0)
    )


def detal():
    return mk.kamera_orbita(
        (0.014, -0.002, 0.0),
        0.2,
        -25,
        42,
        ogniskowa=100,
        przyslona=max(a.przyslona * 0.6, 1.4) if a.przyslona else 0,
        fokus=(0.012, -0.004, 0),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
