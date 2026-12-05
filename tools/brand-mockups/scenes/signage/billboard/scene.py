# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/signage/billboard/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Billboard 6x3 m na slupie: plakat z arkuszy papieru (widoczne laczenia), rama, pomost i naswietlacze; dzien albo wieczor.

Grafika: --billboard (poziomo, 2:1, na przykład 3000x1500 px; inne proporcje sa kadrowane do srodka, bez rozciagania) albo --logo + --kolor.
Skala realna: pole 6,0 x 3,0 m, konstrukcja 6,2 x 3,2 x 0,35 m na slupie o srednicy 0,6 m, dol pola 5,0 m nad terenem, trzy
naswietlacze LED na wysiegnikach nad polem (wieczorem swieca). Tlo: niebo i miasto z HDRI, teren przechodzi w HDRI bez szwu.
Ujecia: calosc (billboard z ok. 19 m, 40 mm, spod lekko w gore), detal (naroze pola z naswietlaczem, laczenia arkuszy, 100 mm).
Przyklad:
  mockup billboard --billboard billboard-6x3.png --pora wieczor --ujecie oba -o billboard.png
  mockup billboard --billboard billboard-6x3.png --pora dzien --arkusze 0 -o billboard.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Matrix, Vector

PORY = {
    "dzien": ("wide_street_01", 0.9, 0.0, 0.0),
    "wieczor": ("rooftop_night", 0.4, 0.2, 180.0),
}  # Opis obejmuje: hdri, moc, ekspozycja, obrot.
p = mk.parser(
    __doc__, hdri=None, hdri_moc=None, ekspozycja=None, przyslona=5.6, blat="asphalt_02", kolor="#15131A"
)
g = p.add_argument_group("billboard")
g.add_argument("--billboard", help="grafika billboardu (poziomo, 2:1)")
g.add_argument(
    "--pora", default="wieczor", choices=list(PORY), help="dzien albo wieczor (naswietlacze wlaczone)"
)
g.add_argument(
    "--arkusze",
    type=int,
    default=4,
    help="liczba kolumn arkuszy papieru (laczenia; 0 = druk jednolity na siatce)",
)
g.add_argument(
    "--kolor-konstrukcji",
    default="#5E6166",
    help="kolor ramy, slupa i konstrukcji (stal ocynkowana/malowana)",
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

BW, BH = 6.0, 3.0  # Opis obejmuje: pole plakatu.
KW, KH, KD = 6.2, 3.2, 0.35  # Konstrukcja.
Z0 = 5.0  # Opis obejmuje: dol pola nad terenem.
ZC = Z0 + BH / 2
ROT = math.radians(18)  # Opis obejmuje: obrot billboardu wokol pionu (widok 3/4).
R = Matrix.Rotation(ROT, 4, "Z")


# Poniższa sekcja obejmuje: pomocnicze.
def box_projekcja(m, blend=0.2):
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image and n.image.source == "FILE":
            n.projection = "BOX"
            n.projection_blend = blend
    return m


def zanik_w_tle(m, od, do, srodek=(0.0, 0.0)):
    """Teren przechodzi w przezroczystosc miedzy od..do (m) od srodka: dalej widac ziemie z HDRI, bez szwu na horyzoncie."""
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
    mal = mk.skaluj(px.reshape(H, W, 4), 1024, 512)
    for c in range(3):
        mal[..., c] = mk.rozmyj(mal[..., c], promien)
    mal[..., 3] = 1.0
    im2 = bpy.data.images.new("hdri_rozmyte", 1024, 512, alpha=False, float_buffer=True)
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


def walec(nazwa, p0, p1, r, material, wierzch=24):
    p0, p1 = Vector(p0), Vector(p1)
    bpy.ops.mesh.primitive_cylinder_add(
        radius=r, depth=(p1 - p0).length, location=(p0 + p1) / 2, vertices=wierzch
    )
    ob = bpy.context.object
    ob.name = nazwa
    ob.rotation_euler = (p1 - p0).to_track_quat("Z", "Y").to_euler()
    ob.data.materials.append(material)
    return ob


def arkusze_papieru(sciezka, kolumny, rzedy=2):
    """Laczenia arkuszy (zakladka ok. Opis obejmuje: 1,5 cm): przyciemnienie i wysokosc zakladki zapisane w obrazach. Zwraca (grafika, maska_wys)."""
    t = mk.piksele(sciezka)[..., :4].copy()
    h, w = t.shape[:2]
    wys = np.zeros((h, w), np.float32)
    if kolumny > 0:
        zak = max(2, int(round(w * 0.015 / BW)))
        for k in range(1, kolumny):
            x = int(round(k * w / kolumny))
            wys[:, x : x + zak] = 1.0
            t[:, x : x + 1, :3] *= 0.55  # Krawedz arkusza nachodzacego.
            t[:, x + 1 : x + zak, :3] *= 0.93
        for k in range(1, rzedy):
            y = int(round(k * h / rzedy))
            wys[y - zak : y, :] = 1.0
            t[y - 1 : y, :, :3] *= 0.55
            t[y - zak : y - 1, :, :3] *= 0.93
    t[..., 3] = 1.0
    return mk.zapisz_png(t, "billboard_arkusze"), mk.zapisz_png(
        np.clip(mk.rozmyj(wys, 1), 0, 1), "billboard_zakladki", True
    )


def mat_plakat_papier(nazwa, grafika, maska_wys):
    """Opis obejmuje: plakat billboardowy: papier blueback z arkuszy (zakladki), lekko pomarszczony po klejeniu, satynowy."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    uv = tc.outputs["UV"]
    t = mk.tex_obraz(n, lt, mk.obraz(grafika), uv)
    lt.new(t.outputs["Color"], pb.inputs["Base Color"])
    pb.inputs["Roughness"].default_value = 0.55
    pb.inputs["Specular IOR Level"].default_value = 0.4
    tw = mk.tex_obraz(n, lt, mk.obraz(maska_wys, False), uv)
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3.0
    nz.inputs["Detail"].default_value = 6
    nz.inputs["Roughness"].default_value = 0.6
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    ad = n.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    ad.inputs[1].default_value = 0.5
    lt.new(nz.outputs["Fac"], ad.inputs[0])
    lt.new(tw.outputs["Color"], ad.inputs[2])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.7
    bu.inputs["Distance"].default_value = 0.0015
    lt.new(ad.outputs[0], bu.inputs["Height"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    return m


# Poniższa sekcja obejmuje: grafika.
if a.billboard:
    graf = kadruj(a.billboard, BW / BH, "billboard_kadr")
else:
    if not a.logo:
        sys.exit("Podaj --billboard albo --logo")
    graf, _ = mk.sklad(3000, 1500, a.kolor, a.logo, 0.5, 0.5, 0.3)

graf, zakladki = arkusze_papieru(graf, a.arkusze)
m_plakat = mat_plakat_papier("plakat", graf, zakladki)
m_stal = mk.material_prosty("stal", a.kolor_konstrukcji, 0.45, 0.8)
m_stal_c = mk.material_prosty("stal_ciemna", "#2E3034", 0.5, 0.7)
m_rama = mk.material_prosty(
    "rama",
    "#E8E9EA" if a.kolor_konstrukcji == "#5E6166" else a.kolor_konstrukcji,
    0.35,
    0.3,
    Coat_Weight=0.3,
    Coat_Roughness=0.15,
)

# Poniższa sekcja obejmuje: konstrukcja (lokalnie: lico w -Y).
czesci = []
czesci.append(prostopadloscian("skrzynia", -KW / 2, 0.0, ZC - KH / 2, KW / 2, KD, ZC + KH / 2, m_stal_c))
# Opis obejmuje: rama wokol pola (profil 10 cm, lekko wystajacy).
r_ = (KW - BW) / 2
for x0, z0, x1, z1 in (
    (-KW / 2, ZC - KH / 2, KW / 2, ZC - BH / 2),
    (-KW / 2, ZC + BH / 2, KW / 2, ZC + KH / 2),
    (-KW / 2, ZC - BH / 2, -BW / 2, ZC + BH / 2),
    (BW / 2, ZC - BH / 2, KW / 2, ZC + BH / 2),
):
    czesci.append(prostopadloscian("rama", x0, -0.04, z0, x1, 0.02, z1, m_rama, faza=0.006))
pl = mk.plaszczyzna("plakat", BW, BH, m_plakat, poz=(0, -0.005, ZC), rot=(math.radians(90), 0, 0), podzial=2)
czesci.append(pl)
# Tyl: ramownica z ceownikow.
for z in (ZC - 1.2, ZC, ZC + 1.2):
    czesci.append(
        prostopadloscian("rygiel", -KW / 2 + 0.1, KD, z - 0.08, KW / 2 - 0.1, KD + 0.12, z + 0.08, m_stal)
    )
for x in (-2.4, -0.8, 0.8, 2.4):
    czesci.append(
        prostopadloscian(
            "slupek", x - 0.06, KD + 0.12, ZC - KH / 2 + 0.05, x + 0.06, KD + 0.24, ZC + KH / 2 - 0.05, m_stal
        )
    )
# Slup (monopole) z glowica.
czesci.append(walec("slup", (0, KD + 0.9, 0.0), (0, KD + 0.9, ZC - 0.6), 0.3, m_stal, 40))
czesci.append(walec("kolnierz", (0, KD + 0.9, 0.0), (0, KD + 0.9, 0.25), 0.42, m_stal, 40))
czesci.append(prostopadloscian("glowica", -0.5, KD + 0.24, ZC - 0.8, 0.5, KD + 1.2, ZC - 0.5, m_stal))
czesci.append(prostopadloscian("glowica2", -1.8, KD + 0.24, ZC - 0.7, 1.8, KD + 0.4, ZC - 0.55, m_stal))
# Opis obejmuje: pomost serwisowy pod polem z balustrada.
zp = ZC - KH / 2 - 0.12
czesci.append(prostopadloscian("pomost", -KW / 2, -0.85, zp - 0.04, KW / 2, 0.0, zp, m_stal_c))
for x in np.linspace(-KW / 2 + 0.05, KW / 2 - 0.05, 7):
    czesci.append(prostopadloscian("wspornik", x - 0.03, -0.85, zp - 0.12, x + 0.03, KD, zp - 0.04, m_stal))
    czesci.append(walec("sluupek_bal", (x, -0.83, zp), (x, -0.83, zp + 0.95), 0.018, m_stal, 12))
czesci.append(walec("porecz", (-KW / 2, -0.83, zp + 0.95), (KW / 2, -0.83, zp + 0.95), 0.022, m_stal, 12))
czesci.append(walec("porecz2", (-KW / 2, -0.83, zp + 0.5), (KW / 2, -0.83, zp + 0.5), 0.015, m_stal, 12))
# Naswietlacze LED na wysiegnikach nad polem.
m_lampa = mk.material_prosty("obudowa_lampy", "#3A3C40", 0.4, 0.6)
m_szklo_l = mk.material_prosty(
    "szklo_lampy",
    "#FFFFFF",
    0.05,
    Emission_Color=(1.0, 0.97, 0.92, 1),
    Emission_Strength=7.0 if WIECZOR else 0.0,
)
lampy = []
for x in (-2.0, 0.0, 2.0):
    ztop = ZC + KH / 2
    czesci.append(walec("wysiegnik", (x, 0.1, ztop - 0.05), (x, -1.35, ztop + 0.3), 0.03, m_stal, 12))
    glowa = prostopadloscian(
        "lampa", x - 0.22, -1.55, ztop + 0.2, x + 0.22, -1.25, ztop + 0.35, m_lampa, faza=0.01
    )
    glowa.data.materials.append(m_szklo_l)
    for pg in glowa.data.polygons:
        if pg.normal.z < -0.5:
            pg.material_index = 1
    # Transform_apply w prostopadloscianie przenosi poczatek do (0,0,0): obrot glowicy wokol jej srodka na danych siatki.
    c = Vector((x, -1.4, ztop + 0.275))
    glowa.data.transform(
        Matrix.Translation(c) @ Matrix.Rotation(math.radians(-35), 4, "X") @ Matrix.Translation(-c)
    )
    czesci.append(glowa)
    lampy.append(Vector((x, -1.4, ztop + 0.17)))
uklad = bpy.data.objects.new("billboard", None)
bpy.context.scene.collection.objects.link(uklad)
uklad.rotation_euler = (0, 0, ROT)
for o in czesci:
    o.parent = uklad

if WIECZOR:
    for pz in lampy:
        poz = R @ pz
        cel = R @ Vector((pz.x, 0.0, ZC - 0.9))
        lt = bpy.data.lights.new("naswietlacz", "SPOT")
        lt.energy = 1800 * a.swiatlo
        lt.spot_size = math.radians(110)
        lt.spot_blend = 0.8
        lt.shadow_soft_size = 0.15
        lt.color = (1.0, 0.97, 0.92)
        o = bpy.data.objects.new("naswietlacz", lt)
        bpy.context.scene.collection.objects.link(o)
        o.location = poz
        o.rotation_euler = (cel - poz).to_track_quat("-Z", "Y").to_euler()

# Poniższa sekcja obejmuje: teren.
m_teren = box_projekcja(mk.material_pbr("teren", a.blat, skala_m=4.0 if a.blat == "asphalt_02" else None))
zanik_w_tle(m_teren, 22.0, 48.0)
mk.plaszczyzna("teren", 300, 300, m_teren, poz=(0, 0, 0))
swiat_z_rozmytym_tlem(a, a.rozmycie_tla)
if not WIECZOR:
    mk.swiatlo(
        "slonce",
        (0, 0, ZC),
        -40 + a.kat_swiatla,
        38,
        40,
        3.8 * a.swiatlo,
        typ="SUN",
        kolor=(1.0, 0.96, 0.9),
        kat_slonca=0.8,
    )

srodek = R @ Vector((0, 0, ZC))
naroze = R @ Vector((BW / 2 - 0.9, 0.0, ZC + BH / 2 - 0.35))


def calosc():
    return mk.kamera(
        srodek + Vector((-6.5, -18.0, 1.6 - ZC)),
        srodek + Vector((0.2, 0, -0.9)),
        ogniskowa=40,
        przyslona=a.przyslona,
        fokus=srodek,
    )


def detal():
    kam = R @ Vector((BW / 2 - 0.9 - 2.4, -5.2, ZC + BH / 2 - 0.55 - 1.4))
    return mk.kamera(
        kam, naroze, ogniskowa=100, przyslona=max(a.przyslona * 0.7, 2.8) if a.przyslona else 0, fokus=naroze
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
