# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/folder/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Teczka ofertowa A4 220x310 mm: zamknieta teczka i druga otwarta z kieszenia, wizytowka w nacieciach i dokumentami.

Grafika: --okladka (przod, proporcje 220:310, na przykład 1760x2480 px) albo --logo + --kolor (znak na srodku okladki).
Maski wykonczen w proporcjach okladki: --folia (na przykład teczka-folia.png albo 'auto'), --tloczenie, --lakier; --wykonczenie softtouch.
Wnetrze: --wnetrze (rozklad wnetrza 444:310 - lewa strona, grzbiet 4 mm, prawa strona) albo --kolor-wnetrza;
kieszen w kolorze wnetrza (--kieszen = osobna grafika kieszeni 218:105). W kieszeni --dokument (A4) i --wizytowka (85:55).
Ujecia: calosc (teczka zamknieta i otwarta obok, z gory pod katem), detal (folia i faktura okladki pod niskim katem).
Przyklad:
  mockup folder --okladka okladka.png --folia folia.png --wykonczenie softtouch --logo znak.png --ujecie oba -o folder.png
  mockup folder --logo logo.png --kolor '#15131A' --kolor-wnetrza '#FBF9F7' --folia auto --kolor-folii zloto -o folder.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk

p = mk.parser(
    __doc__,
    blat="beton",
    hdri="studio_small_08",
    hdri_moc=0.35,
    przyslona=5.6,
    kolor="#0D0F17",
    wykonczenie="softtouch",
    kolor_folii="srebro",
)
g = p.add_argument_group("teczka")
g.add_argument("--okladka", help="grafika przedniej okladki (220:310)")
g.add_argument("--wnetrze", help="grafika wnetrza: rozklad 444:310 (lewa strona, grzbiet, prawa strona)")
g.add_argument("--kolor-wnetrza", default="#7B5CFF", help="kolor wnetrza i kieszeni, gdy brak --wnetrze")
g.add_argument("--kieszen", help="grafika kieszeni (218:105)")
g.add_argument(
    "--dokument", help="grafika dokumentu A4 w kieszeni (210:297); domyslnie papier firmowy ze znakiem --logo"
)
g.add_argument(
    "--wizytowka",
    help="grafika wizytowki w nacieciach kieszeni (85:55); domyslnie znak --logo na kolorze --kolor",
)
g.add_argument("--grzbiet", type=float, default=4.0, help="szerokosc grzbietu w mm (3-5)")
g.add_argument(
    "--otwarcie", type=float, default=162.0, help="kat otwarcia drugiej teczki w stopniach (180 = plasko)"
)
g.add_argument("--kat", type=float, default=34.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, H, T = 0.220, 0.310, 0.0005  # Opis obejmuje: panel, karton 350 g z laminatem.
S = a.grzbiet / 1000
HK = 0.105  # Opis obejmuje: wysokosc kieszeni.
PX = (1760, 2480)

# Poniższa sekcja obejmuje: grafiki i materialy.
auto = None
if a.okladka:
    okl = a.okladka
    if "--kolor" not in sys.argv:
        px = mk.piksele(a.okladka)
        a.kolor = "#{:02X}{:02X}{:02X}".format(
            *tuple(int(round(v * 255)) for v in px[int(px.shape[0] * 0.6), int(px.shape[1] * 0.03), :3])
        )
elif a.logo:
    okl, auto = mk.sklad(*PX, a.kolor, a.logo, 0.5, 0.4, 0.3)
else:
    sys.exit("Podaj --okladka albo --logo")

kw = dict(podloze="karton", wykonczenie=a.wykonczenie)
m_okl = mk.material_druku(
    "okladka",
    okl,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.3,
    **kw,
)
m_tyl = mk.material_druku(
    "tyl", None, kolor=a.kolor, **kw
)  # Opis obejmuje: tyl lezy na blacie - sam kolor okladki.
m_wn = mk.material_druku("wnetrze", a.wnetrze, kolor=a.kolor_wnetrza, **kw)
m_kiesz = mk.material_druku("kieszen", a.kieszen, kolor=a.kolor_wnetrza, **kw)
m_kraw = mk.material_prosty("krawedz", "#EDEAE4", 0.85)  # Bialy rdzen kartonu na krawedzi ciecia.


def logo_ciemne(sciezka):
    """Opis obejmuje: znak do druku na jasnym papierze: jasny znak przebarwiony na Ink (#1D1B22), ciemny bez zmian."""
    L = mk.piksele(sciezka)
    al = L[..., 3]
    if al.min() > 0.99 or float((L[..., :3].mean(axis=2) * al).sum() / max(al.sum(), 1)) < 0.6:
        return sciezka
    L[..., :3] = mk.hex_srgb("#1D1B22")
    return mk.zapisz_png(L, "logo_ciemne")


if a.dokument:
    dok = a.dokument
elif a.logo:
    dok, _ = mk.sklad(1240, 1754, "#FBF9F7", logo_ciemne(a.logo), 0.16, 0.07, 0.09)
else:
    dok = None
m_dok = mk.material_druku("dokument", dok, kolor="#FBF9F7", podloze="papier-offset")
m_papier = mk.material_prosty("papier", "#F6F4F0", 0.8)
wiz = a.wizytowka
if not wiz and a.logo:
    wiz, _ = mk.sklad(1700, 1100, a.kolor if mk.jasnosc(a.kolor) < 0.5 else "#15131A", a.logo, 0.5, 0.5, 0.3)
m_wiz = (
    mk.material_druku("wizytowka", wiz, kolor="#FBF9F7", podloze="papier", wykonczenie="mat") if wiz else None
)


# Poniższa sekcja obejmuje: geometria.
def obrys(x0, x1, y0, y1, r, seg=6, rogi=(1, 1, 1, 1)):
    """Opis obejmuje: prostokat z zaokraglonymi rogami (prawy dolny, prawy gorny, lewy gorny, lewy dolny), przeciwnie do wskazowek."""
    pts = []
    for (cx, cy, a0), on in zip(
        ((x1, y0, -90), (x1, y1, 0), (x0, y1, 90), (x0, y0, 180)), rogi, strict=False
    ):
        if not on or r <= 0:
            pts.append((cx, cy))
            continue
        ox = cx - r if cx == x1 else cx + r
        oy = cy + r if cy == y0 else cy - r
        for k in range(seg + 1):
            t = math.radians(a0 + 90 * k / seg)
            pts.append((ox + r * math.cos(t), oy + r * math.sin(t)))
    return pts


def pryzma(nazwa, pts, z0, z1, mats, ramka, lustro_dol=True):
    """Opis obejmuje: plyta z obrysu: gora (mat 0), spod (mat 1), krawedz (mat 2); UV rzut w ramce (x0, x1, y0, y1)."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UV")
    dol = [bm.verts.new((x, y, z0)) for x, y in pts]
    gora = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(gora).material_index = 0
    bm.faces.new(dol[::-1]).material_index = 1
    n = len(pts)
    for i in range(n):
        bm.faces.new((dol[i], dol[(i + 1) % n], gora[(i + 1) % n], gora[i])).material_index = 2
    rx0, rx1, ry0, ry1 = ramka
    for f in bm.faces:
        for lp in f.loops:
            u = (lp.vert.co.x - rx0) / (rx1 - rx0)
            v = (lp.vert.co.y - ry0) / (ry1 - ry0)
            lp[uvl].uv = (1 - u, v) if (f.material_index == 1 and lustro_dol) else (u, v)
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    for m in mats:
        me.materials.append(m)
    b = ob.modifiers.new("faza", "BEVEL")
    b.width = min(0.00015, (z1 - z0) * 0.3)
    b.segments = 2
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(60)
    return ob


def rodzic(nazwa):
    return mk.dodaj(bpy.data.objects.new(nazwa, None))


R = 0.003


def teczka_zamknieta(nazwa):
    """Opis obejmuje: zamknieta teczka: tyl na blacie, grzbiet po lewej, przod na wysokosci grzbietu."""
    r = rodzic(nazwa)
    x0, x1 = -W / 2, W / 2
    pan = obrys(x0, x1, -H / 2, H / 2, R, rogi=(1, 1, 0, 0))
    cz = [
        pryzma(nazwa + "_tyl", pan, 0.0, T, [m_wn, m_tyl, m_kraw], (x0 - W - S, x1, -H / 2, H / 2)),
        pryzma(nazwa + "_przod", pan, S - T, S, [m_okl, m_wn, m_kraw], (x0, x1, -H / 2, H / 2)),
    ]
    # Opis obejmuje: grzbiet: dwa zagniecenia, lekko wypukly.
    V, F = [], []
    for _j, y in enumerate((-H / 2, H / 2)):
        for k in range(9):
            t = k / 8
            V.append((x0 - 0.0006 * math.sin(math.pi * t), y, T * 0.5 + (S - T) * t))
    for k in range(8):
        F.append((k, 9 + k, 9 + k + 1, k + 1))
    gr = mk.siatka(nazwa + "_grzbiet", V, F, None, m_tyl, gladko=True)
    so = gr.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = T
    so.offset = 0
    cz.append(gr)
    # Opis obejmuje: dokumenty w srodku (widoczne tylko w szczelinie na krawedzi).
    cz.append(
        pryzma(
            nazwa + "_srodek",
            obrys(x0 + 0.004, x1 - 0.008, -H / 2 + 0.006, H / 2 - 0.008, 0.0),
            T,
            S - T - 0.0003,
            [m_papier, m_papier, m_papier],
            (0, 1, 0, 1),
        )
    )
    for c in cz:
        c.parent = r
    return r


def teczka_otwarta(nazwa, kat):
    """Opis obejmuje: otwarta teczka wnetrzem do gory: prawa strona z kieszenia na blacie (x 0..W), grzbiet (x -S..0),
    lewa strona obrocona wokol krawedzi grzbietu o (180 - kat) stopni."""
    r = rodzic(nazwa)
    ramka_wn = (-W - S, W, -H / 2, H / 2)
    cz = []
    prawa = obrys(0.0, W, -H / 2, H / 2, R, rogi=(1, 1, 0, 0))
    cz.append(pryzma(nazwa + "_prawa", prawa, 0.0, T, [m_wn, m_tyl, m_kraw], ramka_wn))
    grz = obrys(-S, 0.0, -H / 2, H / 2, 0.0)
    cz.append(pryzma(nazwa + "_grzbiet", grz, 0.0, T, [m_wn, m_tyl, m_kraw], ramka_wn))
    # Opis obejmuje: lewa strona: budowana plasko (x -S-W..-S), potem obrot wokol osi y na krawedzi x=-S.
    lewa = obrys(-S - W, -S, -H / 2, H / 2, R, rogi=(0, 0, 1, 1))
    lw = pryzma(nazwa + "_lewa", lewa, 0.0, T, [m_wn, m_okl, m_kraw], ramka_wn, lustro_dol=False)
    # Opis obejmuje: UV spodu lewej strony = okladka (widziana od spodu, wiec odbita symetrycznie wzgledem ramki okladki).
    uvl = lw.data.uv_layers["UV"]
    for poly in lw.data.polygons:
        if poly.material_index == 1:
            for li, vi in zip(poly.loop_indices, poly.vertices, strict=False):
                x, y = lw.data.vertices[vi].co.x, lw.data.vertices[vi].co.y
                uvl.data[li].uv = (1 - (x - (-S - W)) / W, (y + H / 2) / H)
    zaw = rodzic(nazwa + "_zawias")
    zaw.location = (-S, 0, T * 0.5)
    lw.parent = zaw
    lw.location = (S, 0, -T * 0.5)
    zaw.rotation_euler = (0, math.radians(180 - kat), 0)
    cz.append(zaw)
    # Opis obejmuje: dokumenty w kieszeni (lekki wachlarz), kieszen, wizytowka w nacieciach.
    for i, (dx, dy, rz) in enumerate(((0.006, 0.012, -1.2), (0.0055, 0.009, 0.6), (0.005, 0.006, 0.0))):
        m = m_dok if i == 2 else m_papier
        ark = mk.arkusz(
            nazwa + f"_dok{i}",
            0.210,
            0.297,
            0.0001,
            m,
            m_papier,
            m_papier,
            poz=(dx + 0.105, -H / 2 + dy + 0.1485, T + 0.00005 + i * 0.00012),
            rot_z=math.radians(rz),
        )
        cz.append(ark)
    zk = T + 0.0006
    kiesz = obrys(0.0015, W - 0.0015, -H / 2 + 0.0008, -H / 2 + HK, 0.006, rogi=(0, 1, 1, 0))
    kp = pryzma(
        nazwa + "_kieszen",
        kiesz,
        zk,
        zk + T,
        [m_kiesz, m_kiesz, m_kraw],
        (0.0015, W - 0.0015, -H / 2, -H / 2 + HK),
    )
    cz.append(kp)
    if m_wiz is not None:
        wx, wy = W * 0.66, -H / 2 + HK * 0.5
        cz.append(
            mk.arkusz(
                nazwa + "_wizytowka",
                0.085,
                0.055,
                0.00045,
                m_wiz,
                m_papier,
                m_papier,
                poz=(wx, wy, zk + T + 0.00003),
            )
        )
        # Naciecia: trojkaty kieszeni przykrywajace dolne rogi wizytowki.
        for sx in (-1, 1):
            cx, cy = wx + sx * 0.0425, wy - 0.0275
            tri = [
                (cx - sx * 0.0005, cy - 0.0005),
                (cx - sx * 0.014, cy - 0.0005),
                (cx - sx * 0.0005, cy + 0.014),
            ]
            if sx > 0:
                tri = tri[::-1]
            tri = [(x + sx * 0.0012, y - 0.0012) for x, y in tri]
            t_ = pryzma(
                nazwa + f"_rog{sx}",
                tri,
                zk + T + 0.0005,
                zk + T + 0.0005 + T * 0.6,
                [m_kiesz, m_kiesz, m_kraw],
                (0.0015, W - 0.0015, -H / 2, -H / 2 + HK),
            )
            cz.append(t_)
    for c in cz:
        if c.parent is None:
            c.parent = r
    return r


t1 = teczka_zamknieta("teczka")
t1.location = (-0.19, 0.05, 0.0)
t1.rotation_euler = (0, 0, math.radians(-11))
t2 = teczka_otwarta("teczka_otwarta", a.otwarcie)
t2.location = (0.1, -0.035, 0.0)
t2.rotation_euler = (0, 0, math.radians(4))

mk.podloze(a, rozmiar=4.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=0.9, moc=70, azymut=-60, wysokosc=42)


def blenda(nazwa, cel, cam_az, cam_el, moc, odl=0.6, rozm=(0.5, 0.22)):
    """Opis obejmuje: blenda widoczna tylko w odbiciach (folia, lakier) - w kierunku lustrzanym do kamery."""
    o = mk.swiatlo(
        nazwa,
        cel,
        cam_az + 180,
        cam_el,
        odl,
        moc,
        rozmiar=rozm[0],
        ksztalt="RECTANGLE",
        kolor=(1.0, 0.98, 0.95),
    )
    o.data.size_y = rozm[1]
    o.visible_diffuse = False
    o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


def punkt_t1(lx, ly, z):
    c, s = math.cos(t1.rotation_euler.z), math.sin(t1.rotation_euler.z)
    return (t1.location.x + c * lx - s * ly, t1.location.y + s * lx + c * ly, z)


K_AZ, K_EL = 4, 90 - a.kat
D_AZ, D_EL = -20, 30
b_cal = blenda(
    "blenda_calosc", punkt_t1(0, H * 0.1, S), K_AZ, K_EL + 3, 0.7 * a.swiatlo, odl=0.9, rozm=(0.4, 0.1)
)
b_det = blenda(
    "blenda_detal", punkt_t1(0, H * 0.1, S), D_AZ, D_EL + 6, 0.3 * a.swiatlo, odl=0.5, rozm=(0.3, 0.05)
)


def calosc():
    b_cal.hide_render, b_det.hide_render = False, True
    return mk.kamera_orbita(
        (0.018, -0.005, 0.0), 1.0, K_AZ, K_EL, ogniskowa=50, przyslona=a.przyslona, fokus=(0.0, 0.0, 0)
    )


def detal():
    b_cal.hide_render, b_det.hide_render = True, False
    f = punkt_t1(0.0, H * 0.1, S)
    return mk.kamera_orbita(
        f,
        0.34,
        D_AZ,
        D_EL,
        ogniskowa=90,
        przyslona=max(a.przyslona * 0.6, 2.8) if a.przyslona else 0,
        fokus=f,
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
