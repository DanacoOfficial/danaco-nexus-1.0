# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/merchandise/devices/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Laptop i telefon na biurku: aluminiowe obudowy, swiecace ekrany za szyba z odbiciami otoczenia, oszczedne rekwizyty.

Grafika: --ekran (laptop, 16:10, na przykład 2880x1800 px) i --ekran-telefonu (na przykład 390x844 pt = 780x1688 px);
bez nich ekrany skladane z --logo na tle --kolor (ciemna tapeta ze znakiem).
Ujecia: calosc (biurko z laptopem, telefonem, roslina i kubkiem), detal (telefon z bliska, laptop rozmyty w tle).
Przyklad:
  mockup devices --ekran screen-laptop.png --ekran-telefonu screen-phone.png --ujecie oba -o devices.png
  mockup devices --logo znak.png --kolor '#0D0F17' --obudowa grafit --blat ciemne-drewno -o devices.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bmesh
import bpy
import mk
from mathutils import Vector

p = mk.parser(
    __doc__, blat="dab", hdri="photo_studio_loft_hall", hdri_moc=0.5, przyslona=4.0, kolor="#0D0F17"
)
g = p.add_argument_group("urzadzenia")
g.add_argument("--ekran", help="obraz ekranu laptopa (16:10)")
g.add_argument("--ekran-telefonu", help="obraz ekranu telefonu (np. 390x844)")
g.add_argument("--obudowa", default="srebrny", choices=["srebrny", "grafit"], help="kolor obudow")
g.add_argument("--jasnosc-ekranu", type=float, default=1.0, help="mnoznik jasnosci ekranow")
g.add_argument("--otwarcie", type=float, default=108.0, help="kat otwarcia klapy laptopa (stopnie)")
g.add_argument(
    "--telefon",
    default="przodem",
    choices=["przodem", "tylem"],
    help="telefon ekranem do gory albo tylem (wyspa aparatu)",
)
g.add_argument("--rekwizyty", default="tak", choices=["tak", "nie"], help="roslina i kubek w tle")
g.add_argument("--sciana", default="tynk", help="powierzchnia sciany w tle (jak --blat) albo 'brak'")
a = mk.argumenty(p)
mk.nowa_scena(a)


# Poniższa sekcja obejmuje: pomocnicze.
def rodzic(nazwa, poz=(0, 0, 0), rot=(0, 0, 0)):
    e = mk.dodaj(bpy.data.objects.new(nazwa, None))
    e.location = poz
    e.rotation_euler = rot
    return e


def pod(ob, r):
    ob.parent = r
    return ob


def obrys_zaokr(w, h, r, n=12):
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oy = sx * (w / 2 - r), sy * (h / 2 - r)
        for k in range(n + 1):
            t = math.radians(a0 + 90 * k / n)
            pts.append((ox + r * math.cos(t), oy + r * math.sin(t)))
    return pts


def plytka(nazwa, w, h, r, mat, poz=(0, 0, 0), n=12, dol=False):
    """Plaska zaokraglona plytka (ngon) z UV 0..1; dol=True - normalna w -Z, gora obrazu w -Y (ekran klapy)."""
    pts = obrys_zaokr(w, h, r, n)
    V = [(x, y, 0) for x, y in pts]
    F = [tuple(range(len(V)))[::-1] if dol else tuple(range(len(V)))]
    uv = [(x / w + 0.5, (0.5 - y / h) if dol else (y / h + 0.5)) for x, y in pts]
    ob = mk.siatka(nazwa, V, F, uv, mat)
    ob.location = poz
    return ob


def bryla(nazwa, sx, sy, sz, r_pion, r_kraw, mat, poz=(0, 0, 0), seg=8):
    """Prostopadloscian z duzym promieniem naroznikow (pion) i malym na krawedziach."""
    bm = bmesh.new()
    pts = obrys_zaokr(sx, sy, r_pion, seg)
    dol = [bm.verts.new((x, y, -sz / 2)) for x, y in pts]
    f = bm.faces.new(dol)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    vs = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, sz), verts=vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(nazwa)
    bm.to_mesh(me)
    bm.free()
    ob = mk.dodaj(bpy.data.objects.new(nazwa, me))
    if r_kraw > 0:
        b = ob.modifiers.new("kraw", "BEVEL")
        b.width = r_kraw
        b.segments = 4
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(50)
    me.shade_smooth()
    try:
        ob.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    except Exception:
        pass
    if mat:
        me.materials.append(mat)
    ob.location = poz
    return ob


def dopasuj(obiekty, wysokosc, xy):
    """Skaluje zaimportowany model do zadanej wysokosci i stawia go na blacie w punkcie xy."""
    bpy.context.view_layer.update()
    pk = [o.matrix_world @ Vector(c) for o in obiekty if o.type == "MESH" for c in o.bound_box]
    lo = Vector((min(q.x for q in pk), min(q.y for q in pk), min(q.z for q in pk)))
    hi = Vector((max(q.x for q in pk), max(q.y for q in pk), max(q.z for q in pk)))
    k = wysokosc / (hi.z - lo.z)
    sr = (lo + hi) / 2
    for o in obiekty:
        if o.parent is None or o.parent not in obiekty:
            o.location = (o.location - Vector((sr.x, sr.y, lo.z))) * k + Vector((xy[0], xy[1], 0))
            o.scale = o.scale * k


def material_alu(nazwa, kolor, szorstkosc):
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, _ = mk._uzyj(m)
    pb.inputs["Base Color"].default_value = (*kolor, 1)
    pb.inputs["Metallic"].default_value = 1.0
    # Opis obejmuje: piaskowane aluminium: drobny szum w szorstkosci i wysokosci.
    tc = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 4000
    nz.inputs["Detail"].default_value = 2
    lt.new(tc.outputs["Object"], nz.inputs["Vector"])
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = szorstkosc * 0.85
    mr.inputs["To Max"].default_value = szorstkosc * 1.15
    lt.new(nz.outputs["Fac"], mr.inputs["Value"])
    lt.new(mr.outputs["Result"], pb.inputs["Roughness"])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = 0.08
    bu.inputs["Distance"].default_value = 0.00002
    lt.new(nz.outputs["Fac"], bu.inputs["Height"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    return m


def material_ekranu(nazwa, obraz_):
    """Opis obejmuje: wyswietlacz: emisja z obrazu pod szyba (odbicie Fresnela i lekkie odbicie otoczenia)."""
    m = bpy.data.materials.new(nazwa)
    n, lt, pb, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    t = mk.tex_obraz(n, lt, mk.obraz(obraz_), tc.outputs["UV"], "Linear")
    pb.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1)
    pb.inputs["Roughness"].default_value = 0.35
    lt.new(t.outputs["Color"], pb.inputs["Emission Color"])
    pb.inputs["Emission Strength"].default_value = 1.35 * a.jasnosc_ekranu
    pb.inputs["Coat Weight"].default_value = 1.0
    pb.inputs["Coat Roughness"].default_value = 0.015
    pb.inputs["Coat IOR"].default_value = 1.52
    pb.inputs["Specular IOR Level"].default_value = 0.0
    return m


srebro = a.obudowa == "srebrny"
m_alu = material_alu(
    "aluminium", (0.80, 0.80, 0.81) if srebro else (0.13, 0.135, 0.145), 0.3 if srebro else 0.36
)
m_alu_ciemne = material_alu("aluminium_ciemne", (0.55, 0.55, 0.56) if srebro else (0.08, 0.085, 0.09), 0.4)
m_klawisz = mk.material_prosty("klawisz", "#0E0E10", 0.42, Specular_IOR_Level=0.4)
m_studnia = mk.material_prosty("studnia", "#08080A", 0.6)
m_szklo_czarne = mk.material_prosty(
    "szklo_czarne", (0.004, 0.004, 0.005), 0.02, Coat_Weight=1.0, Coat_Roughness=0.01
)
m_gladzik = mk.material_prosty(
    "gladzik",
    (0.72, 0.72, 0.73) if srebro else (0.11, 0.115, 0.12),
    0.22,
    metal=0.6,
    Coat_Weight=0.5,
    Coat_Roughness=0.12,
)
m_zawias = mk.material_prosty("zawias", (0.03, 0.03, 0.035), 0.45, metal=0.5)
m_guma = mk.material_prosty("guma", "#101012", 0.8)

# Opis obejmuje: grafiki ekranow.
if a.ekran:
    ekran = a.ekran
elif a.logo:
    ekran, _ = mk.sklad(2880, 1800, a.kolor, a.logo, 0.5, 0.5, 0.14)
else:
    sys.exit("Podaj --ekran albo --logo")
if a.ekran_telefonu:
    ekran_tel = a.ekran_telefonu
elif a.logo:
    ekran_tel, _ = mk.sklad(780, 1688, a.kolor, a.logo, 0.5, 0.46, 0.34)
else:
    ekran_tel = ekran

# Poniższa sekcja obejmuje: laptop (14", 16:10).
LW, LD, LB, LL = 0.3125, 0.2215, 0.0092, 0.0058
laptop = rodzic("laptop", (-0.035, 0.03, 0), (0, 0, math.radians(-7)))
podst = pod(bryla("podstawa", LW, LD, LB, 0.009, 0.0016, m_alu, (0, 0, LB / 2 + 0.0008)), laptop)
for sx in (-1, 1):
    for sy in (-1, 1):
        pod(
            bryla(
                "nozka", 0.018, 0.006, 0.0008, 0.003, 0.0002, m_guma, (sx * 0.12, sy * 0.085, 0.0004), seg=4
            ),
            laptop,
        )
ZT = LB + 0.0008  # Opis obejmuje: gorna powierzchnia podstawy.
# Opis obejmuje: studnia klawiatury i klawisze.
KW = 0.274
pod(plytka("studnia", KW + 0.004, 0.117, 0.003, m_studnia, (0, 0.0255, ZT + 0.00003)), laptop)
bm = bmesh.new()
u = KW / 14.5
gap = 0.0021
rzedy = [
    [1.0] * 14,
    [1] * 13 + [1.5],
    [1.5] + [1] * 12 + [1],
    [1.8] + [1] * 11 + [1.7],
    [2.3] + [1] * 10 + [2.2],
    [1, 1, 1, 1.25, 5.0, 1.25, 1, 1, 1, 1],
]
y = 0.0255 + 0.117 / 2 - 0.003
for ri, rz in enumerate(rzedy):
    h = (u * 0.5 if ri == 0 else u) - gap
    skala = KW / (sum(rz) * u) if ri == 0 else 1.0
    x = -KW / 2
    for wi, kw in enumerate(rz):
        wk = kw * u * skala
        if ri == 5 and wi >= 7:  # Strzalki: polowkowe gora/dol na srodku.
            if wi == 8:
                for dy in (h / 4 + gap / 4, -h / 4 - gap / 4):
                    r_ = bmesh.ops.create_cube(bm, size=1.0)
                    bmesh.ops.scale(bm, vec=(wk - gap, h / 2 - gap / 2, 0.0011), verts=r_["verts"])
                    bmesh.ops.translate(bm, vec=(x + wk / 2, y - h / 2 + dy, ZT + 0.00055), verts=r_["verts"])
                x += wk
                continue
            hh = h / 2 - gap / 2
            r_ = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(wk - gap, hh, 0.0011), verts=r_["verts"])
            bmesh.ops.translate(bm, vec=(x + wk / 2, y - h + hh / 2, ZT + 0.00055), verts=r_["verts"])
            x += wk
            continue
        r_ = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(wk - gap, h, 0.0011), verts=r_["verts"])
        bmesh.ops.translate(bm, vec=(x + wk / 2, y - h / 2, ZT + 0.00055), verts=r_["verts"])
        x += wk
    y -= h + gap
me = bpy.data.meshes.new("klawisze")
bm.to_mesh(me)
bm.free()
kl = pod(mk.dodaj(bpy.data.objects.new("klawisze", me)), laptop)
b = kl.modifiers.new("faza", "BEVEL")
b.width = 0.0007
b.segments = 3
b.limit_method = "ANGLE"
me.shade_smooth()
kl.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
me.materials.append(m_klawisz)
# Gladzik.
pod(plytka("gladzik", 0.13, 0.081, 0.004, m_gladzik, (0, -0.068, ZT + 0.00004)), laptop)
# Zawias.
bpy.ops.mesh.primitive_cylinder_add(
    radius=0.0036,
    depth=0.25,
    vertices=32,
    location=(0, LD / 2 - 0.004, ZT - 0.0012),
    rotation=(0, math.radians(90), 0),
)
zw = bpy.context.object
zw.name = "zawias"
zw.data.materials.append(m_zawias)
zw.data.shade_smooth()
pod(zw, laptop)

# Klapa: zbudowana zamknieta (ekran w dol), obrot wokol tylnej krawedzi.
zaw = pod(rodzic("zawias_os", (0, LD / 2 - 0.0035, ZT + 0.0002), (math.radians(-a.otwarcie), 0, 0)), laptop)
klapa = pod(bryla("klapa", LW, LD, LL, 0.009, 0.0014, m_alu, (0, -LD / 2 + 0.0035, LL / 2 + 0.0001)), zaw)
# Opis obejmuje: szyba z ramka (czarna) i matryca 16:10.
pod(
    plytka(
        "ramka", LW - 0.0036, LD - 0.0036, 0.0075, m_szklo_czarne, (0, -LD / 2 + 0.0035, -0.00005), dol=True
    ),
    zaw,
)
DW = 0.2995
DH = DW / 1.6
pod(
    plytka(
        "matryca",
        DW,
        DH,
        0.0025,
        material_ekranu("ekran", ekran),
        (0, -LD / 2 + 0.0035 - 0.009, -0.00012),
        dol=True,
    ),
    zaw,
)
bpy.ops.mesh.primitive_circle_add(
    radius=0.0011, vertices=24, fill_type="NGON", location=(0, -LD + 0.0035 + 0.0042, -0.00013)
)
kam = bpy.context.object
kam.name = "kamerka"
kam.rotation_euler = (math.radians(180), 0, 0)
kam.data.materials.append(mk.material_prosty("kamerka", "#02030A", 0.05, Coat_Weight=1.0))
pod(kam, zaw)

# Poniższa sekcja obejmuje: telefon.
PW, PH, PT = 0.0716, 0.1476, 0.0078
tel = rodzic("telefon", (0.245, -0.075, 0), (0, 0, math.radians(18)))
m_rama = material_alu("rama", (0.86, 0.86, 0.87) if srebro else (0.2, 0.2, 0.21), 0.16)
m_plecy = mk.material_prosty(
    "plecy", (0.78, 0.78, 0.77) if srebro else (0.05, 0.05, 0.055), 0.45, Coat_Weight=1.0, Coat_Roughness=0.25
)
korpus = pod(bryla("korpus", PW, PH, PT, 0.0105, 0.0014, m_rama, (0, 0, PT / 2)), tel)
if a.telefon == "przodem":
    pod(plytka("szyba_tel", PW - 0.0012, PH - 0.0012, 0.0099, m_szklo_czarne, (0, 0, PT + 0.00003)), tel)
    pod(
        plytka(
            "wyswietlacz",
            PW - 0.0048,
            PH - 0.0048,
            0.0082,
            material_ekranu("ekran_tel", ekran_tel),
            (0, 0, PT + 0.00006),
        ),
        tel,
    )
    # Opis obejmuje: wyspa dynamiczna (czarna pigulka).
    pod(
        plytka("wyspa_dyn", 0.0105, 0.0031, 0.00155, m_szklo_czarne, (0, PH / 2 - 0.0082, PT + 0.00008), n=6),
        tel,
    )
else:
    pod(plytka("plecy", PW - 0.0012, PH - 0.0012, 0.0099, m_plecy, (0, 0, PT + 0.00003)), tel)
    wy = pod(
        bryla(
            "wyspa",
            0.033,
            0.034,
            0.0012,
            0.0075,
            0.0005,
            m_plecy,
            (-PW / 2 + 0.0205, PH / 2 - 0.0205, PT + 0.0006),
        ),
        tel,
    )
    m_obiektyw = mk.material_prosty(
        "obiektyw", (0.005, 0.006, 0.01), 0.02, Coat_Weight=1.0, Coat_Roughness=0.0
    )
    for ox, oy in ((-0.0078, 0.0078), (-0.0078, -0.0078), (0.0078, 0.0)):
        bpy.ops.mesh.primitive_cylinder_add(
            radius=0.0058,
            depth=0.0014,
            vertices=48,
            location=(-PW / 2 + 0.0205 + ox, PH / 2 - 0.0205 + oy, PT + 0.0017),
        )
        pier = bpy.context.object
        pier.data.materials.append(m_rama)
        pier.data.shade_smooth()
        bb = pier.modifiers.new("f", "BEVEL")
        bb.width = 0.0003
        bb.segments = 2
        bb.limit_method = "ANGLE"
        pod(pier, tel)
        bpy.ops.mesh.primitive_circle_add(
            radius=0.0047,
            vertices=48,
            fill_type="NGON",
            location=(-PW / 2 + 0.0205 + ox, PH / 2 - 0.0205 + oy, PT + 0.00242),
        )
        so = bpy.context.object
        so.data.materials.append(m_obiektyw)
        pod(so, tel)
# Opis obejmuje: przyciski boczne.
for x, yb, dl in (
    (PW / 2 + 0.0003, 0.028, 0.016),
    (-PW / 2 - 0.0003, 0.035, 0.009),
    (-PW / 2 - 0.0003, 0.018, 0.009),
):
    pod(bryla("przycisk", 0.0012, dl, 0.0022, 0.0005, 0.0003, m_rama, (x, yb, PT / 2), seg=4), tel)

# Poniższa sekcja obejmuje: rekwizyty i otoczenie.
mk.podloze(a, rozmiar=4.0)
if a.sciana != "brak":
    ms = (
        mk.material_pbr("sciana", a.sciana)
        if a.sciana != "studio"
        else mk.material_prosty("sciana", a.kolor_tla, 0.8)
    )
    sc = mk.plaszczyzna("sciana", 4.0, 2.0, ms, poz=(0, 0.75, 1.0), rot=(math.radians(90), 0, 0))
if a.rekwizyty == "tak":
    try:
        roslina = mk.importuj_gltf("potted_plant_02", poz=(0, 0, 0), rot_z=math.radians(30))
        dopasuj(roslina, 0.36, (-0.36, 0.30))
    except SystemExit:
        pass
    # Opis obejmuje: kubek ceramiczny.
    m_cer = mk.material_prosty(
        "ceramika", "#EDEAE4" if srebro else "#2A2A2E", 0.12, Coat_Weight=0.6, Coat_Roughness=0.05
    )
    bpy.ops.mesh.primitive_cylinder_add(radius=0.041, depth=0.092, vertices=96, location=(0.29, 0.19, 0.046))
    ku = bpy.context.object
    ku.name = "kubek"
    bm = bmesh.new()
    bm.from_mesh(ku.data)
    top = [f for f in bm.faces if f.normal.z > 0.9]
    bmesh.ops.delete(bm, geom=top, context="FACES_ONLY")
    bm.to_mesh(ku.data)
    bm.free()
    so = ku.modifiers.new("scianka", "SOLIDIFY")
    so.thickness = 0.004
    so.offset = -1
    bb = ku.modifiers.new("faza", "BEVEL")
    bb.width = 0.0015
    bb.segments = 4
    bb.limit_method = "ANGLE"
    ku.data.shade_smooth()
    ku.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    ku.data.materials.append(m_cer)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.024,
        minor_radius=0.0055,
        major_segments=48,
        minor_segments=16,
        location=(0.29 + 0.046, 0.19, 0.05),
        rotation=(math.radians(90), 0, 0),
    )
    ucho = bpy.context.object
    ucho.scale = (0.8, 1.0, 1.15)
    ucho.data.shade_smooth()
    ucho.data.materials.append(m_cer)
    # Kawa.
    bpy.ops.mesh.primitive_circle_add(
        radius=0.0368, vertices=64, fill_type="NGON", location=(0.29, 0.19, 0.078)
    )
    kawa = bpy.context.object
    kawa.data.materials.append(mk.material_prosty("kawa", (0.035, 0.018, 0.01), 0.05))

mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0.05, 0.1), skala=1.0, moc=120, azymut=-60, wysokosc=40)


def calosc():
    return mk.kamera_orbita(
        (0.03, 0.0, 0.075), 0.86, 12, 24, ogniskowa=50, przyslona=a.przyslona, fokus=(0.0, 0.05, 0.1)
    )


def detal():
    c = tel.matrix_world @ Vector((0, -0.01, PT))
    return mk.kamera_orbita(
        tuple(c),
        0.42,
        60,
        22,
        ogniskowa=85,
        przyslona=a.przyslona,
        fokus=tuple(tel.matrix_world @ Vector((0, 0.02, PT))),
    )


bpy.context.view_layer.update()
mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
