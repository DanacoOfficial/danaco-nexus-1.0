# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/packaging/box/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Pudelko produktowe skladane (tuck-end) z kartonu 0,5 mm: zamkniete stojace i drugie otwarte albo lezace.

Grafika scian: --przod (szer. x wys. pudelka, domyslnie 80x160 mm, na przykład 1000x2000 px), --bok (glebokosc x wys., 80x160),
--gora (szer. x glebokosc, 80x80; gora grafiki przy zawiasie, czyli z tylu pudelka), --tyl (jak --przod, domyslnie --bok).
Albo --logo + --kolor: znak na przodzie i na wieczku, maly znak na bokach. Wymiary --wymiary 80x80x160 (mm, szer x gleb x wys).
Wykonczenie druku --wykonczenie mat|satyna|polysk|softtouch, --folia/--tloczenie/--lakier (auto = pod znakiem przodu i wieczka;
przy --przod podaj maske z pliku w proporcjach przodu). Krawedzie ciecia pokazuja surowy karton (--kolor-kartonu).
Ujecia: calosc (dwa pudelka na tle studyjnym), detal (gorny naroznik z folia/tloczeniem pod niskim swiatlem).
Przyklad:
  mockup box --logo mark-white-2048.png --kolor '#15131A' --wykonczenie softtouch --folia auto --ujecie oba -o box.png
  mockup box --przod przod.png --bok bok.png --gora gora.png --folia maska-przod.png --drugie lezace -o box.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Matrix

p = mk.parser(
    __doc__,
    blat="studio",
    kolor_tla="#CFC7BC",
    hdri="studio_small_08",
    hdri_moc=0.4,
    przyslona=5.6,
    wykonczenie="softtouch",
)
g = p.add_argument_group("pudelko")
g.add_argument("--przod", help="grafika przodu (szer:wys, 80:160)")
g.add_argument("--bok", help="grafika boku (gleb:wys, 80:160), prawy i lewy bok")
g.add_argument("--gora", help="grafika wieczka (szer:gleb, 80:80), gora grafiki przy zawiasie")
g.add_argument("--tyl", help="grafika tylu (szer:wys), domyslnie --bok")
g.add_argument("--wymiary", default="80x80x160", help="szer x gleb x wys w mm")
g.add_argument(
    "--rozmiar-logo", type=float, default=0.46, help="szerokosc znaku na przodzie jako czesc szerokosci"
)
g.add_argument("--kolor-kartonu", default="#D9D2C4", help="kolor surowego kartonu na krawedziach ciecia")
g.add_argument("--kolor-wnetrza", default="#ECE8E0", help="spod kartonu (wnetrze pudelka)")
g.add_argument("--drugie", default="otwarte", choices=["otwarte", "lezace", "brak"], help="drugie pudelko")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, D, H = [float(x) / 1000 for x in a.wymiary.lower().split("x")]
T = 0.0005  # Opis obejmuje: grubosc kartonu.
RC = 0.0009  # Promien zagiecia na krawedziach bigowanych.
PXM = 1250 / max(W, D, H) * 0.16  # Opis obejmuje: pikseli na metr / 1000 (ok. 12,5 px/mm dla 160 mm).


def px(m):
    return max(64, int(round(m * 1000 * 12.5)))


# Poniższa sekcja obejmuje: grafiki.
auto_przod = auto_gora = None
if a.przod:
    g_przod = a.przod
elif a.logo:
    g_przod, auto_przod = mk.sklad(px(W), px(H), a.kolor, a.logo, 0.5, 0.40, a.rozmiar_logo)
else:
    sys.exit("Podaj --przod albo --logo")
if a.bok:
    g_bok = a.bok
elif a.logo:
    g_bok, _ = mk.sklad(px(D), px(H), a.kolor, a.logo, 0.5, 0.86, 0.2)
else:
    g_bok, _ = mk.sklad(px(D), px(H), a.kolor)
if a.gora:
    g_gora = a.gora
elif a.logo:
    g_gora, auto_gora = mk.sklad(px(W), px(D), a.kolor, a.logo, 0.5, 0.5, 0.34)
else:
    g_gora, _ = mk.sklad(px(W), px(D), a.kolor)
g_tyl = a.tyl or g_bok


def kolor_brzegu(sciezka):
    """Sredni kolor gornego pasa grafiki - na klapki przeciwpylowe i jezyk (nadrukowane kolorem tla)."""
    t = mk.piksele(sciezka)
    c = t[-max(2, t.shape[0] // 30) :, :, :3].reshape(-1, 3).mean(axis=0)
    return "#{:02X}{:02X}{:02X}".format(*tuple(int(round(float(x) * 255)) for x in np.clip(c, 0, 1)))


def druk(nazwa, graf, auto=None, maski=True):
    return mk.material_druku(
        nazwa,
        graf,
        podloze="karton",
        wykonczenie=a.wykonczenie,
        folia=mk.maska(a.folia, auto) if maski else None,
        kolor_folii=a.kolor_folii,
        tloczenie=mk.maska(a.tloczenie, auto) if maski else None,
        tloczenie_typ=a.tloczenie_typ,
        lakier=mk.maska(a.lakier, auto) if maski else None,
        glebokosc_mm=0.25,
    )


def maski_dla(sciezka_graf, auto):
    """Maski z pliku stosujemy do przodu; 'auto' - pod znakiem przodu i wieczka."""
    return (
        auto is not None
        or (a.folia and a.folia != "auto")
        or (a.tloczenie and a.tloczenie != "auto")
        or (a.lakier and a.lakier != "auto")
    )


m_przod = druk("przod", g_przod, auto_przod, True)
m_gora = druk("gora", g_gora, auto_gora, auto_gora is not None)
m_bok = druk("bok", g_bok, None, False)
m_tyl = druk("tyl", g_tyl, None, False)
m_wn = mk.material_druku("wnetrze", None, kolor=a.kolor_wnetrza, podloze="karton", wykonczenie="mat")
m_kraw = mk.material_druku("krawedz", None, kolor=a.kolor_kartonu, podloze="papier-offset", wykonczenie="mat")
m_klapki = mk.material_druku(
    "klapki", None, kolor=kolor_brzegu(g_bok), podloze="karton", wykonczenie=a.wykonczenie
)
m_jezyk = mk.material_druku(
    "jezyk", None, kolor=kolor_brzegu(g_gora), podloze="karton", wykonczenie=a.wykonczenie
)


# Poniższa sekcja obejmuje: geometria.
def plaszcz(nazwa):
    """Rekaw pudelka: obrys z zaokraglonymi zagieciami wyciagniety w Z; Solidify do wewnatrz (karton 0,5 mm).
    UV kazdej sciany 0..1 (u w poziomie patrzac z zewnatrz, v = z/H); na zagieciu grafika przechodzi plynnie."""
    x0, y0 = W / 2 - RC, D / 2 - RC
    luk = 6
    pts = []  # (x, y).
    naroza = [((x0, -y0), -90), ((x0, y0), 0), ((-x0, y0), 90), ((-x0, -y0), 180)]
    for (cx, cy), start in naroza:
        for k in range(luk + 1):
            t = math.radians(start + 90 * k / luk)
            pts.append((cx + RC * math.cos(t), cy + RC * math.sin(t)))
    # Obrot listy: zaczynamy od lewego-przedniego konca naroza (180..270): przod.
    n = len(pts)
    V = [(x, y, 0.0) for x, y in pts] + [(x, y, H) for x, y in pts]
    F, UV, M = [], {}, []
    fu = [
        lambda x, y: (x + W / 2) / W,
        lambda x, y: (y + D / 2) / D,
        lambda x, y: (W / 2 - x) / W,
        lambda x, y: (D / 2 - y) / D,
    ]
    for k in range(n):
        k2 = (k + 1) % n
        mx, my = (pts[k][0] + pts[k2][0]) / 2, (pts[k][1] + pts[k2][1]) / 2
        # Opis obejmuje: sciana według kierunku normalnej srodka odcinka.
        ang = math.degrees(math.atan2(my / D, mx / W))
        s = 0 if -135 <= ang < -45 else (1 if -45 <= ang < 45 else (2 if 45 <= ang < 135 else 3))
        f = (k, k2, n + k2, n + k)
        fi = len(F)
        F.append(f)
        M.append(s)
        for vi in f:
            x, y, z = V[vi]
            UV[(fi, vi)] = (fu[s](x, y), z / H)
    ob = mk.siatka(nazwa, V, F, UV, gladko=True)
    for m in (m_przod, m_bok, m_tyl, m_bok) + (m_wn,) * 4 + (m_kraw,) * 4:
        ob.data.materials.append(m)
    for pl, s in zip(ob.data.polygons, M, strict=False):
        pl.material_index = s
    so = ob.modifiers.new("karton", "SOLIDIFY")
    so.thickness = T
    so.offset = -1.0
    so.use_even_offset = True
    so.material_offset = 4
    so.material_offset_rim = 8
    return ob


def plyta(nazwa, sx, sy, m_gora, m_dol, zaokr_y=(True, True), zaokr_x=False, poz=(0, 0, 0)):
    """Plaski panel kartonu sx x sy x T (od z=0 w gore), UV gory 0..1; krawedzie bigowane zaokraglone, ciete - proste."""
    ob = mk.arkusz(nazwa, sx, sy, T, m_gora, m_dol, m_kraw, poz=poz)
    ob.data.polygons[2].material_index = 1 if zaokr_y[0] else 2  # Przod (y-).
    ob.data.polygons[4].material_index = 1 if zaokr_y[1] else 2  # Tyl (y+).
    b = ob.modifiers.new("zagiecie", "BEVEL")
    b.width = T * 0.45
    b.segments = 3
    b.limit_method = "ANGLE"
    ob.data.shade_smooth()
    try:
        ob.modifiers.new("normalne", "WEIGHTED_NORMAL").keep_sharp = True
    except Exception:
        pass
    return ob


def ksztalt_klapki(nazwa, szer, wys, mat_a, mat_b, sciecie=0.35):
    """Plaska klapka w plaszczyznie XZ (zawias na z=0, os X), sciete rogi jak w wykrojniku; grubosc Solidify."""
    s = wys * sciecie
    P = [
        (-szer / 2, 0),
        (szer / 2, 0),
        (szer / 2, wys - s),
        (szer / 2 - s * 0.9, wys),
        (-szer / 2 + s * 0.9, wys),
        (-szer / 2, wys - s),
    ]
    V = [(x, 0, z) for x, z in P]
    UV = [((x + szer / 2) / szer, z / wys) for x, z in P]
    ob = mk.siatka(nazwa, V, [tuple(range(len(P)))], UV, mat_a)
    ob.data.materials.append(mat_b)
    ob.data.materials.append(m_kraw)
    so = ob.modifiers.new("karton", "SOLIDIFY")
    so.thickness = T
    so.offset = 1.0
    so.material_offset = 1
    so.material_offset_rim = 2
    return ob


def rodzic(nazwa, obiekty):
    e = bpy.data.objects.new(nazwa, None)
    mk.dodaj(e)
    for o in obiekty:
        o.parent = e
        o.matrix_parent_inverse = Matrix.Identity(4)
    return e


def pudelko(nazwa, otwarte=False):
    obs = [plaszcz(nazwa + "_rekaw")]
    # Dno (wewnatrz rekawa).
    dno = plyta(nazwa + "_dno", W - 2 * T - 0.0002, D - 2 * T - 0.0002, m_wn, m_wn, poz=(0, 0, 0.0003))
    obs.append(dno)
    if not otwarte:
        obs.append(plyta(nazwa + "_wieczko", W, D, m_gora, m_wn, poz=(0, 0, H)))
        return rodzic(nazwa, obs)
    # Opis obejmuje: wieczko otwarte: zawias na tylnej gornej krawedzi, uniesione o ~112 st.; jezyk na koncu wieczka.
    wz = plyta(nazwa + "_wieczko", W, D, m_gora, m_wn, poz=(0, -D / 2, 0))
    jz = ksztalt_klapki(nazwa + "_jezyk", W - 0.002, 0.016, m_jezyk, m_wn, 0.45)
    jz.rotation_euler = (math.radians(180 + 12), 0, 0)
    jz.location = (0, -D, 0.0)
    zaw = rodzic(nazwa + "_zawias", [wz, jz])
    zaw.location = (0, D / 2, H)
    zaw.rotation_euler = (math.radians(-112), 0, 0)
    # Opis obejmuje: klapki przeciwpylowe na bokach, lekko rozchylone na zewnatrz.
    for zn in (-1, 1):
        k = ksztalt_klapki(nazwa + f"_klapka{zn}", D - 0.004, 0.019, m_klapki, m_wn, 0.5)
        k.rotation_euler = (0, 0, math.radians(90 * zn))
        kz = rodzic(nazwa + f"_klapka_os{zn}", [k])
        kz.location = (zn * (W / 2 - T), 0, H)
        kz.rotation_euler = (0, math.radians(zn * 28), 0)
        obs.append(kz)
    obs.append(zaw)
    return rodzic(nazwa, obs)


p1 = pudelko("pudelko", False)
p1.location = (0.0, 0.0, 0.0)
p1.rotation_euler = (0, 0, math.radians(-4))
if a.drugie == "otwarte":
    p2 = pudelko("pudelko2", True)
    p2.location = (-0.118, 0.095, 0.0)
    p2.rotation_euler = (0, 0, math.radians(28))
elif a.drugie == "lezace":
    p2 = pudelko("pudelko2", False)
    # Opis obejmuje: lezy na lewym boku, przod do kamery, dluzsza krawedz poziomo.
    p2.rotation_euler = (0, math.radians(90), math.radians(14))
    p2.location = (-0.19, 0.01, W / 2)

# Otoczenie.
if a.blat == "studio":
    mk.podloze(a, rozmiar=2.4, krzywa=True)
else:
    mk.podloze(a, rozmiar=3.0)
    mk.plaszczyzna(
        "sciana",
        3.0,
        1.6,
        mk.material_pbr("sciana", "tynk", skala_m=1.2),
        poz=(0, 0.6, 0.8),
        rot=(math.radians(90), 0, 0),
    )
mk.swiat(a)
CEL = (-0.03, 0.04, 0.085) if a.drugie != "lezace" else (-0.075, 0.02, 0.07)
mk.oswietlenie_stolowe(a, cel=CEL, skala=0.6, moc=150, azymut=-58, wysokosc=38, kamera_az=18, kamera_el=14)
# Opis obejmuje: blenda przed pudelkiem (tylko w odbiciach): folia i polysk na przodzie maja co odbijac.
bl = mk.swiatlo("blenda", (0, -0.04, 0.1), -24, 18, 0.9, 22 * a.swiatlo, rozmiar=0.7, ksztalt="RECTANGLE")
bl.data.size_y = 0.5
bl.visible_diffuse = False
bl.visible_transmission = False
bl.visible_volume_scatter = False


def calosc():
    return mk.kamera_orbita(
        CEL,
        0.74,
        18,
        13,
        ogniskowa=60,
        przyslona=a.przyslona,
        fokus=(0.0, -D / 2, 0.09),
        przesuniecie=(0, 0.05),
    )


def detal():
    f = (0.012, -D / 2, H - 0.04)
    return mk.kamera_orbita(
        f,
        0.42,
        30,
        15,
        ogniskowa=100,
        przyslona=max(a.przyslona * 0.8, 2.8) if a.przyslona else 0,
        fokus=(0.0, -D / 2, H - 0.05),
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
