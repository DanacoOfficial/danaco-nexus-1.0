# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/signage/sign/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Szyld na elewacji: litery przestrzenne 3D (lico swiecace, halo albo bez) lub kaseton swietlny nad witryna sklepu; dzien albo zmierzch.

Grafika: --znak (SVG albo PNG z przezroczystoscia; litery wycinane z obrysu, szerokosc --szer-znaku w metrach, domyslnie 3,6 m)
albo --kaseton (grafika kasetonu, dowolne proporcje; wysokosc kasetonu --wys-kasetonu, szerokosc z proporcji grafiki).
Gdy brak obu, litery powstaja z --logo. Skala realna: parter 4,6 m, witryna 6,4 x 2,85 m, litery 8 cm grubosci, 5 cm od sciany.
Ujecia: calosc (fasada z chodnika, ok. 9 m, obiektyw 35 mm), detal (litery z bliska pod katem: grubosc, krawedzie, odblask, cien/halo).
Przyklad:
  mockup sign --znak logo-horizontal-mono-white.svg --pora zmierzch --podswietlenie lico --ujecie oba -o sign.png
  mockup sign --znak logo-horizontal-mono-white.svg --pora dzien --podswietlenie halo --kolor-liter '#15131A' --elewacja tynk -o sign.png
  mockup sign --kaseton billboard-6x3.png --elewacja plyty --pora zmierzch -o sign.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Vector

ELEWACJE = {  # Opis obejmuje: nazwa: (katalog tekstury, bok kafla w m, ton).
    "beton": ("concrete_wall_008", 3.0, None),
    "tynk": ("white_plaster_02", 2.5, "#F2EFEA"),
    "cegla": ("red_brick", 1.2, None),
    "plyty": ("rectangular_facade_tiles", 2.4, None),
    "okladzina": ("exterior_wall_cladding_03", 2.0, None),
}
PORY = {  # Opis obejmuje: hdri, moc, ekspozycja.
    "dzien": ("schadowplatz", 0.45, 0.0),
    "zmierzch": ("modern_buildings_night", 0.1, 0.0),
}

p = mk.parser(
    __doc__, hdri=None, hdri_moc=None, ekspozycja=None, przyslona=5.6, blat="square_concrete_pavers"
)
g = p.add_argument_group("szyld")
g.add_argument(
    "--znak", help="znak / logotyp na litery 3D (SVG albo PNG z przezroczystoscia); domyslnie --logo"
)
g.add_argument("--kaseton", help="grafika kasetonu swietlnego (zamiast liter)")
g.add_argument(
    "--pora",
    default="dzien",
    choices=list(PORY),
    help="dzien albo zmierzch (podswietlenie widoczne, niebo wieczorne)",
)
g.add_argument(
    "--podswietlenie",
    default="lico",
    choices=["lico", "halo", "brak"],
    help="lico = swiecace lico liter, halo = poswiata na scianie za literami",
)
g.add_argument(
    "--kolor-liter",
    help="kolor lica liter (#RRGGBB); domyslnie kremowy przy 'lico', Night #15131A przy 'halo' i 'brak'",
)
g.add_argument("--kolor-bokow", default="#1D1B22", help="kolor bokow liter (lakierowane aluminium)")
g.add_argument("--kolor-swiatla", default="#FFF3E6", help="barwa podswietlenia (lico, halo, kaseton)")
g.add_argument(
    "--elewacja",
    default="beton",
    help="sciana: " + ", ".join(ELEWACJE) + " albo katalog tekstury ambientCG / Poly Haven",
)
g.add_argument("--szer-znaku", type=float, default=3.6, help="szerokosc liter w metrach")
g.add_argument("--grubosc-liter", type=float, default=0.08, help="grubosc liter w metrach")
g.add_argument("--wys-kasetonu", type=float, default=0.9, help="wysokosc kasetonu w metrach")
g.add_argument(
    "--rozmycie-tla",
    type=float,
    default=2.5,
    help="rozmycie HDRI widzianego wprost (piksele mapy 512 px; 0 = ostre)",
)
a = mk.argumenty(p)
hd, moc, eks = PORY[a.pora]
if a.pora == "zmierzch" and a.hdri is None:
    a.hdri_obrot = a.hdri_obrot or 130.0
a.hdri = a.hdri or hd
a.hdri_moc = moc if a.hdri_moc is None else a.hdri_moc
a.ekspozycja = eks if a.ekspozycja is None else a.ekspozycja
mk.nowa_scena(a)
bpy.context.scene.view_settings.exposure = a.ekspozycja
ZM = a.pora == "zmierzch"


# Poniższa sekcja obejmuje: pomocnicze.
def box_projekcja(m, blend=0.2):
    """Opis obejmuje: tekstury PBR materialu rzutowane pudelkowo (sciany i ich glifsy bez rozciagania)."""
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image and n.image.source == "FILE":
            n.projection = "BOX"
            n.projection_blend = blend
    return m


def swiat_z_rozmytym_tlem(a, promien):
    """HDRI jak mk.swiat, ale kamera widzi wersje rozmyta (2k widziane wprost jest nieostre)."""
    w = mk.swiat(a)
    if promien <= 0:
        return w
    n, lt = w.node_tree.nodes, w.node_tree.links
    env = next(x for x in n if x.type == "TEX_ENVIRONMENT")
    img = env.image
    W, H = img.size
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)
    mal = mk.skaluj(px, 512, 256)
    for c in range(3):
        mal[..., c] = mk.rozmyj(mal[..., c], promien)
    mal[..., 3] = 1.0
    im2 = bpy.data.images.new("hdri_rozmyte", 512, 256, alpha=False, float_buffer=True)
    im2.pixels.foreach_set(np.ascontiguousarray(mal, dtype=np.float32).ravel())
    im2.pack()
    env2 = n.new("ShaderNodeTexEnvironment")
    env2.image = im2
    env2.interpolation = "Cubic"
    lt.new(env.inputs["Vector"].links[0].from_socket, env2.inputs["Vector"])
    bg = next(x for x in n if x.type == "BACKGROUND")
    bg2 = n.new("ShaderNodeBackground")
    bg2.inputs["Strength"].default_value = bg.inputs["Strength"].default_value
    lt.new(env2.outputs["Color"], bg2.inputs["Color"])
    lp = n.new("ShaderNodeLightPath")
    mx = n.new("ShaderNodeMixShader")
    lt.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"])
    lt.new(bg.outputs["Background"], mx.inputs[1])
    lt.new(bg2.outputs["Background"], mx.inputs[2])
    out = next(x for x in n if x.type == "OUTPUT_WORLD")
    lt.new(mx.outputs["Shader"], out.inputs["Surface"])
    return w


def quad(V, F, pts, normalna):
    """Dopisuje czworokat, pilnujac kierunku normalnej."""
    a_, b_, c_ = (Vector(x) for x in pts[:3])
    if (b_ - a_).cross(c_ - a_).dot(Vector(normalna)) < 0:
        pts = pts[::-1]
    i = len(V)
    V.extend(pts)
    F.append((i, i + 1, i + 2, i + 3))


def sciana_z_otworami(nazwa, x0, x1, z0, z1, otwory, glebokosc, material, y=0.0):
    """Sciana w plaszczyznie XZ (lico na y, widziana od -Y) z otworami (ox0, oz0, ox1, oz1) i glifsami glebokosci glebokosc."""
    xs = sorted(set([x0, x1] + [o[0] for o in otwory] + [o[2] for o in otwory]))
    zs = sorted(set([z0, z1] + [o[1] for o in otwory] + [o[3] for o in otwory]))
    idx = {}
    V, F = [], []
    for zi, z in enumerate(zs):
        for xi, x in enumerate(xs):
            idx[(xi, zi)] = len(V)
            V.append((x, y, z))
    for zi in range(len(zs) - 1):
        for xi in range(len(xs) - 1):
            cx, cz = (xs[xi] + xs[xi + 1]) / 2, (zs[zi] + zs[zi + 1]) / 2
            if any(o[0] < cx < o[2] and o[1] < cz < o[3] for o in otwory):
                continue
            F.append((idx[(xi, zi)], idx[(xi + 1, zi)], idx[(xi + 1, zi + 1)], idx[(xi, zi + 1)]))
    for ox0, oz0, ox1, oz1 in otwory:
        d = y + glebokosc
        quad(V, F, [(ox0, y, oz0), (ox0, d, oz0), (ox0, d, oz1), (ox0, y, oz1)], (1, 0, 0))
        quad(V, F, [(ox1, y, oz0), (ox1, y, oz1), (ox1, d, oz1), (ox1, d, oz0)], (-1, 0, 0))
        quad(V, F, [(ox0, y, oz0), (ox1, y, oz0), (ox1, d, oz0), (ox0, d, oz0)], (0, 0, 1))
        quad(V, F, [(ox0, y, oz1), (ox0, d, oz1), (ox1, d, oz1), (ox1, y, oz1)], (0, 0, -1))
    ob = mk.siatka(nazwa, V, F, material=material)
    return ob


def prostopadloscian(nazwa, x0, y0, z0, x1, y1, z1, material, faza=0.0):
    sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
    if faza > 0:
        ob = mk.zaokraglony_prostopadloscian(
            nazwa, sx, sy, sz, faza, material, poz=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), segmenty=2
        )
        return ob
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    ob = bpy.context.object
    ob.name = nazwa
    ob.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    if material:
        ob.data.materials.append(material)
    return ob


def mat_szyba(nazwa, odcien=(0.86, 0.92, 0.9), szorstkosc=0.015):
    """Cienka szyba: przezroczystosc + odbicie według Fresnela (przepuszcza cienie, bez kaustyk)."""
    m = bpy.data.materials.new(nazwa)
    m.use_nodes = True
    n, lt = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    tr = n.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = (*odcien, 1)
    gl = n.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = szorstkosc
    fr = n.new("ShaderNodeFresnel")
    fr.inputs["IOR"].default_value = 1.52
    mx = n.new("ShaderNodeMixShader")
    lt.new(fr.outputs[0], mx.inputs["Fac"])
    lt.new(tr.outputs[0], mx.inputs[1])
    lt.new(gl.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    return m


def mat_swiecacy(nazwa, kolor, swiatlo, moc, szorstkosc=0.2, obraz=None):
    """Opis obejmuje: opalowy akryl / lico podswietlane: kolor bazowy + emisja (obraz albo kolor)."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    pb.inputs["Roughness"].default_value = szorstkosc
    pb.inputs["Coat Weight"].default_value = 0.6
    pb.inputs["Coat Roughness"].default_value = 0.05
    if obraz:
        tc = n.new("ShaderNodeTexCoord")
        t = mk.tex_obraz(n, lt, mk.obraz(obraz), tc.outputs["UV"])
        lt.new(t.outputs["Color"], pb.inputs["Base Color"])
        em = mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, t.outputs["Color"], mk.hex_lin(swiatlo))
        lt.new(em, pb.inputs["Emission Color"])
    else:
        pb.inputs["Base Color"].default_value = mk.hex_lin(kolor)
        c = mk.hex_lin(kolor)
        s = mk.hex_lin(swiatlo)
        pb.inputs["Emission Color"].default_value = (c[0] * s[0], c[1] * s[1], c[2] * s[2], 1)
    pb.inputs["Emission Strength"].default_value = moc
    return m


def mat_emisja(nazwa, kolor, moc):
    m = bpy.data.materials.new(nazwa)
    m.use_nodes = True
    n, lt = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    e = n.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = mk.hex_lin(kolor) if isinstance(kolor, str) else (*kolor, 1)
    e.inputs["Strength"].default_value = moc
    lt.new(e.outputs[0], out.inputs["Surface"])
    return m


def rama_okna(x0, z0, x1, z1, y0, y1, w):
    prostopadloscian("rama_d", x0, y0, z0, x1, y1, z0 + w, m_alu)
    prostopadloscian("rama_g", x0, y0, z1 - w, x1, y1, z1, m_alu)
    prostopadloscian("rama_l", x0, y0, z0, x0 + w, y1, z1, m_alu)
    prostopadloscian("rama_p", x1 - w, y0, z0, x1, y1, z1, m_alu)


# Poniższa sekcja obejmuje: materialy.
if a.elewacja in ELEWACJE:
    kat, sk, ton = ELEWACJE[a.elewacja]
    m_sciana = mk.material_pbr("elewacja", kat, skala_m=sk, ton=ton, wspolrzedne="Object")
else:
    m_sciana = mk.material_pbr("elewacja", a.elewacja, skala_m=2.0)
box_projekcja(m_sciana)
m_chodnik = box_projekcja(
    mk.material_pbr(
        "chodnik",
        a.blat,
        skala_m=2.4 if a.blat == "square_concrete_pavers" else None,
        nasycenie=0.25,
        jasnosc_=0.95,
    )
)
m_cokol = box_projekcja(mk.material_pbr("cokol", "granite_tile", skala_m=1.6, jasnosc_=0.55, nasycenie=0.3))
m_alu = mk.material_prosty("alu_antracyt", "#2A2B2F", 0.32, 0.85)
m_blacha = mk.material_prosty("obrobka", "#3A3B3F", 0.4, 0.8)
m_szyba = mat_szyba("szyba")
m_wnetrze = mk.material_prosty("wnetrze", "#D9D5CF", 0.8)
m_podloga_w = box_projekcja(mk.material_pbr("podloga_wnetrza", "dab", skala_m=1.2))
m_ciemne = mk.material_prosty("wnetrze_okna", "#1A1B1E", 0.7)
m_drewno_w = box_projekcja(mk.material_pbr("drewno_wnetrza", "dab", skala_m=1.0))
m_okno_swiatlo = mat_emisja("okno_swiatlo", "#FFC88A", 1.4)

# Poniższa sekcja obejmuje: budynek.
X0, X1 = -26.0, 70.0  # Lico pierzei (w prawo ucieka w glab kadru).
H = 11.2  # Opis obejmuje: wysokosc do attyki.
WIT = (-3.2, 0.45, 3.2, 3.3)  # Witryna.
GL = 0.22  # Glebokosc glifow.
okna = [WIT]
SASIEDZI = (-10.5, -17.5, 9.5, 16.5, 23.5, 30.5, 37.5)
for z0 in (5.3, 8.3):
    for xc in np.arange(-22.5, 69.0, 3.0):
        okna.append((xc - 0.75, z0, xc + 0.75, z0 + 1.85))
# Opis obejmuje: witryny sasiednich lokali (parter), dla rytmu fasady.
for xc in SASIEDZI:
    okna.append((xc - 2.2, 0.45, xc + 2.2, 3.3))
sciana_z_otworami("elewacja", X0, X1, 0.45, H, okna, GL, m_sciana)
# Opis obejmuje: tylna warstwa muru (ta sama siatka otworow): cienka sciana przepuszczala swiatlo HDRI zza budynku.
sciana_z_otworami("mur_tyl", X0, X1, 0.45, H, okna, 0.001, mk.material_prosty("mur", "#6E6A66", 0.9), y=GL)
prostopadloscian("strop_parteru", X0, 0.0, 4.6, X1, GL, 4.62, mk.material_prosty("mur2", "#6E6A66", 0.9))
# Opis obejmuje: naroze budynku (sciana boczna) i attyka.
prostopadloscian("attyka", X0, -0.05, H, X1 + 0.05, 0.4, H + 0.06, m_blacha)
# Opis obejmuje: cokol z granitu.
prostopadloscian("cokol", X0, -0.03, 0.0, X1 + 0.03, 0.3, 0.45, m_cokol)
# Opis obejmuje: gzyms / obrobka nad parterem (linia miedzy lokalem a pietrem).
prostopadloscian("pas", X0, -0.07, 4.62, X1 + 0.07, 0.05, 4.74, m_blacha, faza=0.004)
# Parapety okien pietra.
for io, (ox0, oz0, ox1, oz1) in enumerate(okna[1:]):
    if oz0 > 1.0:
        prostopadloscian("parapet", ox0 - 0.04, -0.05, oz0 - 0.03, ox1 + 0.04, GL, oz0 + 0.005, m_blacha)
        # Opis obejmuje: okno: rama i szyba z ciemnym wnetrzem.
        rama_okna(ox0, oz0, ox1, oz1, GL - 0.13, GL - 0.06, 0.07)
        s = mk.plaszczyzna(
            "szyba_okna",
            ox1 - ox0 - 0.12,
            oz1 - oz0 - 0.12,
            m_szyba,
            poz=((ox0 + ox1) / 2, GL - 0.125, (oz0 + oz1) / 2),
            rot=(math.radians(90), 0, 0),
        )
        zapalone = ZM and ((io * 7919 + 13) % 11) < 4
        prostopadloscian(
            "wnetrze_okna", ox0, GL + 0.6, oz0, ox1, GL + 0.62, oz1, m_okno_swiatlo if zapalone else m_ciemne
        )
        # Zaslona w czesci okien.
        if ((io * 104729 + 7) % 5) < 2:
            prostopadloscian(
                "zaslona", ox0 + 0.1, GL + 0.1, oz0 + 0.1, (ox0 + ox1) / 2, GL + 0.12, oz1 - 0.08, m_wnetrze
            )
        s.data.materials.clear()
        s.data.materials.append(m_szyba)
        # Opis obejmuje: rama na plaszczyznie szyby (profil srodkowy).
        prostopadloscian(
            "slupek", (ox0 + ox1) / 2 - 0.03, GL - 0.12, oz0, (ox0 + ox1) / 2 + 0.03, GL - 0.07, oz1, m_alu
        )
# Opis obejmuje: witryny: rama aluminiowa, szklenie, wnetrze lokalu.
m_swiatlo_w = mat_emisja("oprawy", "#FFE2BF", 9.0 if ZM else 4.0)


def witryna(ox0, oz0, ox1, oz1, glowna):
    yr = 0.12
    prostopadloscian("rama_d", ox0, yr - 0.04, oz0, ox1, yr + 0.06, oz0 + 0.07, m_alu)
    prostopadloscian("rama_g", ox0, yr - 0.04, oz1 - 0.07, ox1, yr + 0.06, oz1, m_alu)
    prostopadloscian("rama_l", ox0, yr - 0.04, oz0, ox0 + 0.07, yr + 0.06, oz1, m_alu)
    prostopadloscian("rama_p", ox1 - 0.07, yr - 0.04, oz0, ox1, yr + 0.06, oz1, m_alu)
    n = 3 if (ox1 - ox0) > 5 else 2
    for k in range(1, n):
        x = ox0 + (ox1 - ox0) * k / n
        prostopadloscian("slupek_w", x - 0.035, yr - 0.04, oz0, x + 0.035, yr + 0.06, oz1, m_alu)
    prostopadloscian("naswietle", ox0, yr - 0.04, oz1 - 0.62, ox1, yr + 0.06, oz1 - 0.56, m_alu)
    mk.plaszczyzna(
        "szklo_w",
        ox1 - ox0,
        oz1 - oz0,
        m_szyba,
        poz=((ox0 + ox1) / 2, yr, (oz0 + oz1) / 2),
        rot=(math.radians(90), 0, 0),
    )
    # Opis obejmuje: wnetrze lokalu.
    gl_w = 5.0
    prostopadloscian("podloga_w", ox0 - 0.5, GL, 0.0, ox1 + 0.5, GL + gl_w, 0.45, m_podloga_w)
    prostopadloscian("tyl_w", ox0 - 0.5, GL + gl_w, 0.45, ox1 + 0.5, GL + gl_w + 0.1, 3.6, m_wnetrze)
    prostopadloscian("bok_wl", ox0 - 0.6, GL, 0.45, ox0 - 0.5, GL + gl_w, 3.6, m_wnetrze)
    prostopadloscian("bok_wp", ox1 + 0.5, GL, 0.45, ox1 + 0.6, GL + gl_w, 3.6, m_wnetrze)
    prostopadloscian("sufit_w", ox0 - 0.6, GL, 3.55, ox1 + 0.6, GL + gl_w, 3.65, m_wnetrze)
    for k in range(3):
        for yy in (1.4, 3.4):
            x = ox0 + (ox1 - ox0) * (k + 0.5) / 3
            prostopadloscian(
                "oprawa", x - 0.6, GL + yy - 0.12, 3.5, x + 0.6, GL + yy + 0.12, 3.55, m_swiatlo_w
            )
    if glowna:
        # Opis obejmuje: lada i regaly w glebi, roslina przy szybie.
        prostopadloscian(
            "lada",
            ox0 + 1.2,
            GL + 2.6,
            0.45,
            ox0 + 3.6,
            GL + 3.3,
            1.5,
            mk.material_prosty("lada", "#EDE9E3", 0.45),
            faza=0.01,
        )
        prostopadloscian(
            "tyl_drewno", ox0 - 0.5, GL + gl_w - 0.02, 0.45, ox1 + 0.5, GL + gl_w, 3.55, m_drewno_w
        )
        mk.importuj_gltf("potted_plant_02", poz=(ox1 - 0.8, GL + 0.8, 0.45), skala=1.6)
        mk.importuj_gltf("potted_plant_01", poz=(ox0 + 0.6, GL + 4.2, 0.45), skala=1.3)


witryna(*WIT, True)
for xc in SASIEDZI:
    witryna(xc - 2.2, 0.45, xc + 2.2, 3.3, False)

# Opis obejmuje: chodnik (duzy, by krawedz nie wypadala w kadrze) i kraweznik z jezdnia.
mk.plaszczyzna("chodnik", 200, 5.5, m_chodnik, poz=(20, -2.75, 0))
m_asfalt = box_projekcja(
    mk.material_pbr("jezdnia", "asphalt_02", skala_m=4.0, szorstkosc_min=0.3 if ZM else 0.0)
)
prostopadloscian(
    "kraweznik", -80, -5.65, -0.14, 120, -5.5, 0.0, mk.material_prosty("kraweznik", "#8E8C88", 0.7), faza=0.01
)
mk.plaszczyzna("jezdnia", 200, 60, m_asfalt, poz=(20, -35.5, -0.14))

# Latarnia uliczna przy krawezniku (skala i swiatlo o zmierzchu).
for LX in (6.0, 20.0, 34.0, 48.0):
    lampa = mk.importuj_gltf("street_lamp_01", poz=(LX, -5.0, 0.0), rot_z=math.radians(90))
    bpy.context.view_layer.update()
    pk = [o.matrix_world @ Vector(c) for o in lampa if o.type == "MESH" for c in o.bound_box]
    zmax = max(v.z for v in pk)
    xs_l = [v.x for v in pk if v.z > zmax - 0.6]
    ys_l = [v.y for v in pk if v.z > zmax - 0.6]
    glowa = Vector((sum(xs_l) / len(xs_l), sum(ys_l) / len(ys_l), zmax - 0.35))
    if ZM:
        sl = bpy.data.lights.new("latarnia", "POINT")
        sl.energy = 1400 * a.swiatlo
        sl.color = (1.0, 0.76, 0.5)
        sl.shadow_soft_size = 0.12
        lo = bpy.data.objects.new("latarnia", sl)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = glowa

# Poniższa sekcja obejmuje: szyld.
ZNAK_Z = 3.98  # Srodek pasa nad witryna.
ODSTEP = 0.05  # Dystans liter od sciany.
kolor_liter = a.kolor_liter or ("#FBF9F7" if a.podswietlenie == "lico" else "#15131A")
moc_lica = 4.0 if ZM else 2.5
cel_detalu = Vector((0.0, -ODSTEP, ZNAK_Z))
if a.kaseton:
    t = mk.piksele(a.kaseton)
    gh, gw = t.shape[:2]
    kh = a.wys_kasetonu
    kw = kh * gw / gh
    gr = 0.2
    m_obud = mk.material_prosty("obudowa", a.kolor_bokow, 0.3, 0.8)
    ob = mk.zaokraglony_prostopadloscian(
        "kaseton", kw, gr, kh, 0.02, m_obud, poz=(0, -ODSTEP - gr / 2, ZNAK_Z), segmenty=3
    )
    m_lico = mat_swiecacy(
        "lico_kasetonu", "#FFFFFF", a.kolor_swiatla, moc_lica * 0.6, szorstkosc=0.12, obraz=a.kaseton
    )
    ramka = 0.035
    mk.plaszczyzna(
        "lico_kasetonu",
        kw - 2 * ramka,
        kh - 2 * ramka,
        m_lico,
        poz=(0, -ODSTEP - gr - 0.002, ZNAK_Z),
        rot=(math.radians(90), 0, 0),
    )
    cel_detalu = Vector((kw * 0.36, -ODSTEP - gr, ZNAK_Z))
    szer_szyldu = kw
else:
    znak = a.znak or a.logo
    if not znak:
        sys.exit("Podaj --znak (albo --logo) dla liter albo --kaseton")
    # Opis obejmuje: boki (tasma aluminiowa) lakierowane satynowo: w pelni metaliczna powierzchnia odbija jasne punkty HDRI na sciane (kaustyka).
    boki = mk.material_prosty("boki_liter", a.kolor_bokow, 0.5, 0.0, Coat_Weight=0.3, Coat_Roughness=0.3)
    if a.podswietlenie == "lico":
        lico = mat_swiecacy("lico_liter", kolor_liter, a.kolor_swiatla, moc_lica, szorstkosc=0.25)
    else:
        lico = mk.material_prosty("lico_liter", kolor_liter, 0.3, 0.6, Coat_Weight=0.4, Coat_Roughness=0.1)
        boki = mk.material_prosty("boki_liter", kolor_liter, 0.45, 0.0, Coat_Weight=0.3, Coat_Roughness=0.25)
    ob = mk.logo_3d(
        znak, a.szer_znaku, a.grubosc_liter, lico, boki, poz=(0, -ODSTEP - a.grubosc_liter, ZNAK_Z)
    )
    # Tyl liter (od strony sciany): osobny material; przy 'halo' swieci na sciane.
    if a.podswietlenie == "halo":
        tyl = mat_emisja("halo", a.kolor_swiatla, 60.0 if ZM else 25.0)
    else:
        tyl = mk.material_prosty("tyl_liter", "#202022", 0.6)
    ob.data.materials.append(tyl)
    for pl in ob.data.polygons:
        if pl.normal.z < -0.5:
            pl.material_index = 2
    # Opis obejmuje: tylne sciany siegaja do sciany: litery stoja na dystansach (lokalne z=0: y=-ODSTEP).
    ob.location = (0, 0, ZNAK_Z)
    ob.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.update()
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    # Tyl liter dokladnie ODSTEP od sciany.
    ob.location.y -= max(v.y for v in bb) + ODSTEP
    szer_szyldu = a.szer_znaku
    # Opis obejmuje: dystanse (tuleje) widoczne w detalu z boku.
    m_dyst = mk.material_prosty("dystans", "#9A9CA0", 0.3, 1.0)
    xs_ = np.linspace(-a.szer_znaku * 0.45, a.szer_znaku * 0.45, 7)
    for x in xs_:
        bpy.ops.mesh.primitive_cylinder_add(
            radius=0.008,
            depth=ODSTEP,
            location=(x, -ODSTEP / 2, ZNAK_Z),
            rotation=(math.radians(90), 0, 0),
            vertices=16,
        )
        bpy.context.object.data.materials.append(m_dyst)
    # Opis obejmuje: detal na prawej czesci znaku.
    cel_detalu = Vector((a.szer_znaku * 0.31, -ODSTEP - a.grubosc_liter, ZNAK_Z))

# Poniższa sekcja obejmuje: swiatlo.
swiat_z_rozmytym_tlem(a, a.rozmycie_tla)
if not ZM:
    s = mk.swiatlo(
        "slonce",
        (0, 0, 3),
        -50 + a.kat_swiatla,
        36,
        30,
        4.5 * a.swiatlo,
        typ="SUN",
        kolor=(1.0, 0.95, 0.88),
        kat_slonca=1.0,
    )
else:
    # Opis obejmuje: lampa wnetrza lokalu doswietla chodnik przez witryne.
    mk.swiatlo("wnetrze", (0, 1.0, 1.5), 180, 55, 2.0, 400 * a.swiatlo, rozmiar=3.0, kolor=(1.0, 0.85, 0.7))


def calosc():
    return mk.kamera(
        (-5.8, -9.6, 1.55),
        (3.2, 0.0, 3.5),
        ogniskowa=30,
        przyslona=a.przyslona,
        fokus=(0.0, -0.1, ZNAK_Z),
        przesuniecie=(0, -0.04),
    )


def detal():
    f = cel_detalu
    return mk.kamera_orbita(
        f,
        2.4 if not a.kaseton else 3.4,
        38,
        -10,
        ogniskowa=85,
        przyslona=max(a.przyslona * 0.5, 2.0) if a.przyslona else 0,
        fokus=f,
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
