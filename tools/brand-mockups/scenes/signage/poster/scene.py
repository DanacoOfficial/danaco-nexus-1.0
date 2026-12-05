# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/signage/poster/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Plakat na scianie (A3, A2, B2, B1, 50x70): w ramie z szyba, przyklejony tasma albo na klipsach; papier lekko pofalowany, cien okna.

Grafika: --plakat (pionowo; proporcje formatu, na przykład A3 297x420 mm = 1:1,414; inne proporcje sa kadrowane do srodka, bez rozciagania)
albo --logo + --kolor. Skala realna: format w mm (--format), srodek plakatu 1,55 m nad podloga, rama 25 mm odsunieta 8 mm od sciany.
Swiatlo: slonce z boku przez okno (--cien okno, domyslnie) albo miekkie swiatlo okna (--cien brak); obok stolik i roslina dla skali.
Ujecia: calosc (sciana z plakatem z ok. 2,8 m, 50 mm), detal (naroznik: faktura papieru, tasma / klips / profil ramy, 100 mm).
Przyklad:
  mockup poster --plakat plakat-a3.png --format B2 --mocowanie rama --ujecie oba -o poster.png
  mockup poster --plakat plakat-a3-praca.png --format A2 --mocowanie tasma --sciana beton -o poster.png
  mockup poster --plakat plakat-a3.png --mocowanie klipsy --cien brak -o poster.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
from mathutils import Matrix, Vector

FORMATY = {
    "A3": (0.297, 0.420),
    "A2": (0.420, 0.594),
    "A1": (0.594, 0.841),
    "B2": (0.500, 0.707),
    "B1": (0.707, 1.000),
    "50x70": (0.500, 0.700),
}
p = mk.parser(
    __doc__,
    hdri="small_empty_room_1",
    hdri_moc=0.3,
    hdri_obrot=150.0,
    przyslona=5.6,
    blat="wood_floor",
    cien="okno",
    kolor="#15131A",
    wykonczenie="mat",
)
g = p.add_argument_group("plakat")
g.add_argument("--plakat", help="grafika plakatu (pionowo)")
g.add_argument("--format", default="B2", choices=list(FORMATY), help="format plakatu")
g.add_argument(
    "--mocowanie",
    default="tasma",
    choices=["rama", "tasma", "klipsy"],
    help="rama z szyba, tasma papierowa na rogach albo klipsy na gwozdziach",
)
g.add_argument(
    "--kolor-ramy", default="#1B1B1D", help="kolor profilu ramy (czarny, #C9C9CB aluminium, #B98E5E dab)"
)
g.add_argument("--papier", default="papier-offset", choices=list(mk.PODLOZA), help="podloze druku")
g.add_argument("--sciana", default="tynk", choices=["tynk", "beton", "farba", "cegla"], help="sciana")
g.add_argument("--kolor-sciany", default="#EDEAE5", help="kolor sciany (tynk, farba)")
g.add_argument("--rekwizyty", default="tak", choices=["tak", "nie"], help="stolik i roslina obok (skala)")
a = mk.argumenty(p)
mk.nowa_scena(a)

PW, PH = FORMATY[a.format]
ZC = 1.55
RAMA = a.mocowanie == "rama"
PROF = 0.025 if RAMA else 0.0  # Opis obejmuje: szerokosc profilu ramy.
ODST = 0.008  # Odsuniecie ramy od sciany.


# Poniższa sekcja obejmuje: pomocnicze.
def box_projekcja(m, blend=0.2):
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image and n.image.source == "FILE":
            n.projection = "BOX"
            n.projection_blend = blend
    return m


def kadruj(sciezka, proporcja, nazwa):
    t = mk.piksele(sciezka)
    h, w = t.shape[:2]
    if abs(w / h - proporcja) < 0.004:
        return sciezka
    if w / h > proporcja:
        nw = int(round(h * proporcja))
        x0 = (w - nw) // 2
        t = t[:, x0 : x0 + nw]
    else:
        nh = int(round(w / proporcja))
        y0 = (h - nh) // 2
        t = t[y0 : y0 + nh]
    t = t.copy()
    t[..., 3] = 1.0
    return mk.zapisz_png(t, nazwa)


def prostopadloscian(nazwa, x0, y0, z0, x1, y1, z1, material, faza=0.0, segmenty=2):
    c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    if faza > 0:
        return mk.zaokraglony_prostopadloscian(
            nazwa, x1 - x0, y1 - y0, z1 - z0, faza, material, poz=c, segmenty=segmenty
        )
    bpy.ops.mesh.primitive_cube_add(size=1, location=c)
    ob = bpy.context.object
    ob.name = nazwa
    ob.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(scale=True)
    if material:
        ob.data.materials.append(material)
    return ob


def mat_farba(nazwa, kolor):
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 180
    nz.inputs["Detail"].default_value = 10
    nz.inputs["Roughness"].default_value = 0.65
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    nz2 = n.new("ShaderNodeTexNoise")
    nz2.inputs["Scale"].default_value = 0.8
    nz2.inputs["Detail"].default_value = 3
    lt.new(tc.outputs["Object"], nz2.inputs["Vector"])
    lt.new(
        mk.mix_rgb_blend(n, lt, "OVERLAY", 0.06, mk.hex_lin(kolor), nz2.outputs["Color"]),
        pb.inputs["Base Color"],
    )
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.72
    mr.inputs["To Max"].default_value = 0.9
    lt.new(nz.outputs["Fac"], mr.inputs["Value"])
    lt.new(mr.outputs["Result"], pb.inputs["Roughness"])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.15
    bu.inputs["Distance"].default_value = 0.0006
    lt.new(nz.outputs["Fac"], bu.inputs["Height"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    pb.inputs["Specular IOR Level"].default_value = 0.35
    return m


def mat_tasma(nazwa):
    """Opis obejmuje: tasma papierowa (washi / malarska): polprzezroczysty papier, lekko kremowy, matowy."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, out = mk._uzyj(m)
    pb.inputs["Base Color"].default_value = mk.hex_lin("#EFE8D8")
    pb.inputs["Roughness"].default_value = 0.75
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1500
    nz.inputs["Detail"].default_value = 6
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.3
    lt.new(nz.outputs["Fac"], bu.inputs["Height"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    tr = n.new("ShaderNodeBsdfTranslucent")
    tr.inputs["Color"].default_value = mk.hex_lin("#EFE8D8")
    mx = n.new("ShaderNodeMixShader")
    mx.inputs["Fac"].default_value = 0.4
    lt.new(pb.outputs[0], mx.inputs[1])
    lt.new(tr.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    return m


def na_sciane(ob, y):
    """Opis obejmuje: obiekt zbudowany w XY (Z = ku widzowi): pionowo na scianie, srodek na wys. ZC."""
    ob.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    ob.location = (0.0, y, ZC)
    return ob


# Poniższa sekcja obejmuje: grafika i papier.
if a.plakat:
    graf = kadruj(a.plakat, PW / PH, "plakat_kadr")
else:
    if not a.logo:
        sys.exit("Podaj --plakat albo --logo")
    graf, _ = mk.sklad(1414, 2000, a.kolor, a.logo, 0.5, 0.45, 0.4)
m_druk = mk.material_druku("plakat", graf, podloze=a.papier, wykonczenie=a.wykonczenie)
m_spod = mk.material_prosty("spod", "#F1EFEA", 0.8)
m_ciemny = mk.material_prosty("tyl_ramy", "#1B1B1D", 0.6)

if RAMA:
    # Opis obejmuje: rama: profil 25 x 20 mm z faza, szyba, plecy z plyty; plakat plasko pod szyba.
    rw, rh = PW + 2 * PROF, PH + 2 * PROF
    m_rama = mk.material_prosty(
        "rama",
        a.kolor_ramy,
        0.32,
        0.6 if a.kolor_ramy in ("#C9C9CB",) else 0.0,
        Coat_Weight=0.4,
        Coat_Roughness=0.2,
    )
    y_lico = -ODST - 0.02
    for x0, z0, x1, z1 in (
        (-rw / 2, -rh / 2, rw / 2, -PH / 2),
        (-rw / 2, PH / 2, rw / 2, rh / 2),
        (-rw / 2, -PH / 2, -PW / 2, PH / 2),
        (PW / 2, -PH / 2, rw / 2, PH / 2),
    ):
        prostopadloscian("profil", x0, y_lico, ZC + z0, x1, -ODST, ZC + z1, m_rama, faza=0.0025)
    prostopadloscian("plecy", -PW / 2, -ODST - 0.004, ZC - PH / 2, PW / 2, -ODST, ZC + PH / 2, m_ciemny)
    # Szyba jako warstwa coat na plakacie (osobna tafla psuje odszumianie: faktura druku rozmywa sie pod szyba).
    pb_ = next(x for x in m_druk.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    pb_.inputs["Coat Weight"].default_value = 1.0
    pb_.inputs["Coat Roughness"].default_value = 0.012
    pb_.inputs["Coat IOR"].default_value = 1.5
    s = mk.plaszczyzna("plakat", PW, PH, m_druk, poz=(0, -ODST - 0.0045, ZC), rot=(math.radians(90), 0, 0))
    detal_pkt = Vector((rw / 2 - 0.02, y_lico, ZC + rh / 2 - 0.03))
else:
    fal = 0.0012 if a.mocowanie == "tasma" else 0.0022
    kart = mk.kartka(
        "plakat",
        PW,
        PH,
        m_druk,
        grubosc=0.00017,
        podzial=90,
        falowanie=fal,
        material_spod=m_spod,
        uniesienie=0.004 if a.mocowanie == "klipsy" else 0.0015,
        rog=(1, -1),
        zasieg=0.18,
    )
    na_sciane(kart, -0.0006 if a.mocowanie == "tasma" else -0.0035)
    if a.mocowanie == "tasma":
        m_t = mat_tasma("tasma")
        tw, tl = 0.022, 0.07
        for sx, sz in ((-1, 1), (1, 1), (-1, -1), (1, -1)):
            # Pasek tasmy po przekatnej naroznika: na papierze wyzej, na scianie nizej (przejscie przez krawedz kartki).
            cx, cz = sx * (PW / 2 - 0.004), ZC + sz * (PH / 2 - 0.004)
            kier = Vector((sx, 0, sz)).normalized()
            prost = Vector((-sz, 0, sx)).normalized()
            nu, nv = 70, 6
            V, F = [], []
            for j in range(nv + 1):
                for i in range(nu + 1):
                    t_ = (i / nu - 0.5) * tl
                    w_ = (j / nv - 0.5) * tw
                    pnt = Vector((cx, 0, cz)) + kier * t_ + prost * w_
                    na_papierze = abs(pnt.x) < PW / 2 and abs(pnt.z - ZC) < PH / 2
                    # Odleglosc do krawedzi kartki: plynne zejscie tasmy na sciane.
                    d = min(PW / 2 - abs(pnt.x), PH / 2 - abs(pnt.z - ZC))
                    f = max(0.0, min(1.0, (d + 0.004) / 0.003))
                    V.append((pnt.x, -0.00012 - f * 0.00075, pnt.z))
            for j in range(nv):
                for i in range(nu):
                    k = j * (nu + 1) + i
                    F.append((k, k + 1, k + nu + 2, k + nu + 1))
            ob = mk.siatka("tasma", V, F, material=m_t, gladko=True)
        detal_pkt = Vector((PW / 2 - 0.03, -0.002, ZC + PH / 2 - 0.03))
    else:
        # Opis obejmuje: klipsy biurowe (czarne) na gwozdziach przy gornych rogach.
        m_klips = mk.material_prosty("klips", "#141416", 0.3, 0.6)
        m_drut = mk.material_prosty("drut", "#C9CACC", 0.2, 1.0)
        for sx in (-1, 1):
            x = sx * (PW / 2 - 0.05)
            zt = ZC + PH / 2
            prostopadloscian(
                "klips", x - 0.016, -0.012, zt - 0.02, x + 0.016, 0.0 - 0.001, zt + 0.004, m_klips, faza=0.002
            )
            for dx in (-0.011, 0.011):
                bpy.ops.mesh.primitive_torus_add(
                    major_radius=0.012,
                    minor_radius=0.0009,
                    location=(x + dx, -0.007, zt + 0.012),
                    rotation=(0, math.radians(90), 0),
                )
                bpy.context.object.data.materials.append(m_drut)
            bpy.ops.mesh.primitive_cylinder_add(
                radius=0.0012,
                depth=0.02,
                location=(x, -0.01, zt + 0.024),
                rotation=(math.radians(90), 0, 0),
                vertices=12,
            )
            bpy.context.object.data.materials.append(m_drut)
            bpy.ops.mesh.primitive_cylinder_add(
                radius=0.0035,
                depth=0.0015,
                location=(x, -0.02, zt + 0.024),
                rotation=(math.radians(90), 0, 0),
                vertices=16,
            )
            bpy.context.object.data.materials.append(m_drut)
        detal_pkt = Vector((PW / 2 - 0.05, -0.006, ZC + PH / 2 - 0.02))

# Poniższa sekcja obejmuje: pomieszczenie.
if a.sciana == "tynk":
    m_sciana = box_projekcja(
        mk.material_pbr(
            "sciana",
            "white_plaster_02",
            skala_m=2.0,
            ton=a.kolor_sciany,
            nasycenie=0.3,
            jasnosc_=1.9,
            sila_normalnej=0.6,
        )
    )
elif a.sciana == "beton":
    m_sciana = box_projekcja(mk.material_pbr("sciana", "concrete_wall_008", skala_m=2.6))
elif a.sciana == "cegla":
    m_sciana = box_projekcja(mk.material_pbr("sciana", "whitewashed_brick", skala_m=1.4))
else:
    m_sciana = mat_farba("sciana", a.kolor_sciany)
prostopadloscian("sciana", -4.0, 0.0, 0.0, 4.0, 0.2, 3.0, m_sciana)
m_podloga = box_projekcja(
    mk.material_pbr(
        "podloga", a.blat, skala_m=2.4 if a.blat == "wood_floor" else None, szorstkosc_min=0.3, nasycenie=0.8
    )
)
prostopadloscian("podloga", -4.0, -5.0, -0.05, 4.0, 0.2, 0.0, m_podloga)
prostopadloscian("listwa", -4.0, -0.014, 0.0, 4.0, 0.0, 0.07, mk.material_prosty("listwa", "#EEEBE6", 0.5))
if a.rekwizyty == "tak":
    try:
        stol = mk.importuj_gltf("side_table_tall_01", poz=(PW / 2 + 0.5, -0.28, 0.0), rot_z=math.radians(10))
        bpy.context.view_layer.update()
        zs = [(o.matrix_world @ Vector(c)).z for o in stol if o.type == "MESH" for c in o.bound_box]
        mk.importuj_gltf("ceramic_vase_01", poz=(PW / 2 + 0.5, -0.28, max(zs) if zs else 0.6), skala=0.45)
        mk.importuj_gltf(
            "potted_plant_02", poz=(-PW / 2 - 0.55, -0.35, 0.0), skala=1.25, rot_z=math.radians(-30)
        )
    except SystemExit as e:
        print("MOCKUP brak rekwizytu:", e, flush=True)

mk.swiat(a)
cel = (0.0, 0.0, ZC)
mk.oswietlenie_stolowe(a, cel=cel, skala=1.2, azymut=-62, wysokosc=36, moc=260, kamera_az=180, kamera_el=8)
if a.cien != "brak":
    # Przeslona okna blizej sciany i wieksza (cien ramy okna na calej scenie).
    pr = bpy.data.objects.get("przeslona")
    if pr:
        az, el = math.radians(-62 + a.kat_swiatla), math.radians(36)
        kier = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
        pr.location = Vector(cel) + kier * 1.1
        pr.scale = (1.6, 1.6, 1.6)


def calosc():
    return mk.kamera(
        (-0.5, -2.85, 1.42), (0.08, 0.0, ZC - 0.1), ogniskowa=50, przyslona=a.przyslona, fokus=(0, 0, ZC)
    )


def detal():
    kam = detal_pkt + Vector((-0.22, -0.34, -0.16))
    return mk.kamera(
        kam,
        detal_pkt,
        ogniskowa=100,
        przyslona=max(a.przyslona * 0.8, 4.0) if a.przyslona else 0,
        fokus=detal_pkt,
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
