# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/stationery/notepad/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Notes A5 w twardej oprawie: zaokraglone rogi, gumka zamykajaca, tasiemka zakladki i blok kartek widoczny z boku.

Grafika okladki: --okladka w proporcjach okladki 152:214 (na przykład 1520x2140 px) albo --logo + --kolor (znak na srodku).
Wykonczenie okladki: --wykonczenie (domyslnie softtouch), --tloczenie auto + --tloczenie-typ wklesle (tloczenie znaku),
--folia auto (hot-stamping znaku), --lakier auto. Gumka: --kolor-gumki; zakladka: --zakladka #RRGGBB albo brak.
Ujecia: calosc (dwa notesy na blacie z gory pod katem, widac blok kartek i zakladke), detal (tloczenie znaku pod niskim katem z gumka).
Przyklad:
  mockup notepad --logo znak-bialy.png --kolor '#15131A' --tloczenie auto --tloczenie-typ wklesle --ujecie oba -o notepad.png
  mockup notepad --okladka okladka.png --folia auto --logo znak.png --kolor-gumki '#15131A' --zakladka brak -o notepad.png
"""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk

p = mk.parser(
    __doc__,
    blat="dab",
    hdri="studio_small_08",
    hdri_moc=0.35,
    przyslona=4.5,
    kolor="#15131A",
    wykonczenie="softtouch",
)
g = p.add_argument_group("notes")
g.add_argument("--okladka", help="grafika przedniej okladki (152:214)")
g.add_argument("--kolor-gumki", default="#7B5CFF", help="kolor gumki zamykajacej (#RRGGBB) albo 'brak'")
g.add_argument("--zakladka", default="#7B5CFF", help="kolor tasiemki zakladki (#RRGGBB) albo 'brak'")
g.add_argument("--kolor-kartek", default="#F3EEE4", help="kolor kartek (blok widoczny z boku)")
g.add_argument("--drugi", default="tak", choices=["tak", "nie"], help="drugi notes pod spodem (kompozycja)")
g.add_argument(
    "--kolor-drugiego",
    default="#7B5CFF",
    help="kolor okladki drugiego notesu (przy skladzie z --logo); gumka w kolorze --kolor",
)
g.add_argument("--kat", type=float, default=38.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

# Opis obejmuje: wymiary (m): okladka 152x214, blok 146x208, tektura 2.4 mm, blok 11 mm.
WC, HC, TB = 0.152, 0.214, 0.0024
WB, HB, TK = 0.146, 0.208, 0.011
TC = 2 * TB + TK  # Opis obejmuje: grubosc notesu.
RC = 0.0065  # Promien rogow.
PX = (1520, 2140)

auto = None
if a.okladka:
    okl = a.okladka
elif a.logo:
    okl, auto = mk.sklad(*PX, a.kolor, a.logo, 0.5, 0.45, 0.2)
else:
    okl = None
m_okl = mk.material_druku(
    "okladka",
    okl,
    kolor=a.kolor,
    podloze="papier",
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.45,
)
m_okl_tyl = mk.material_druku("okladka_tyl", None, kolor=a.kolor, podloze="papier", wykonczenie=a.wykonczenie)
if a.okladka or not a.logo:
    m_okl2, m_okl2_tyl = m_okl, m_okl_tyl
else:
    okl2, auto2 = mk.sklad(*PX, a.kolor_drugiego, a.logo, 0.5, 0.45, 0.2)
    m_okl2 = mk.material_druku(
        "okladka2",
        okl2,
        podloze="papier",
        wykonczenie=a.wykonczenie,
        folia=mk.maska(a.folia, auto2),
        kolor_folii=a.kolor_folii,
        tloczenie=mk.maska(a.tloczenie, auto2),
        tloczenie_typ=a.tloczenie_typ,
        lakier=mk.maska(a.lakier, auto2),
        glebokosc_mm=0.45,
    )
    m_okl2_tyl = mk.material_druku(
        "okladka2_tyl", None, kolor=a.kolor_drugiego, podloze="papier", wykonczenie=a.wykonczenie
    )
m_wyklejka = mk.material_prosty("wyklejka", a.kolor_kartek, 0.8)


def material_kartek(nazwa):
    """Opis obejmuje: brzegi bloku: drobne warstwy kartek (szum rozciagniety wzdluz stron) i lekki cien miedzy nimi."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pr, _ = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (40, 40, 9000)
    lt.new(tc.outputs["Object"], mp.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.0
    nz.inputs["Detail"].default_value = 2
    lt.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.82
    mr.inputs["To Max"].default_value = 1.05
    lt.new(nz.outputs["Fac"], mr.inputs["Value"])
    c = mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, mk.hex_lin(a.kolor_kartek), (1, 1, 1, 1))
    mm = c.node
    lt.new(mr.outputs["Result"], mm.inputs[7])
    lt.new(c, pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.85
    b = n.new("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.00005
    b.inputs["Strength"].default_value = 0.6
    lt.new(nz.outputs["Fac"], b.inputs["Height"])
    lt.new(b.outputs["Normal"], pr.inputs["Normal"])
    return m


m_kartki = material_kartek("kartki")


def material_gumki(nazwa, kolor):
    """Opis obejmuje: tasma elastyczna: splot w poprzek tasmy (fale), polysk nici poliestrowej, sheen."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pr, _ = mk._uzyj(m)
    pr.inputs["Base Color"].default_value = mk.hex_lin(kolor)
    pr.inputs["Roughness"].default_value = 0.34
    pr.inputs["Sheen Weight"].default_value = 0.6
    pr.inputs["Sheen Roughness"].default_value = 0.35
    pr.inputs["Sheen Tint"].default_value = (*[min(1, c * 1.6 + 0.15) for c in mk.hex_lin(kolor)[:3]], 1)
    tc = n.new("ShaderNodeTexCoord")
    w = n.new("ShaderNodeTexWave")
    w.wave_type = "BANDS"
    w.bands_direction = "Y"
    w.inputs["Scale"].default_value = 520
    w.inputs["Distortion"].default_value = 1.2
    w.inputs["Detail"].default_value = 1
    lt.new(tc.outputs["UV"], w.inputs["Vector"])
    b = n.new("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.00025
    b.inputs["Strength"].default_value = 0.8
    lt.new(w.outputs["Fac"], b.inputs["Height"])
    lt.new(b.outputs["Normal"], pr.inputs["Normal"])
    return m


def material_satyny(nazwa, kolor):
    m = bpy.data.materials.new(nazwa)
    n, lt, pr, _ = mk._uzyj(m)
    pr.inputs["Base Color"].default_value = mk.hex_lin(kolor)
    pr.inputs["Roughness"].default_value = 0.28
    pr.inputs["Anisotropic"].default_value = 0.7
    pr.inputs["Sheen Weight"].default_value = 0.3
    tc = n.new("ShaderNodeTexCoord")
    tg = n.new("ShaderNodeTangent")
    tg.direction_type = "UV_MAP"
    tg.uv_map = "UV"
    lt.new(tg.outputs["Tangent"], pr.inputs["Tangent"])
    w = n.new("ShaderNodeTexWave")
    w.wave_type = "BANDS"
    w.bands_direction = "X"
    w.inputs["Scale"].default_value = 240
    w.inputs["Distortion"].default_value = 0.5
    lt.new(tc.outputs["UV"], w.inputs["Vector"])
    b = n.new("ShaderNodeBump")
    b.inputs["Distance"].default_value = 0.00004
    lt.new(w.outputs["Fac"], b.inputs["Height"])
    lt.new(b.outputs["Normal"], pr.inputs["Normal"])
    return m


# Poniższa sekcja obejmuje: geometria.
def obrys(x0, x1, y0, y1, r_lewy, r_prawy, seg=10):
    """Opis obejmuje: prostokat z zaokraglonymi rogami (lewe i prawe osobno), przeciwnie do wskazowek zegara."""
    pts = []
    for cx, cy, r, a0 in (
        (x1, y0, r_prawy, -90),
        (x1, y1, r_prawy, 0),
        (x0, y1, r_lewy, 90),
        (x0, y0, r_lewy, 180),
    ):
        if r <= 0:
            pts.append((cx, cy))
            continue
        ox = cx - r if cx == x1 else cx + r
        oy = cy + r if cy == y0 else cy - r
        for k in range(seg + 1):
            t = math.radians(a0 + 90 * k / seg)
            pts.append((ox + r * math.cos(t), oy + r * math.sin(t)))
    return pts


def pryzma(nazwa, pts, z0, z1, mats, faza=0.0, uv_ramka=None):
    """Opis obejmuje: graniastoslup z obrysu: gora (mat 0, UV rzut z gory w ramce uv_ramka), spod (mat 1), boki (mat 2)."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UV")
    dol = [bm.verts.new((x, y, z0)) for x, y in pts]
    gora = [bm.verts.new((x, y, z1)) for x, y in pts]
    fg = bm.faces.new(gora)
    fg.material_index = 0
    fd = bm.faces.new(dol[::-1])
    fd.material_index = 1
    n = len(pts)
    for i in range(n):
        f = bm.faces.new((dol[i], dol[(i + 1) % n], gora[(i + 1) % n], gora[i]))
        f.material_index = 2
    xs = [q[0] for q in pts]
    ys = [q[1] for q in pts]
    rx0, rx1, ry0, ry1 = uv_ramka or (min(xs), max(xs), min(ys), max(ys))
    for f in bm.faces:
        for lp in f.loops:
            x, y = lp.vert.co.x, lp.vert.co.y
            u, v = (x - rx0) / (rx1 - rx0), (y - ry0) / (ry1 - ry0)
            lp[uvl].uv = (1 - u, v) if f.material_index == 1 else (u, v)
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    for m in mats:
        me.materials.append(m)
    if faza:
        b = ob.modifiers.new("faza", "BEVEL")
        b.width = faza
        b.segments = 3
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(50)
    me.shade_smooth()
    try:
        ob.modifiers.new("normalne", "WEIGHTED_NORMAL").keep_sharp = True
    except Exception:
        pass
    return ob


def tasma(nazwa, sciezka, szer, grub, material, n_szer=6, gladko=True):
    """Opis obejmuje: tasma wzdluz sciezki: lista (punkt, wektor_w_poprzek). Grubosc Solidify do srodka; UV: u w poprzek, v = dlugosc (m)."""
    V, F, UV = [], [], []
    dl = 0.0
    for k, (pt, bok) in enumerate(sciezka):
        if k:
            dl += (pt - sciezka[k - 1][0]).length
        for i in range(n_szer + 1):
            t = i / n_szer - 0.5
            V.append(tuple(pt + bok * (t * szer)))
            UV.append((t + 0.5, dl))
    for k in range(len(sciezka) - 1):
        for i in range(n_szer):
            a_ = k * (n_szer + 1) + i
            F.append((a_, a_ + 1, a_ + n_szer + 2, a_ + n_szer + 1))
    ob = mk.siatka(nazwa, V, F, UV, material, gladko=gladko)
    so = ob.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = grub
    so.offset = 0.0
    so.use_even_offset = True
    b = ob.modifiers.new("faza", "BEVEL")
    b.width = grub * 0.35
    b.segments = 2
    b.limit_method = "ANGLE"
    return ob


def notes(nazwa, m_okl, m_okl_tyl, m_gumka, zakladka=True):
    """Notes lezacy na tylnej okladce, grzbiet po lewej (x < 0); zwraca pusty obiekt-rodzica."""
    rodzic = mk.dodaj(bpy.data.objects.new(nazwa, None))
    cz = []
    xl = -WC / 2
    ramka = (xl, WC / 2, -HC / 2, HC / 2)
    okl_pts = obrys(xl, WC / 2, -HC / 2, HC / 2, 0.0008, RC)
    cz.append(pryzma(nazwa + "_tyl", okl_pts, 0.0, TB, [m_wyklejka, m_okl_tyl, m_okl_tyl], faza=0.0009))
    cz.append(
        pryzma(
            nazwa + "_przod", okl_pts, TB + TK, TC, [m_okl, m_wyklejka, m_okl], faza=0.0009, uv_ramka=ramka
        )
    )
    # Opis obejmuje: blok kartek (cofniety o 3 mm od krawedzi okladki), lekko wybrzuszony na przedniej krawedzi.
    blok = obrys(xl + 0.002, xl + 0.002 + WB, -HB / 2, HB / 2, 0.0, RC - 0.002)
    cz.append(
        pryzma(
            nazwa + "_blok", blok, TB - 0.0002, TB + TK + 0.0002, [m_kartki, m_kartki, m_kartki], faza=0.0006
        )
    )
    # Opis obejmuje: grzbiet: polowa rury laczaca okladki.
    R = TC / 2
    seg = 16
    V, F = [], []
    for _j, y in enumerate((-HC / 2, HC / 2)):
        for k in range(seg + 1):
            t = math.radians(90 + 180 * k / seg)
            V.append((xl + 0.001 + R * 0.55 * math.cos(t), y, R + R * math.sin(t)))
    for k in range(seg):
        F.append((k, seg + 1 + k, seg + 1 + k + 1, k + 1))
    gr = mk.siatka(nazwa + "_grzbiet", V, F, None, m_okl_tyl, gladko=True)
    so = gr.modifiers.new("grubosc", "SOLIDIFY")
    so.thickness = TB * 0.8
    so.offset = -1
    cz.append(gr)
    if m_gumka is not None:
        xg = WC / 2 - 0.017
        rg = 0.0016
        gg = 0.0011
        sc = []
        # Prostokat w plaszczyznie (y, z) wokol okladek; zaokraglone przejscia przez krawedzie.
        ym, zt, zb = HC / 2 + gg / 2, TC + gg / 2 - 0.0002, gg / 2
        naroza = [
            ((ym - rg, zt - rg), 0),
            ((ym - rg, zb + rg), -90),
            ((-ym + rg, zb + rg), 180),
            ((-ym + rg, zt - rg), 90),
        ]
        pts = []
        for (cy, cz_), a0 in (
            (naroza[0][0], 90),
            (naroza[1][0], 0),
            (naroza[2][0], -90),
            (naroza[3][0], 180),
        ):
            for k in range(9):
                t = math.radians(a0 - 90 * k / 8)
                pts.append(Vector((xg, cy + rg * math.cos(t), cz_ + rg * math.sin(t))))
        pts.append(pts[0])
        # Zageszczenie odcinkow prostych.
        gest = []
        for k in range(len(pts) - 1):
            p0, p1 = pts[k], pts[k + 1]
            nn = max(1, int((p1 - p0).length / 0.004))
            for s in range(nn):
                gest.append(p0.lerp(p1, s / nn))
        gest.append(pts[-1])
        sc = [(q, Vector((1, 0, 0))) for q in gest]
        cz.append(tasma(nazwa + "_gumka", sc, 0.0068, gg, m_gumka))
    if zakladka:
        xz = 0.012
        sc = []
        # Opis obejmuje: Z bloku przez dolna krawedz, w dol na blat, potem lezy z lekkim lukiem.
        zmid = TB + TK * 0.55
        punkty = [Vector((xz, -HB / 2 + 0.012, zmid)), Vector((xz, -HB / 2, zmid))]
        for k in range(1, 13):
            t = k / 12
            y = -HB / 2 - 0.016 * t
            z = zmid * (1 - t) ** 2 + 0.00015 * (1 - (1 - t) ** 2)
            punkty.append(Vector((xz + 0.002 * t, y, max(z, 0.00015))))
        for k in range(1, 16):
            t = k / 15
            punkty.append(Vector((xz + 0.002 + 0.026 * t**1.5, -HB / 2 - 0.016 - 0.036 * t, 0.00015)))
        for k, q in enumerate(punkty):
            nast = punkty[min(k + 1, len(punkty) - 1)] - punkty[max(k - 1, 0)]
            bok = Vector((0, 0, 1)).cross(nast).normalized() * -1
            if abs(bok.z) > 0.2:
                bok = Vector((1, 0, 0))
            sc.append((q, Vector((bok.x, bok.y, 0)).normalized()))
        z_ob = tasma(nazwa + "_zakladka", sc, 0.006, 0.00022, m_zakl, n_szer=4)
        # Koncowka wycieta w jaskolczy ogon.
        me = z_ob.data
        ost = len(punkty) - 1
        for i in range(5):
            v = me.vertices[ost * 5 + i]
            t = abs(i / 4 - 0.5) * 2
            kier = (punkty[-1] - punkty[-2]).normalized()
            v.co = Vector(v.co) - kier * 0.004 * (1 - t)
        cz.append(z_ob)
    for c in cz:
        c.parent = rodzic
    return rodzic


m_gumka = material_gumki("gumka", a.kolor_gumki) if a.kolor_gumki != "brak" else None
m_zakl = material_satyny("zakladka", a.zakladka) if a.zakladka != "brak" else None

if a.drugi == "tak":
    # Stos: dolny notes z zakladka opadajaca na blat, gorny obrocony, lezy na gumce dolnego.
    n2 = notes(
        "notes2",
        m_okl2,
        m_okl2_tyl,
        material_gumki("gumka2", a.kolor) if m_gumka is not None else None,
        zakladka=m_zakl is not None,
    )
    n2.location = (-0.022, 0.03, 0.0)
    n2.rotation_euler = (0, 0, math.radians(11))
    n1 = notes("notes", m_okl, m_okl_tyl, m_gumka, zakladka=False)
    n1.location = (0.004, -0.004, TC + (0.0011 if m_gumka is not None else 0.0))
    n1.rotation_euler = (0, 0, math.radians(-8))
else:
    n1 = notes("notes", m_okl, m_okl_tyl, m_gumka, zakladka=m_zakl is not None)
    n1.location = (0.0, 0.0, 0.0)
    n1.rotation_euler = (0, 0, math.radians(-10))
Z1 = n1.location.z

mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=0.7, moc=110, azymut=-118, wysokosc=36)


def calosc():
    return mk.kamera_orbita(
        (-0.004, 0.0, 0.01),
        0.56,
        18,
        90 - a.kat,
        ogniskowa=50,
        przyslona=a.przyslona,
        fokus=(0.0, 0.0, Z1 + TC),
    )


def detal():
    c, s = math.cos(n1.rotation_euler.z), math.sin(n1.rotation_euler.z)
    lx, ly = 0.014, HC * 0.03
    f = (n1.location.x + c * lx - s * ly, n1.location.y + s * lx + c * ly, Z1 + TC)
    return mk.kamera_orbita(
        f, 0.25, 24, 22, ogniskowa=90, przyslona=max(a.przyslona * 0.7, 2.8) if a.przyslona else 0, fokus=f
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
