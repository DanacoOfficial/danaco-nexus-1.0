# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/signage/city-light/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Citylight (MUPI) na chodniku: gablota 1185x1750 mm w ramie aluminiowej, szyba z odbiciami, podswietlany plakat; dzien albo wieczor.

Grafika: --plakat (pionowo, proporcje 1160:1710 pola widocznego, na przykład 1160x1710 px albo A3/B1; inne proporcje sa kadrowane
do srodka, bez rozciagania) albo --logo + --kolor (znak na tle). Skala realna: gablota 1,33 x 1,95 x 0,16 m na slupie, dol pola 0,62 m
nad chodnikiem. Ujecia: calosc (gablota na chodniku z ok. 9 m, 60 mm, pierzeja w tle rozmyta), detal (naroze ramy i fragment
grafiki za szyba z odbiciami, 70 mm).
Przyklad:
  mockup city-light --plakat plakat-a3.png --pora wieczor --ujecie oba -o city-light.png
  mockup city-light --plakat plakat-a3-praca.png --pora dzien --kolor-ramy '#B9BBBE' -o city-light.png
"""

import math
import os
import sys

from mathutils import Matrix

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Vector

PORY = {
    "dzien": ("potsdamer_platz", 0.8, 0.0, 240.0),
    "wieczor": ("modern_buildings_night", 0.06, 0.4, 270.0),
}  # Opis obejmuje: hdri, moc, ekspozycja, obrot.
p = mk.parser(
    __doc__,
    hdri=None,
    hdri_moc=None,
    ekspozycja=None,
    przyslona=1.8,
    blat="square_concrete_pavers",
    kolor="#15131A",
)
g = p.add_argument_group("citylight")
g.add_argument("--plakat", help="grafika plakatu (pionowa, pole widoczne 1160x1710 mm)")
g.add_argument("--plakat-tyl", help="grafika strony tylnej (domyslnie ta sama)")
g.add_argument(
    "--pora",
    default="wieczor",
    choices=list(PORY),
    help="dzien albo wieczor (podswietlenie wyrazne, miasto w swiatlach)",
)
g.add_argument(
    "--kolor-ramy", default="#3A3C40", help="kolor ramy i slupa (lakierowane aluminium), np. srebrny #B9BBBE"
)
g.add_argument("--podswietlenie", type=float, default=1.0, help="mnoznik jasnosci podswietlenia plakatu")
g.add_argument(
    "--tlo",
    default="miasto",
    choices=["miasto", "pierzeja"],
    help="tlo: miasto z HDRI (rozmyte) albo wymodelowana pierzeja kamienic",
)
g.add_argument("--rozmycie-tla", type=float, default=0.0, help="rozmycie HDRI widzianego wprost (0 = ostre)")
a = mk.argumenty(p)
hd, moc, eks, obr = PORY[a.pora]
if a.hdri is None:
    a.hdri_obrot = a.hdri_obrot or obr
a.hdri = a.hdri or hd
a.hdri_moc = moc if a.hdri_moc is None else a.hdri_moc
a.ekspozycja = eks if a.ekspozycja is None else a.ekspozycja
mk.nowa_scena(a)
bpy.context.scene.view_settings.exposure = a.ekspozycja
WIECZOR = a.pora == "wieczor"

PW, PH = 1.160, 1.710  # Opis obejmuje: pole widoczne plakatu.
GW, GH, GD = 1.33, 1.95, 0.16  # Gablota.
Z0 = 0.62  # Opis obejmuje: dol pola widocznego nad chodnikiem.
ROT = math.radians(-28)  # Opis obejmuje: obrot gabloty wokol pionu (widok 3/4).


# Poniższa sekcja obejmuje: pomocnicze.
def box_projekcja(m, blend=0.2):
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image and n.image.source == "FILE":
            n.projection = "BOX"
            n.projection_blend = blend
    return m


def swiat_z_rozmytym_tlem(a, promien):
    w = mk.swiat(a)
    if promien <= 0:
        return w
    n, lt = w.node_tree.nodes, w.node_tree.links
    env = next(x for x in n if x.type == "TEX_ENVIRONMENT")
    img = env.image
    W, H = img.size
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    mal = mk.skaluj(px.reshape(H, W, 4), 512, 256)
    for c in range(3):
        mal[..., c] = mk.rozmyj(mal[..., c], promien)
    mal[..., 3] = 1.0
    im2 = bpy.data.images.new("hdri_rozmyte", 512, 256, alpha=False, float_buffer=True)
    im2.pixels.foreach_set(np.ascontiguousarray(mal, dtype=np.float32).ravel())
    im2.pack()
    env2 = n.new("ShaderNodeTexEnvironment")
    env2.image = im2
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
    lt.new(mx.outputs["Shader"], next(x for x in n if x.type == "OUTPUT_WORLD").inputs["Surface"])
    return w


def korpus_gabloty(nazwa, w, d, h, ow, oh, glebokosc, material, promien=0.03):
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= d
        v.co.z *= h
    naroza = {v for v in bm.verts}
    for sy in (-1, 1):
        f = next(f for f in bm.faces if abs(f.normal.y - sy) < 1e-3)
        bmesh.ops.inset_region(bm, faces=[f], thickness=(w - ow) / 2, depth=0.0, use_even_offset=True)
        # Wstawka nie jest rowna w pionie i poziomie: dopasuj wierzcholki wewnetrzne do otworu.
        for v in f.verts:
            v.co.x = math.copysign(ow / 2, v.co.x)
            v.co.z = math.copysign(oh / 2, v.co.z)
        bmesh.ops.translate(bm, verts=list(f.verts), vec=(0, -sy * glebokosc, 0))
        # Scianki wneki: kolejna wstawka o zerowej grubosci i przesuniecie.
    me = bpy.data.meshes.new(nazwa)
    bw = (
        me.attributes.new("bevel_weight_edge", "FLOAT", "EDGE")
        if "bevel_weight_edge" not in me.attributes
        else me.attributes["bevel_weight_edge"]
    )
    bm.to_mesh(me)
    ids = {v.index for v in bm.verts if v in naroza}
    bw = me.attributes.get("bevel_weight_edge") or me.attributes.new("bevel_weight_edge", "FLOAT", "EDGE")
    for e in me.edges:
        bw.data[e.index].value = 1.0 if (e.vertices[0] in ids and e.vertices[1] in ids) else 0.0
    bm.free()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    b = ob.modifiers.new("zaokraglenie", "BEVEL")
    b.width = promien
    b.segments = 5
    b.limit_method = "WEIGHT"
    b2 = ob.modifiers.new("faza", "BEVEL")
    b2.width = 0.002
    b2.segments = 2
    b2.limit_method = "ANGLE"
    me.shade_smooth()
    try:
        ob.modifiers.new("normalne", "WEIGHTED_NORMAL").keep_sharp = True
    except Exception:
        pass
    me.materials.append(material)
    return ob


def sciana_z_otworami(nazwa, x0, x1, z0, z1, otwory, glebokosc, material, y=0.0):
    """Opis obejmuje: sciana w plaszczyznie XZ (lico na y, widziana od -Y) z otworami (ox0, oz0, ox1, oz1) i glifami."""
    xs = sorted(set([x0, x1] + [o[0] for o in otwory] + [o[2] for o in otwory]))
    zs = sorted(set([z0, z1] + [o[1] for o in otwory] + [o[3] for o in otwory]))
    idx, V, F = {}, [], []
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
        for pts in (
            [(ox0, y, oz0), (ox0, d, oz0), (ox0, d, oz1), (ox0, y, oz1)],
            [(ox1, y, oz0), (ox1, y, oz1), (ox1, d, oz1), (ox1, d, oz0)],
            [(ox0, y, oz0), (ox1, y, oz0), (ox1, d, oz0), (ox0, d, oz0)],
            [(ox0, y, oz1), (ox0, d, oz1), (ox1, d, oz1), (ox1, y, oz1)],
        ):
            i = len(V)
            V.extend(pts)
            F.append((i, i + 1, i + 2, i + 3))
    return mk.siatka(nazwa, V, F, material=material)


def zanik_w_tle(m, od, do, srodek=(0.0, 0.0)):
    """Podloze przechodzi w przezroczystosc miedzy odl. od..do (m) od srodka: dalej widac ziemie z HDRI, bez szwu na horyzoncie."""
    n, lt = m.node_tree.nodes, m.node_tree.links
    out = next(x for x in n if x.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_socket
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    lt.new(tc.outputs["Object"], sep.inputs[0])
    dx = n.new("ShaderNodeMath")
    dx.operation = "SUBTRACT"
    dx.inputs[1].default_value = srodek[0]
    lt.new(sep.outputs[0], dx.inputs[0])
    dy = n.new("ShaderNodeMath")
    dy.operation = "SUBTRACT"
    dy.inputs[1].default_value = srodek[1]
    lt.new(sep.outputs[1], dy.inputs[0])
    cm = n.new("ShaderNodeCombineXYZ")
    lt.new(dx.outputs[0], cm.inputs[0])
    lt.new(dy.outputs[0], cm.inputs[1])
    ln = n.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    lt.new(cm.outputs[0], ln.inputs[0])
    mr = n.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHSTEP"
    mr.inputs["From Min"].default_value = od
    mr.inputs["From Max"].default_value = do
    lt.new(ln.outputs["Value"], mr.inputs["Value"])
    tr = n.new("ShaderNodeBsdfTransparent")
    mx = n.new("ShaderNodeMixShader")
    lt.new(mr.outputs["Result"], mx.inputs["Fac"])
    lt.new(src, mx.inputs[1])
    lt.new(tr.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    return m


def kadruj(sciezka, proporcja, nazwa):
    """Opis obejmuje: kadrowanie grafiki do proporcji szer/wys (srodek, bez rozciagania). Zwraca sciezke PNG."""
    t = mk.piksele(sciezka)
    h, w = t.shape[:2]
    if abs(w / h - proporcja) < 0.002:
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


def mat_szyba(nazwa, odcien=(0.9, 0.94, 0.93), szorstkosc=0.01):
    """Opis obejmuje: cienka szyba: przezroczystosc + odbicie według Fresnela (bez kaustyk)."""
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
    # Opis obejmuje: drobne smugi i kurz na szybie (szorstkosc odbicia).
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 6
    nz.inputs["Detail"].default_value = 8
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = szorstkosc
    mr.inputs["To Max"].default_value = szorstkosc + 0.05
    lt.new(nz.outputs["Fac"], mr.inputs["Value"])
    lt.new(mr.outputs["Result"], gl.inputs["Roughness"])
    # Opis obejmuje: szyba hartowana 6 mm + folia: odbicie nieco silniejsze niz sam Fresnel (dwie powierzchnie).
    fm = n.new("ShaderNodeMapRange")
    fm.inputs["To Min"].default_value = 0.08
    fm.inputs["To Max"].default_value = 1.0
    lt.new(fr.outputs[0], fm.inputs["Value"])
    mx = n.new("ShaderNodeMixShader")
    lt.new(fm.outputs["Result"], mx.inputs["Fac"])
    lt.new(tr.outputs[0], mx.inputs[1])
    lt.new(gl.outputs[0], mx.inputs[2])
    lt.new(mx.outputs[0], out.inputs["Surface"])
    return m


def mat_plakat_podswietlany(nazwa, grafika, moc):
    """Opis obejmuje: plakat blockout na plycie rozpraszajacej: kolor z grafiki, emisja z grafiki (podswietlenie od tylu)."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    t = mk.tex_obraz(n, lt, mk.obraz(grafika), tc.outputs["UV"])
    lt.new(t.outputs["Color"], pb.inputs["Base Color"])
    lt.new(t.outputs["Color"], pb.inputs["Emission Color"])
    pb.inputs["Emission Strength"].default_value = moc
    pb.inputs["Roughness"].default_value = 0.5
    pb.inputs["Specular IOR Level"].default_value = 0.3
    # Swiatlo swietlowek za plakatem: lekko jasniejsze pasy (nierownomiernosc podswietlenia).
    return m


# Poniższa sekcja obejmuje: grafika.
if a.plakat:
    graf = kadruj(a.plakat, PW / PH, "plakat_kadr")
else:
    if not a.logo:
        sys.exit("Podaj --plakat albo --logo")
    graf, _ = mk.sklad(1160, 1710, a.kolor, a.logo, 0.5, 0.42, 0.42)
graf_tyl = kadruj(a.plakat_tyl, PW / PH, "plakat_tyl_kadr") if a.plakat_tyl else graf

moc = (3.2 if WIECZOR else 1.25) * a.podswietlenie
m_plakat = mat_plakat_podswietlany("plakat", graf, moc)
m_plakat_t = mat_plakat_podswietlany("plakat_tyl", graf_tyl, moc) if graf_tyl != graf else m_plakat
m_rama = mk.material_prosty("rama", a.kolor_ramy, 0.35, 0.85, Coat_Weight=0.3, Coat_Roughness=0.2)
m_uszczelka = mk.material_prosty("uszczelka", "#101012", 0.6)
m_szyba = mat_szyba("szyba")
m_wnetrze = mk.material_prosty("wnetrze_gabloty", "#E8E8E8", 0.8)

# Poniższa sekcja obejmuje: gablota (lokalnie: lico w -Y, srodek pola na (0,0,zc)).
zc = Z0 + PH / 2
czesci = []
ramka = (GW - PW) / 2
# Opis obejmuje: korpus: skrzynka z profilu aluminiowego z wnekami na plakat (bmesh: wstawka + wglebienie), zaokraglone krawedzie zewnetrzne.
korpus = korpus_gabloty("korpus", GW, GD, GH, PW + 0.03, PH + 0.03, 0.0175, m_rama)
korpus.location = (0, 0, zc)
czesci.append(korpus)
# Opis obejmuje: wneki przednia i tylna: plyta wnetrza, plakat, szyba.
for strona, mp in ((-1, m_plakat), (1, m_plakat_t)):
    y_lico = strona * GD / 2
    # Opis obejmuje: plakat 16 mm pod licem ramy, szyba 6 mm pod licem, czarna uszczelka na obwodzie szyby.
    s_ = mk.plaszczyzna(
        "plakat",
        PW,
        PH,
        mp,
        poz=(0, y_lico - strona * 0.016, zc),
        rot=(math.radians(90), 0, 0 if strona < 0 else math.pi),
    )
    czesci.append(s_)
    g_ = mk.plaszczyzna(
        "szyba",
        PW + 0.03,
        PH + 0.03,
        m_szyba,
        poz=(0, y_lico - strona * 0.006, zc),
        rot=(math.radians(90), 0, 0),
    )
    czesci.append(g_)
    ya, yb = sorted((y_lico - strona * 0.013, y_lico - strona * 0.004))
    u = 0.013
    X, Z = (PW + 0.03) / 2, (PH + 0.03) / 2
    for bx0, bz0, bx1, bz1 in (
        (-X, -Z, X, -Z + u),
        (-X, Z - u, X, Z),
        (-X, -Z, -X + u, Z),
        (X - u, -Z, X, Z),
    ):
        czesci.append(prostopadloscian("uszczelka", bx0, ya, zc + bz0, bx1, yb, zc + bz1, m_uszczelka))
# Opis obejmuje: znak producenta / zamek na boku.
czesci.append(
    prostopadloscian("zamek", -GW / 2 - 0.002, -0.02, zc - 0.5, -GW / 2 + 0.001, 0.02, zc - 0.44, m_uszczelka)
)
# Opis obejmuje: slup i stopa.
slup = prostopadloscian("slup", -0.1, -0.05, 0.0, 0.1, 0.05, zc - GH / 2 + 0.01, m_rama, faza=0.012)
czesci.append(slup)
stopa = prostopadloscian("stopa", -0.24, -0.16, 0.0, 0.24, 0.16, 0.025, m_rama, faza=0.006)
czesci.append(stopa)
# Obrot calosci wokol pionu.

R = Matrix.Rotation(ROT, 4, "Z")
for o in czesci:
    o.matrix_world = R @ o.matrix_world

# Swiatlo z gabloty padajace na chodnik (swiecace pole).
if WIECZOR:
    for strona in (-1, 1):
        lt = bpy.data.lights.new("poswiata", "AREA")
        lt.shape = "RECTANGLE"
        lt.size = PW
        lt.size_y = PH
        lt.energy = 90 * a.podswietlenie
        lt.color = (0.85, 0.85, 1.0)
        o = bpy.data.objects.new("poswiata", lt)
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = R @ (
            Matrix.Translation((0, strona * (GD / 2 + 0.03), zc))
            @ Matrix.Rotation(math.radians(90 * -strona), 4, "X")
        )
        o.visible_camera = False
        o.visible_glossy = False

# Poniższa sekcja obejmuje: otoczenie: chodnik, kraweznik, jezdnia, pierzeja w tle.
m_chodnik = box_projekcja(
    mk.material_pbr(
        "chodnik",
        a.blat,
        skala_m=2.4 if a.blat == "square_concrete_pavers" else None,
        nasycenie=0.25,
        szorstkosc_min=0.25 if WIECZOR else 0.0,
    )
)
YF = 15.0  # Opis obejmuje: lico pierzei za citylightem.
if a.tlo == "miasto":
    YF = 120.0
    zanik_w_tle(m_chodnik, 22.0, 45.0, (0.0, -((YF - 7.5) / 2)))
mk.plaszczyzna("chodnik", 240, YF + 7.5, m_chodnik, poz=(0, (YF - 7.5) / 2, 0))
prostopadloscian(
    "kraweznik", -80, -7.65, -0.14, 80, -7.5, 0.0, mk.material_prosty("kraweznik", "#8E8C88", 0.7), faza=0.01
)
m_asfalt = box_projekcja(
    mk.material_pbr("jezdnia", "asphalt_02", skala_m=4.0, szorstkosc_min=0.2 if WIECZOR else 0.0)
)
mk.plaszczyzna("jezdnia", 160, 60, m_asfalt, poz=(0, -37.5, -0.14))
m_elew = box_projekcja(mk.material_pbr("elewacja", "concrete_wall_008", skala_m=3.0))
m_ciemne = mk.material_prosty("wnetrza", "#2A2A2D", 0.8)
m_swiatlo_lokalu = mk.material_prosty(
    "lokal", "#8A8580", 0.8, Emission_Color=mk.hex_lin("#FFD8A8"), Emission_Strength=2.2 if WIECZOR else 0.0
)
m_alu = mk.material_prosty("alu", "#2A2B2F", 0.35, 0.85)
okna = []
for xc in np.arange(-30, 31, 6.5) if a.tlo == "pierzeja" else []:
    okna.append((xc - 2.4, 0.4, xc + 2.4, 3.3))
    for z0 in (4.6, 7.8):
        for dx in (-1.6, 1.6):
            okna.append((xc + dx - 0.7, z0, xc + dx + 0.7, z0 + 1.8))
if a.tlo == "pierzeja":
    sciana_z_otworami("pierzeja", -34, 34, 0.0, 14.0, okna, 0.2, m_elew, y=YF)
    prostopadloscian("pas_p", -34, YF - 0.06, 4.0, 34, YF, 4.12, m_alu)
for ox0, oz0, ox1, oz1 in okna:
    mk.plaszczyzna(
        "szyba_p",
        ox1 - ox0,
        oz1 - oz0,
        m_szyba,
        poz=((ox0 + ox1) / 2, YF + 0.12, (oz0 + oz1) / 2),
        rot=(math.radians(90), 0, 0),
    )
    lokal = oz0 < 1.0
    wn = m_swiatlo_lokalu if (lokal or (WIECZOR and (int(ox0 * 3 + oz0) % 3 == 0))) else m_ciemne
    prostopadloscian(
        "wnetrze", ox0, YF + (2.5 if lokal else 0.8), oz0, ox1, YF + (2.6 if lokal else 0.9), oz1, wn
    )
    for bx in (ox0, ox1 - 0.06):
        prostopadloscian("rama_p", bx, YF + 0.08, oz0, bx + 0.06, YF + 0.14, oz1, m_alu)
try:
    mk.importuj_gltf("street_lamp_02", poz=(-3.2, -2.6, 0.0), rot_z=math.radians(90))
except SystemExit as e:
    print("MOCKUP brak rekwizytu:", e, flush=True)

# Poniższa sekcja obejmuje: swiatlo.
swiat_z_rozmytym_tlem(a, a.rozmycie_tla)
if not WIECZOR:
    mk.swiatlo(
        "slonce",
        (0, 0, 1.5),
        -120 + a.kat_swiatla,
        34,
        30,
        3.8 * a.swiatlo,
        typ="SUN",
        kolor=(1.0, 0.95, 0.88),
        kat_slonca=1.0,
    )
else:
    sl = bpy.data.lights.new("latarnia", "POINT")
    sl.energy = 1200 * a.swiatlo
    sl.color = (1.0, 0.78, 0.52)
    sl.shadow_soft_size = 0.15
    lo = bpy.data.objects.new("latarnia", sl)
    bpy.context.scene.collection.objects.link(lo)
    lo.location = (-3.2, -2.6, 4.2)

sr = R @ Vector((0, -GD / 2, zc))  # Opis obejmuje: srodek lica.
naroze = R @ Vector((PW / 2 - 0.05, -GD / 2, zc + PH / 2 - 0.1))
kam_detal = R @ Vector((PW / 2 - 0.05 - 1.0, -GD / 2 - 0.85, zc + PH / 2 - 0.1 - 0.3))


def calosc():
    return mk.kamera((-2.3, -8.9, 1.35), (0.25, 0.0, 1.35), ogniskowa=60, przyslona=a.przyslona, fokus=sr)


def detal():
    return mk.kamera(
        kam_detal, naroze, ogniskowa=70, przyslona=max(a.przyslona, 2.8) if a.przyslona else 0, fokus=naroze
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
