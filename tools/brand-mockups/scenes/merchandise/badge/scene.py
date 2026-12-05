# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/merchandise/badge/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Identyfikator na smyczy: karta PVC 54x86 mm z otworem, metalowy karabinczyk i smycz z nadrukiem ulozona na blacie.

Grafika karty: --karta w proporcjach 54:86 (na przykład 648x1032 px; gorne 7 mm zostaw na otwor 13x3 mm)
albo --logo + --kolor (sklad automatyczny). Smycz: tasma 20 mm, kolor --kolor-smyczy, nadruk powtarzany
--smycz-nadruk (PNG z przezroczystoscia, na przykład logo poziome) albo znak z --logo.
Ujecia: calosc (karta w petli smyczy z gory pod katem), detal (otwor, karabinczyk i grubosc karty z bliska).
Przyklad:
  mockup badge --karta identyfikator.png --smycz-nadruk logo-mono-white.png --ujecie oba -o id.png
  mockup badge --logo znak.png --kolor '#FBF9F7' --kolor-smyczy '#7B5CFF' --etui -o id.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Matrix, Vector

p = mk.parser(
    __doc__,
    blat="dab-jasny",
    hdri="studio_small_08",
    hdri_moc=0.35,
    przyslona=4.0,
    wykonczenie="satyna",
    kolor="#FBF9F7",
)
g = p.add_argument_group("identyfikator")
g.add_argument("--karta", help="grafika karty (54:86, pionowo)")
g.add_argument("--kolor-smyczy", default="#15131A", help="kolor tasmy smyczy (#RRGGBB)")
g.add_argument(
    "--smycz-nadruk",
    help="motyw nadruku smyczy (PNG z przezroczystoscia) powtarzany wzdluz tasmy; domyslnie --logo",
)
g.add_argument(
    "--kolor-nadruku", help="przebarwienie nadruku smyczy na jeden kolor (#RRGGBB); domyslnie kolory motywu"
)
g.add_argument("--odstep", type=float, default=30.0, help="odstep miedzy motywami nadruku smyczy (mm)")
g.add_argument(
    "--metal",
    default="chrom",
    choices=["chrom", "czarny", "mosiadz"],
    help="wykonczenie karabinczyka i zacisku",
)
g.add_argument("--etui", action="store_true", help="przezroczyste etui na karte")
g.add_argument("--obrot", type=float, default=-48.0, help="obrot calego ukladu na blacie (stopnie)")
g.add_argument("--kat", type=float, default=34.0, help="nachylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)

W, H, T = 0.054, 0.086, 0.00076  # Opis obejmuje: karta CR80, grubosc 0.76 mm.
R_ROG = 0.00318
SLOT_W, SLOT_H, SLOT_Y = 0.013, 0.003, H / 2 - 0.0046
TW, TT = 0.020, 0.0009  # Tasma: szerokosc, grubosc.

korzen = bpy.data.objects.new("uklad", None)
mk.dodaj(korzen)
korzen.rotation_euler = (0, 0, math.radians(a.obrot))
ROT = Matrix.Rotation(math.radians(a.obrot), 4, "Z")


def w_swiat(pt):
    return tuple(ROT @ Vector(pt))


def podepnij(ob):
    ob.parent = korzen
    return ob


# Poniższa sekcja obejmuje: karta.
def prostokat_zaokr(w, h, r, n=10, cx=0.0, cy=0.0):
    pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oy = cx + sx * (w / 2 - r), cy + sy * (h / 2 - r)
        for k in range(n + 1):
            t = math.radians(a0 + 90 * k / n)
            pts.append((ox + r * math.cos(t), oy + r * math.sin(t)))
    return pts


def krzywa_2d(nazwa, obrysy, grubosc, faza):
    cu = bpy.data.curves.new(nazwa, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(grubosc / 2 - faza, 1e-6) if grubosc > 0 else 0.0
    cu.bevel_depth = faza
    cu.bevel_resolution = 3
    for pts in obrysy:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (x, y) in enumerate(pts):
            sp.points[i].co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new(nazwa + "_k", cu)
    mk.dodaj(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    o = mk.dodaj(bpy.data.objects.new(nazwa, me))
    for pl in me.polygons:
        pl.use_smooth = abs(pl.normal.z) < 0.99
    # UV z polozenia w XY (0..1 w obrysie zewnetrznym).
    xs = [q[0] for q in obrysy[0]]
    ys = [q[1] for q in obrysy[0]]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uvl = me.uv_layers.new(name="UV")
    for pl in me.polygons:
        for li, vi in zip(pl.loop_indices, pl.vertices, strict=False):
            co = me.vertices[vi].co
            uvl.data[li].uv = ((co.x - x0) / (x1 - x0), (co.y - y0) / (y1 - y0))
    return o


auto = None
if a.karta:
    grafika_karty = a.karta
else:
    if not a.logo:
        sys.exit("Podaj --karta albo --logo")
    grafika_karty, auto = mk.sklad(648, 1032, a.kolor, a.logo, 0.5, 0.42, 0.42)

m_karta = mk.material_druku(
    "karta",
    grafika_karty,
    podloze="plastik",
    wykonczenie=a.wykonczenie,
    folia=mk.maska(a.folia, auto),
    kolor_folii=a.kolor_folii,
    tloczenie=mk.maska(a.tloczenie, auto),
    tloczenie_typ=a.tloczenie_typ,
    lakier=mk.maska(a.lakier, auto),
    glebokosc_mm=0.05,
    uv="UV",
)
m_spod = mk.material_prosty("karta_spod", "#F4F3F0", 0.3, Coat_Weight=0.3, Coat_Roughness=0.1)
m_rdzen = mk.material_prosty("karta_rdzen", "#EEEDE8", 0.38, Subsurface_Weight=0.0)

slot = prostokat_zaokr(SLOT_W, SLOT_H, SLOT_H / 2 - 1e-5, 8, 0, SLOT_Y)[::-1]
karta = krzywa_2d("karta", [prostokat_zaokr(W, H, R_ROG, 10), slot], T, 0.00018)
for m in (m_karta, m_spod, m_rdzen):
    karta.data.materials.append(m)
for pl in karta.data.polygons:
    pl.material_index = 0 if pl.normal.z > 0.995 else (1 if pl.normal.z < -0.995 else 2)
karta.location = (0, 0, T / 2)
podepnij(karta)

if a.etui:
    # Opis obejmuje: etui: cienka folia PVC nad karta (przezroczysta z odbiciem Fresnela), zgrzew na obwodzie lekko matowy.
    def material_folii(nazwa, mat):
        m = bpy.data.materials.new(nazwa)
        n, lt, pb, out = mk._uzyj(m)
        pb.inputs["Base Color"].default_value = (0.95, 0.96, 0.97, 1)
        pb.inputs["Roughness"].default_value = 0.05 + 0.3 * mat
        tr = n.new("ShaderNodeBsdfTransparent")
        lw = n.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.12 + 0.3 * mat
        mx = n.new("ShaderNodeMixShader")
        lt.new(lw.outputs["Fresnel"], mx.inputs["Fac"])
        lt.new(tr.outputs[0], mx.inputs[1])
        lt.new(pb.outputs[0], mx.inputs[2])
        lt.new(mx.outputs[0], out.inputs["Surface"])
        return m

    otw = prostokat_zaokr(SLOT_W + 0.0024, SLOT_H + 0.0018, SLOT_H / 2 + 0.0009, 8, 0, SLOT_Y)[::-1]
    EW, EH = W + 0.0044, H + 0.0044
    folia = krzywa_2d("etui", [prostokat_zaokr(EW, EH, 0.0045, 10), otw], 0.0, 0.0)
    folia.data.materials.append(material_folii("etui", 0.0))
    folia.location = (0, 0, T + 0.00012)
    podepnij(folia)
    zgrzew = krzywa_2d(
        "etui_zgrzew",
        [
            prostokat_zaokr(EW, EH, 0.0045, 10),
            prostokat_zaokr(W + 0.0008, H + 0.0008, R_ROG + 0.0004, 10)[::-1],
        ],
        0.00025,
        0.0001,
    )
    zgrzew.data.materials.append(material_folii("etui_zgrzew", 0.55))
    zgrzew.location = (0, 0, 0.00013)
    podepnij(zgrzew)

# Poniższa sekcja obejmuje: metal.
if a.metal == "chrom":
    m_metal = mk.material_prosty("metal", (0.88, 0.89, 0.9), 0.12, metal=1.0)
elif a.metal == "czarny":
    m_metal = mk.material_prosty(
        "metal", (0.05, 0.05, 0.055), 0.28, metal=1.0, Coat_Weight=0.4, Coat_Roughness=0.2
    )
else:
    m_metal = mk.material_prosty("metal", (0.91, 0.72, 0.42), 0.16, metal=1.0)


def rurka(nazwa, pkt, promienie, mat, cykl=True):
    """Opis obejmuje: drut (krzywa z przekrojem kolowym) przez punkty 3D; promienie w metrach."""
    cu = bpy.data.curves.new(nazwa, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.001
    cu.bevel_resolution = 5
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pkt) - 1)
    for i, (q, r) in enumerate(zip(pkt, promienie, strict=False)):
        sp.points[i].co = (*q, 1)
        sp.points[i].radius = r / 0.001
    sp.use_cyclic_u = cykl
    sp.use_smooth = True
    ob = mk.dodaj(bpy.data.objects.new(nazwa, cu))
    cu.materials.append(mat)
    return podepnij(ob)


def gladki(x0, x1, x):
    t = np.clip((x - x0) / (x1 - x0), 0, 1)
    return t * t * (3 - 2 * t)


# Karabinczyk (lobster): jajowata petla drutu, tyl grubszy (korpus), przod cienszy (zapadka).
Y0, LK = SLOT_Y - 0.0006, 0.021
pk, pr = [], []
N = 96
for i in range(N):
    th = 2 * math.pi * i / N
    u = 0.5 - 0.5 * math.cos(th)
    y = Y0 + LK * u
    hw = (0.0043 * (1 - u) + 0.0016 * u) * math.sin(th)
    r = 0.00125 if hw < 0 else 0.0008
    r *= 1.0 + 0.25 * u
    x = hw
    # Opis obejmuje: nad mostkiem karty (miedzy otworem a krawedzia) drut lezy na karcie.
    most = gladki(SLOT_Y + SLOT_H / 2 - 0.0006, SLOT_Y + SLOT_H / 2 + 0.0004, y) * (
        1 - gladki(H / 2 - 0.0004, H / 2 + 0.0012, y)
    )
    z = r + T * most + 0.00005
    pk.append((x, y, z))
    pr.append(r)
rurka("karabinczyk", pk, pr, m_metal)
# Opis obejmuje: dzwigienka zapadki.
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 0, 0), segments=24, ring_count=12)
dz = bpy.context.object
dz.name = "dzwignia"
dz.scale = (0.0011, 0.0024, 0.0009)
dz.location = (-0.0036, Y0 + LK * 0.62, 0.0021)
dz.rotation_euler = (0, 0, math.radians(-12))
dz.data.materials.append(m_metal)
dz.data.shade_smooth()
podepnij(dz)
# Opis obejmuje: obrotowa tuleja i oczko.
YB = Y0 + LK + 0.0022
bpy.ops.mesh.primitive_cylinder_add(
    radius=0.0019,
    depth=0.0052,
    vertices=32,
    location=(0, YB + 0.0022, 0.0019),
    rotation=(math.radians(90), 0, 0),
)
tul = bpy.context.object
tul.name = "tuleja"
tul.data.materials.append(m_metal)
tul.data.shade_smooth()
b = tul.modifiers.new("faza", "BEVEL")
b.width = 0.0005
b.segments = 3
b.limit_method = "ANGLE"
tul.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
podepnij(tul)
YR = YB + 0.0044 + 0.0026
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.0027, minor_radius=0.00072, major_segments=48, minor_segments=16, location=(0, YR, 0.00072)
)
ok = bpy.context.object
ok.name = "oczko"
ok.data.materials.append(m_metal)
ok.data.shade_smooth()
podepnij(ok)
# Opis obejmuje: zacisk tasmy z blaszka.
YZ = YR + 0.0027 + 0.0005
blaszka = mk.zaokraglony_prostopadloscian(
    "blaszka", 0.0062, 0.0065, 0.0009, 0.0003, m_metal, poz=(0, YZ + 0.0025, 0.00045), segmenty=3
)
podepnij(blaszka)
ZC_L = 0.011
YC = YZ + 0.0052 + ZC_L / 2
m_zacisk = mk.material_prosty(
    "metal_zacisk",
    (0.78, 0.79, 0.8)
    if a.metal == "chrom"
    else ((0.05, 0.05, 0.055) if a.metal == "czarny" else (0.85, 0.66, 0.38)),
    0.32,
    metal=1.0,
)
zacisk = mk.zaokraglony_prostopadloscian(
    "zacisk", 0.0232, ZC_L, 0.0034, 0.0009, m_zacisk, poz=(0, YC, 0.0017), segmenty=4
)
podepnij(zacisk)
# Opis obejmuje: przetloczenie na zacisku.
m_zac2 = mk.material_prosty(
    "metal_mat", (0.8, 0.8, 0.82) if a.metal == "chrom" else (0.06, 0.06, 0.06), 0.35, metal=1.0
)
for dx in (-0.0075, 0.0075):
    pr_ = mk.zaokraglony_prostopadloscian(
        "przetloczenie", 0.0045, 0.0062, 0.0003, 0.00012, m_zac2, poz=(dx, YC, 0.0034), segmenty=2
    )
    podepnij(pr_)


# Poniższa sekcja obejmuje: smycz (tasma po krzywej).
def catmull(pts, n_na_odc=40):
    pts = [np.array(q, float) for q in pts]
    ext = [2 * pts[0] - pts[1]] + pts + [2 * pts[-1] - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(n_na_odc):
            t = k / n_na_odc
            out.append(
                0.5
                * (
                    (2 * p1)
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3
                )
            )
    out.append(pts[-1])
    return np.array(out)


def probkuj(c, krok):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    s = np.arange(0, d[-1], krok)
    return np.stack([np.interp(s, d, c[:, 0]), np.interp(s, d, c[:, 1])], 1), s, d[-1]


def lza(t, szer, wys):
    """Petla w ksztalcie lzy: wierzcholek (t=0, 2pi) w zacisku, os +y."""
    x = szer * np.sin(t) * np.sin(t / 2) ** 0.8
    y = wys * (1 - np.cos(t)) / 2
    # Nieregularnosc ulozenia.
    x = x + 0.012 * np.sin(2 * t + 0.6) * np.sin(t / 2) ** 2 + 0.018 * np.sin(t) * np.sin(t / 2) ** 3
    y = y + 0.014 * np.sin(3 * t + 1.1) * np.sin(t / 2) ** 2
    x = x + 0.07 * (y / wys) ** 2 - 0.02 * np.sin(math.pi * y / wys)
    return np.stack([x, y], 1)


t_ = np.linspace(0, 2 * math.pi, 3000)
Y_TIP = YC + ZC_L / 2 + 0.004
petla = lza(t_, 0.13, 0.31) + np.array([0, Y_TIP])
petla = np.vstack([[[0, YC - 0.003], [0, YC + ZC_L / 2]], petla[1:-1], [[0, YC + ZC_L / 2], [0, YC - 0.003]]])
c = catmull(list(petla[::6]), 8)
xy, s, L = probkuj(c, 0.0012)
n = len(xy)
tang = np.gradient(xy, axis=0)
tang /= np.linalg.norm(tang, axis=1, keepdims=True)
norm = np.stack([-tang[:, 1], tang[:, 0]], 1)
# Skret tasmy o 180 st. na prawym luku (tasma staje na krawedzi i przewraca sie).
S_SKR = L * 0.22
fi = math.pi * gladki(S_SKR, S_SKR + 0.07, s)
# Wysokosc osi: w zacisku dwie warstwy, dalej opada na blat; koniec B lezy na A, dopoki sie pokrywaja.
zA = TT / 2 + (0.0012 - TT / 2) * (1 - gladki(0.0, 0.022, s))
zB = TT / 2 + (0.0012 + TT - TT / 2) * (1 - gladki(0.0, 0.022, L - s))
polowa = s < L / 2
z = np.where(polowa, zA, zB)
iA = np.where(polowa)[0]
iB = np.where(~polowa)[0]
for i in iB:
    dd = np.linalg.norm(xy[iA] - xy[i], axis=1)
    j = iA[np.argmin(dd)]
    nak = 1 - gladki(TW * 0.8, TW * 1.2, dd.min())
    z[i] = max(z[i], z[j] + TT * nak)
z = np.maximum(z, TT / 2 + 0.00002)
z = z + (TW / 2) * np.abs(np.sin(fi)) * 0.96


def tasma(nazwa, xy, z, norm, fi, s, L, szer, grub, mat):
    """Tasma: przekroj prostokatny z zaokraglonymi bokami, obrot przekroju fi wokol osi (skret)."""
    prof = []
    k = 12
    for i in range(k):
        prof.append((-szer / 2 + szer * i / (k - 1), grub / 2, i / (k - 1)))
    for j in range(1, 4):
        t = math.pi / 2 - math.pi * j / 4
        prof.append((szer / 2 - grub / 2 + grub / 2 * math.cos(t), grub / 2 * math.sin(t), 1.0))
    for i in range(k):
        prof.append((szer / 2 - szer * i / (k - 1), -grub / 2, 1 - i / (k - 1)))
    for j in range(1, 4):
        t = -math.pi / 2 - math.pi * j / 4
        prof.append((-szer / 2 + grub / 2 + grub / 2 * math.cos(t), grub / 2 * math.sin(t), 0.0))
    m = len(prof)
    V, F = [], []
    for i in range(len(xy)):
        cf, sf = math.cos(fi[i]), math.sin(fi[i])
        for v, h, _ in prof:
            vv, hh = v * cf - h * sf, v * sf + h * cf
            V.append((xy[i, 0] + norm[i, 0] * vv, xy[i, 1] + norm[i, 1] * vv, z[i] + hh))
    for i in range(len(xy) - 1):
        for j in range(m):
            a_ = i * m + j
            b_ = i * m + (j + 1) % m
            F.append((a_, b_, b_ + m, a_ + m))
    uv = {}
    for fi_, f in enumerate(F):
        for vi in f:
            i, j = divmod(vi, m)
            uv[(fi_, vi)] = (s[i] / L, prof[j][2])
    ob = mk.siatka(nazwa, V, F, uv, mat, gladko=True)
    return podepnij(ob)


# Opis obejmuje: nadruk tasmy: dlugie plotno (10 px/mm) z powtarzanym motywem.
PXMM = 10
cw, chh = int(L * 1000 * PXMM), int(TW * 1000 * PXMM)
plotno = np.ones((chh, cw, 3), np.float32) * mk.hex_srgb(a.kolor_smyczy)
alfa_nadr = np.zeros((chh, cw), np.float32)
motyw = a.smycz_nadruk or a.logo
if motyw:
    M = mk.piksele(motyw)
    if M[..., 3].min() > 0.99:
        M[..., 3] = 1 - M[..., :3].mean(axis=2)
    mh = int(chh * (0.5 if M.shape[1] / M.shape[0] > 2.5 else 0.62))
    mw = max(1, int(mh * M.shape[1] / M.shape[0]))
    M = mk.skaluj(M, mw, mh)
    if a.kolor_nadruku:
        M[..., :3] = mk.hex_srgb(a.kolor_nadruku)
    krok = mw + int(a.odstep * PXMM)
    y0 = (chh - mh) // 2
    x = int(0.02 * 1000 * PXMM)
    while x + mw < cw - 0.02 * 1000 * PXMM:
        al = M[..., 3:4]
        plotno[y0 : y0 + mh, x : x + mw] = plotno[y0 : y0 + mh, x : x + mw] * (1 - al) + M[..., :3] * al
        alfa_nadr[y0 : y0 + mh, x : x + mw] = np.maximum(alfa_nadr[y0 : y0 + mh, x : x + mw], al[..., 0])
        x += krok
sciezka_plotna = mk.zapisz_png(np.dstack([plotno, np.ones((chh, cw), np.float32)]), "smycz_plotno")
sciezka_nadr = mk.zapisz_png(alfa_nadr, "smycz_nadruk")


def material_tasmy():
    m = bpy.data.materials.new("tasma")
    n, lt, pb, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    t = mk.tex_obraz(n, lt, mk.obraz(sciezka_plotna), tc.outputs["UV"], "Linear")
    lt.new(t.outputs["Color"], pb.inputs["Base Color"])
    tn = mk.tex_obraz(n, lt, mk.obraz(sciezka_nadr, False), tc.outputs["UV"], "Linear")
    # Opis obejmuje: splot: prazki poprzeczne (co ~0.55 mm) + drobny szum.
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (L, TW, 1)
    lt.new(tc.outputs["UV"], mp.inputs["Vector"])
    wv = n.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "X"
    wv.inputs["Scale"].default_value = 290.0
    wv.inputs["Distortion"].default_value = 0.4
    wv.inputs["Detail"].default_value = 1.5
    lt.new(mp.outputs["Vector"], wv.inputs["Vector"])
    wv2 = n.new("ShaderNodeTexWave")
    wv2.wave_type = "BANDS"
    wv2.bands_direction = "Y"
    wv2.inputs["Scale"].default_value = 420.0
    lt.new(mp.outputs["Vector"], wv2.inputs["Vector"])
    mx = n.new("ShaderNodeMath")
    mx.operation = "MULTIPLY_ADD"
    mx.inputs[1].default_value = 0.35
    lt.new(wv2.outputs["Fac"], mx.inputs[0])
    lt.new(wv.outputs["Fac"], mx.inputs[2])
    # Opis obejmuje: nadruk splaszcza splot.
    inv = n.new("ShaderNodeMath")
    inv.operation = "MULTIPLY_ADD"
    inv.inputs[1].default_value = -0.7
    inv.inputs[2].default_value = 1.0
    lt.new(tn.outputs["Color"], inv.inputs[0])
    hm = n.new("ShaderNodeMath")
    hm.operation = "MULTIPLY"
    lt.new(mx.outputs[0], hm.inputs[0])
    lt.new(inv.outputs[0], hm.inputs[1])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.55
    bump.inputs["Distance"].default_value = 0.00012
    lt.new(hm.outputs[0], bump.inputs["Height"])
    lt.new(bump.outputs["Normal"], pb.inputs["Normal"])
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.62
    rr.inputs["To Max"].default_value = 0.42
    lt.new(tn.outputs["Color"], rr.inputs["Value"])
    lt.new(rr.outputs["Result"], pb.inputs["Roughness"])
    pb.inputs["Sheen Weight"].default_value = 0.35
    pb.inputs["Sheen Roughness"].default_value = 0.35
    lt.new(t.outputs["Color"], pb.inputs["Sheen Tint"])
    pb.inputs["Specular IOR Level"].default_value = 0.35
    return m


tasma("smycz", xy, z, norm, fi, s, L, TW, TT, material_tasmy())

# Poniższa sekcja obejmuje: otoczenie.
mk.podloze(a, rozmiar=3.0)
mk.swiat(a)
cel = w_swiat((0, 0.0, 0))
mk.oswietlenie_stolowe(a, cel=cel, skala=0.5, moc=150, azymut=-55, wysokosc=46)


def calosc():
    return mk.kamera_orbita(
        w_swiat((0.004, 0.058, 0)),
        0.46,
        6,
        90 - a.kat,
        ogniskowa=50,
        przyslona=a.przyslona,
        fokus=w_swiat((0, 0.03, 0.001)),
    )


def detal():
    f = w_swiat((0.0, SLOT_Y - 0.0015, 0.001))
    return mk.kamera_orbita(
        w_swiat((0.004, SLOT_Y - 0.004, 0)),
        0.17,
        a.obrot + 28,
        22,
        ogniskowa=100,
        przyslona=max(a.przyslona * 1.6, 5.6) if a.przyslona else 0,
        fokus=f,
    )


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
