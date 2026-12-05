# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/signage/reception/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Recepcja biura: znak przestrzenny 3D na scianie za lada (metal szczotkowany, akryl albo drewno) na dystansach, z cieniem.

Grafika: --znak (SVG albo PNG z przezroczystoscia; domyslnie --logo), szerokosc znaku --szer-znaku w metrach (domyslnie 2,2 m).
Skala realna: sciana 3,0 m wysokosci, lada 2,8 x 0,75 x 1,08 m, znak 20 mm grubosci, 30 mm od sciany, reflektory sufitowe
dajace cien znaku na scianie. Podloga: --blat (domyslnie wood_floor, deski debowe).
Ujecia: calosc (lada i sciana ze znakiem z ok. 7,6 m, 35 mm), detal (znak z bliska pod katem: dystanse, krawedzie, cien).
Przyklad:
  mockup reception --znak logo-horizontal-mono-white.svg --material-znaku metal --ujecie oba -o reception.png
  mockup reception --znak logo-horizontal-mono-white.svg --material-znaku akryl --kolor-znaku '#15131A' --sciana lamele -o reception.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Vector

SCIANY = {
    "tynk",
    "beton",
    "lamele",
    "ciemna",
    "marmur",
}  # Opis obejmuje: ciemna = ciemny panel za lada na jasnej scianie.
p = mk.parser(
    __doc__, hdri="small_empty_room_3", hdri_moc=0.35, przyslona=4.0, blat="wood_floor", hdri_obrot=0.0
)
g = p.add_argument_group("recepcja")
g.add_argument("--znak", help="znak / logotyp (SVG albo PNG z przezroczystoscia); domyslnie --logo")
g.add_argument(
    "--material-znaku",
    default="metal",
    choices=["metal", "akryl", "drewno"],
    help="szczotkowany metal, akryl z polyskiem albo orzech",
)
g.add_argument(
    "--kolor-znaku",
    help="kolor znaku (#RRGGBB): metal domyslnie stal #C9CACC (mosiadz np. #C9A86A), akryl Night #15131A",
)
g.add_argument("--sciana", default="ciemna", choices=sorted(SCIANY), help="sciana za lada")
g.add_argument(
    "--kolor-sciany",
    default="#ECE8E2",
    help="kolor sciany przy --sciana tynk albo panelu przy ciemna (domyslnie #302C35)",
)
g.add_argument("--szer-znaku", type=float, default=2.2, help="szerokosc znaku w metrach")
g.add_argument("--grubosc-znaku", type=float, default=0.02, help="grubosc znaku w metrach")
g.add_argument("--odstep", type=float, default=0.03, help="odleglosc znaku od sciany (dystanse) w metrach")
g.add_argument("--rozmycie-tla", type=float, default=2.5, help="rozmycie HDRI widzianego wprost (0 = ostre)")
a = mk.argumenty(p)
mk.nowa_scena(a)

H = 3.0  # Opis obejmuje: wysokosc pomieszczenia.
ZNAK_Z = 2.02  # Opis obejmuje: srodek znaku.
LADA_Y = -1.9  # Os lady.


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
    W, Hh = img.size
    px = np.empty(W * Hh * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    mal = mk.skaluj(px.reshape(Hh, W, 4), 512, 256)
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


def mat_emisja(nazwa, kolor, moc):
    m = bpy.data.materials.new(nazwa)
    m.use_nodes = True
    n, lt = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    e = n.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = mk.hex_lin(kolor)
    e.inputs["Strength"].default_value = moc
    lt.new(e.outputs[0], out.inputs["Surface"])
    return m


def mat_metal_szczotkowany(nazwa, kolor):
    """Opis obejmuje: stal / mosiadz szczotkowany: rysy wzdluz X (szum rozciagniety) w szorstkosci i lekkim bump."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    pb.inputs["Base Color"].default_value = mk.hex_lin(kolor)
    pb.inputs["Metallic"].default_value = 1.0
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (4.0, 900.0, 4.0)
    lt.new(tc.outputs["Object"], mp.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.0
    nz.inputs["Detail"].default_value = 6
    lt.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.16
    mr.inputs["To Max"].default_value = 0.34
    lt.new(nz.outputs["Fac"], mr.inputs["Value"])
    lt.new(mr.outputs["Result"], pb.inputs["Roughness"])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.08
    bu.inputs["Distance"].default_value = 0.0002
    lt.new(nz.outputs["Fac"], bu.inputs["Height"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    return m


def mat_farba(nazwa, kolor):
    """Opis obejmuje: sciana malowana: kolor, mat, delikatna faktura walka (szum w bump i szorstkosci)."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    pb.inputs["Base Color"].default_value = mk.hex_lin(kolor)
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
    kol = mk.mix_rgb_blend(n, lt, "OVERLAY", 0.06, mk.hex_lin(kolor), nz2.outputs["Color"])
    lt.new(kol, pb.inputs["Base Color"])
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


# Poniższa sekcja obejmuje: materialy.
if a.sciana == "tynk":
    m_sciana = mat_farba("sciana", a.kolor_sciany)
elif a.sciana == "ciemna":
    m_sciana = mat_farba("sciana", "#ECE8E2")
    m_panel_c = mat_farba("panel_ciemny", a.kolor_sciany if a.kolor_sciany != "#ECE8E2" else "#302C35")
elif a.sciana == "beton":
    m_sciana = box_projekcja(mk.material_pbr("sciana", "concrete_wall_008", skala_m=3.0))
elif a.sciana == "marmur":
    m_sciana = box_projekcja(mk.material_pbr("sciana", "marmur", skala_m=1.6, szorstkosc_min=0.1))
else:
    m_sciana = mat_farba("sciana", a.kolor_sciany)
m_boczne = mat_farba("sciany_boczne", "#EFEBE6")
m_podloga = box_projekcja(
    mk.material_pbr(
        "podloga", a.blat, skala_m=2.4 if a.blat == "wood_floor" else None, szorstkosc_min=0.25, nasycenie=0.8
    )
)
m_sufit = mk.material_prosty("sufit", "#F4F2EF", 0.9)
m_dab = box_projekcja(mk.material_pbr("dab", "dab", skala_m=0.9))
m_lada = mk.material_prosty("lada_front", "#F3F1EE", 0.35, Coat_Weight=0.2, Coat_Roughness=0.2)
m_cokol = mk.material_prosty("cokol_lady", "#1D1B22", 0.5)
m_led = mat_emisja("led", "#FFE9D2", 6.0)

# Poniższa sekcja obejmuje: pomieszczenie.
prostopadloscian("sciana_tylna", -6.0, 0.0, 0.0, 6.0, 0.15, H, m_sciana)
prostopadloscian("sciana_lewa", -6.0, -9.0, 0.0, -5.85, 0.0, H, m_boczne)
prostopadloscian("sciana_prawa", 5.85, -9.0, 0.0, 6.0, 0.0, H, m_boczne)
prostopadloscian("podloga", -6.0, -9.0, -0.05, 6.0, 0.15, 0.0, m_podloga)
prostopadloscian("sufit", -6.0, -9.0, H, 6.0, 0.15, H + 0.05, m_sufit)
# Listwa przypodlogowa (cien) na tylnej scianie.
prostopadloscian("listwa", -5.85, -0.012, 0.0, 5.85, 0.0, 0.08, mk.material_prosty("listwa", "#E6E2DC", 0.5))
if a.sciana == "lamele":
    # Opis obejmuje: panel z pionowych lameli debowych za lada.
    m_tlo_lamel = mk.material_prosty("tlo_lamel", "#1D1B22", 0.8)
    prostopadloscian("tlo_lamel", -2.2, -0.02, 0.0, 2.2, 0.0, H, m_tlo_lamel)
    for x in np.arange(-2.2 + 0.02, 2.2, 0.06):
        prostopadloscian("lamela", x, -0.06, 0.0, x + 0.03, -0.02, H, m_dab)
    PLASZCZ_Y = -0.06
elif a.sciana == "ciemna":
    # Opis obejmuje: ciemny panel (plyta malowana) za lada, lekko wysuniety ze sciany.
    prostopadloscian("panel_ciemny", -2.3, -0.025, 0.0, 2.3, 0.0, H, m_panel_c)
    PLASZCZ_Y = -0.025
else:
    PLASZCZ_Y = 0.0
# Opis obejmuje: oprawy sufitowe (panele) i szczelina LED nad sciana ze znakiem.
m_panel = mat_emisja("panel", "#FFF6EC", 5.0)
for x in (-2.6, 0.0, 2.6):
    for y in (-2.9, -5.9):
        prostopadloscian("panel", x - 0.3, y - 0.3, H - 0.01, x + 0.3, y + 0.3, H, m_panel)
        lt = bpy.data.lights.new("panel", "AREA")
        lt.shape = "SQUARE"
        lt.size = 0.58
        lt.energy = 70 * a.swiatlo
        lt.color = (1.0, 0.95, 0.9)
        o = bpy.data.objects.new("panel", lt)
        bpy.context.scene.collection.objects.link(o)
        o.location = (x, y, H - 0.02)
# Opis obejmuje: reflektory na szynie kierowane na znak (cien znaku na scianie).
for sx in (-0.9, 0.9):
    poz = Vector((sx, -0.75, H - 0.05))
    cel = Vector((sx * 0.35, 0.0, ZNAK_Z - 0.1))
    lt = bpy.data.lights.new("reflektor", "SPOT")
    lt.energy = 550 * a.swiatlo
    lt.spot_size = math.radians(50)
    lt.spot_blend = 0.6
    lt.shadow_soft_size = 0.02
    lt.color = (1.0, 0.93, 0.84)
    o = bpy.data.objects.new("reflektor", lt)
    bpy.context.scene.collection.objects.link(o)
    o.location = poz
    o.rotation_euler = (cel - poz).to_track_quat("-Z", "Y").to_euler()
    # Opis obejmuje: obudowa reflektora.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.035, depth=0.12, location=poz, vertices=24)
    ob = bpy.context.object
    ob.rotation_euler = (cel - poz).to_track_quat("Z", "Y").to_euler()
    ob.data.materials.append(m_cokol)
prostopadloscian("szyna", -1.4, -0.77, H - 0.03, 1.4, -0.73, H, m_cokol)

# Poniższa sekcja obejmuje: lada.
LW, LD, LH = 2.8, 0.75, 1.08
y0, y1 = LADA_Y - LD / 2, LADA_Y + LD / 2
prostopadloscian("lada", -LW / 2, y0 + 0.03, 0.1, LW / 2, y1, LH - 0.03, m_lada, faza=0.012)
# Front lady z pionowych lameli debowych.
for x in np.arange(-LW / 2 + 0.01, LW / 2 - 0.03, 0.055):
    prostopadloscian("lamela_lady", x, y0, 0.1, x + 0.035, y0 + 0.03, LH - 0.03, m_dab, faza=0.003)
prostopadloscian("cokol", -LW / 2 + 0.06, y0 + 0.06, 0.0, LW / 2 - 0.06, y1 - 0.06, 0.1, m_cokol)
prostopadloscian("led", -LW / 2 + 0.08, y0 + 0.055, 0.085, LW / 2 - 0.08, y0 + 0.06, 0.095, m_led)
prostopadloscian("blat", -LW / 2 - 0.03, y0 - 0.04, LH - 0.03, LW / 2 + 0.03, y1, LH, m_dab, faza=0.004)
# Rekwizyty.
try:
    mk.importuj_gltf("potted_plant_01", poz=(-2.35, -0.6, 0.0), skala=1.7)
    mk.importuj_gltf("potted_plant_02", poz=(2.45, -0.7, 0.0), skala=2.2, rot_z=math.radians(40))
    mk.importuj_gltf("ceramic_vase_01", poz=(0.85, LADA_Y + 0.05, LH), skala=1.0)
except SystemExit as e:
    print("MOCKUP brak rekwizytu:", e, flush=True)
# Opis obejmuje: monitor na ladzie (od strony recepcjonisty, widoczny tyl).
prostopadloscian(
    "monitor", -0.75, LADA_Y + 0.18, LH + 0.1, -0.2, LADA_Y + 0.2, LH + 0.42, m_cokol, faza=0.004
)
prostopadloscian("noga", -0.5, LADA_Y + 0.2, LH, -0.46, LADA_Y + 0.26, LH + 0.12, m_cokol)

# Poniższa sekcja obejmuje: znak.
znak = a.znak or a.logo
if not znak:
    sys.exit("Podaj --znak (albo --logo)")
kolor = a.kolor_znaku or {"metal": "#C9CACC", "akryl": "#15131A", "drewno": "#FFFFFF"}[a.material_znaku]
if a.material_znaku == "metal":
    lico = mat_metal_szczotkowany("znak", kolor)
    bok = mk.material_prosty("znak_bok", kolor, 0.3, 1.0)
elif a.material_znaku == "akryl":
    lico = mk.material_prosty("znak", kolor, 0.04, 0.0, Coat_Weight=1.0, Coat_Roughness=0.02)
    bok = mk.material_prosty("znak_bok", kolor, 0.12, 0.0, Coat_Weight=0.6, Coat_Roughness=0.05)
else:
    lico = box_projekcja(mk.material_pbr("znak", "orzech", skala_m=0.5))
    bok = lico
ob = mk.logo_3d(znak, a.szer_znaku, a.grubosc_znaku, lico, bok)
ob.location = (0, 0, ZNAK_Z)
ob.rotation_euler = (math.radians(90), 0, 0)
bpy.context.view_layer.update()
bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
ob.location.y -= max(v.y for v in bb) - (PLASZCZ_Y - a.odstep)
bpy.context.view_layer.update()
bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
wys_znaku = max(v.z for v in bb) - min(v.z for v in bb)
# Dystanse (tuleje ze stali) pod znakiem.
m_dyst = mk.material_prosty("dystans", "#A7A9AC", 0.25, 1.0)
for x in np.linspace(-a.szer_znaku * 0.46, a.szer_znaku * 0.46, 8):
    bpy.ops.mesh.primitive_cylinder_add(
        radius=0.007,
        depth=a.odstep,
        location=(x, PLASZCZ_Y - a.odstep / 2, ZNAK_Z),
        rotation=(math.radians(90), 0, 0),
        vertices=16,
    )
    bpy.context.object.data.materials.append(m_dyst)

swiat_z_rozmytym_tlem(a, a.rozmycie_tla)
cel_detalu = Vector((a.szer_znaku * 0.27, PLASZCZ_Y - a.odstep - a.grubosc_znaku, ZNAK_Z))


def calosc():
    return mk.kamera(
        (-1.25, -7.6, 1.45), (0.1, 0.0, 1.32), ogniskowa=35, przyslona=a.przyslona, fokus=(0, LADA_Y, 1.1)
    )


def detal():
    return mk.kamera_orbita(
        cel_detalu,
        1.25,
        52,
        -4,
        ogniskowa=85,
        przyslona=max(a.przyslona * 0.6, 2.0) if a.przyslona else 0,
        fokus=cel_detalu,
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
