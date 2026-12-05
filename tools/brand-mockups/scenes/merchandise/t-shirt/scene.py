# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/brand-mockups/scenes/merchandise/t-shirt/scene.py
# Responsibility:   Implements scene.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Koszulka (t-shirt) ulozona plasko na blacie: dzianina z faldami, szwy i lamowka kolnierza, nadruk sitodrukiem albo haft.

Grafika: --nadruk (PNG z przezroczystoscia, dowolne proporcje; szerokosc na koszulce --szer-nadruku cm) albo --logo.
Koszulka rozmiar M: szerokosc w klatce 52 cm, dlugosc 72 cm. Kolor --kolor-koszulki, dzianina --dzianina.
Ujecia: calosc (flat lay z gory), detal (nadruk z bliska pod katem, widoczna faktura dzianiny).
Przyklad:
  mockup t-shirt --nadruk logo-pionowe-biale.png --kolor-koszulki '#1D1B22' --ujecie oba -o t-shirt.png
  mockup t-shirt --logo znak.png --kolor-koszulki '#FBF9F7' --technika haft --dzianina jersey_melange -o t-shirt.png
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
import bpy
import mk
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

p = mk.parser(__doc__, blat="tynk", hdri="studio_small_08", hdri_moc=0.25, przyslona=5.6)
g = p.add_argument_group("koszulka")
g.add_argument("--nadruk", help="grafika nadruku na piersi (PNG z przezroczystoscia); domyslnie --logo")
g.add_argument("--kolor-koszulki", default="#1D1B22", help="kolor dzianiny (#RRGGBB)")
g.add_argument(
    "--dzianina",
    default="cotton_jersey",
    help="tekstura dzianiny: cotton_jersey, jersey_melange (Poly Haven) albo 'proceduralna'",
)
g.add_argument("--technika", default="sitodruk", choices=["sitodruk", "haft"], help="technika znakowania")
g.add_argument("--szer-nadruku", type=float, default=24.0, help="szerokosc nadruku w cm")
g.add_argument(
    "--wys-nadruku", type=float, default=11.0, help="odleglosc gornej krawedzi nadruku od kolnierza (cm)"
)
g.add_argument("--metka", default="tak", choices=["tak", "nie"], help="metka z tylu przy kolnierzu")
g.add_argument("--kat", type=float, default=6.0, help="odchylenie kamery od pionu (ujecie calosc)")
a = mk.argumenty(p)
mk.nowa_scena(a)


# Poniższa sekcja obejmuje: obrys (polowa prawa, y=0 dol, y=0.72 gora).
def bez(p0, p1, p2, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * np.array(p0) + 2 * (1 - t) * t * np.array(p1) + t**2 * np.array(p2)


HPS = (0.092, 0.722)  # Opis obejmuje: punkt szyjny.
BARK = (0.232, 0.676)  # Opis obejmuje: koniec ramienia.
REK_G = (0.408, 0.584)  # Rekaw: naroznik gorny.
REK_D = (0.338, 0.428)  # Rekaw: naroznik dolny.
PACHA = (0.262, 0.490)
DOL = (0.262, 0.004)
Y_TYL = 0.704  # Dekolt tyl (srodek).
Y_PRZOD = 0.628  # Dekolt przod (srodek).

prawa = np.vstack(
    [
        bez((0.0, Y_TYL), (0.06, Y_TYL), HPS, 10)[:-1],
        bez(HPS, (0.16, 0.705), BARK, 12)[:-1],
        bez(BARK, (0.33, 0.645), REK_G, 12)[:-1],
        bez(REK_G, (0.372, 0.505), REK_D, 12)[:-1],
        bez(REK_D, (0.29, 0.455), PACHA, 10)[:-1],
        bez(PACHA, (0.266, 0.25), DOL, 30)[:-1],
        bez(DOL, (0.13, -0.004), (0.0, 0.0), 14)[:-1],
    ]
)
lewa = prawa[::-1] * np.array([-1, 1])
obrys = np.vstack([prawa, lewa[1:-1]])
# Opis obejmuje: lekka asymetria ulozenia.
obrys[:, 0] += 0.004 * np.sin(obrys[:, 1] * 9.0) + 0.0035 * np.sin(
    obrys[:, 1] * 21.0 + 0.4 * np.sign(obrys[:, 0])
)
obrys[:, 1] += 0.003 * np.sin(obrys[:, 0] * 14.0 + 1.0) * (obrys[:, 1] < 0.05)
obrys = obrys - np.array([0, 0.36])  # Srodek koszulki w poczatku ukladu.
X0, X1 = obrys[:, 0].min(), obrys[:, 0].max()
Y0, Y1 = obrys[:, 1].min(), obrys[:, 1].max()
Y_TYL -= 0.36
Y_PRZOD -= 0.36
HPS = (HPS[0], HPS[1] - 0.36)

# Dekolt (krawedz otworu): przod nizej, tyl 18 mm pod gorna krawedzia.
LAM = 0.018
dek_p = bez((HPS[0] - 0.004, HPS[1] - 0.006), (0.075, Y_PRZOD), (0.0, Y_PRZOD), 24)
dek_t = bez(
    (0.0, Y_TYL - LAM), (0.06, Y_TYL - LAM), (HPS[0] - 0.004 - LAM * 0.75, HPS[1] - 0.006 - LAM * 0.3), 18
)
otwor = np.vstack([dek_p[:-1], (dek_p[::-1] * [-1, 1])[:-1], (dek_t * [-1, 1])[::-1][:-1], dek_t[:-1]])


def w_wielokacie(pt, poly):
    x, y = pt[:, 0][:, None], pt[:, 1][:, None]
    x1, y1 = poly[:, 0][None], poly[:, 1][None]
    x2, y2 = np.roll(poly[:, 0], -1)[None], np.roll(poly[:, 1], -1)[None]
    c = ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1)
    return c.sum(1) % 2 == 1


def odl_do_lamanej(pt, poly, zamk=True):
    a_ = poly
    b_ = np.roll(poly, -1, 0) if zamk else poly[1:]
    if not zamk:
        a_ = poly[:-1]
    out = np.full(len(pt), 1e9)
    for i in range(0, len(pt), 4000):
        q = pt[i : i + 4000][:, None, :]
        ab = (b_ - a_)[None]
        aq = q - a_[None]
        t = np.clip((aq * ab).sum(2) / ((ab * ab).sum(2) + 1e-12), 0, 1)
        d = np.linalg.norm(aq - ab * t[..., None], axis=2)
        out[i : i + 4000] = d.min(1)
    return out


# Poniższa sekcja obejmuje: wysokosc powierzchni.
RPX = 0.002  # Raster 2 mm.
gx = np.arange(X0 - 0.03, X1 + 0.03, RPX)
gy = np.arange(Y0 - 0.03, Y1 + 0.03, RPX)
GX, GY = np.meshgrid(gx, gy)
pts_r = np.c_[GX.ravel(), GY.ravel()]
maska = w_wielokacie(pts_r, obrys).reshape(GX.shape).astype(np.float32)
puch = np.clip((mk.rozmyj(maska, 11) - 0.5) * 2.2, 0, 1)
puch = puch * puch * (3 - 2 * puch)
m_otw = w_wielokacie(pts_r, otwor).reshape(GX.shape).astype(np.float32)
wglebienie = mk.rozmyj(m_otw, 2)


def probka(tab, xy):
    fx = (xy[:, 0] - gx[0]) / RPX
    fy = (xy[:, 1] - gy[0]) / RPX
    x0 = np.clip(np.floor(fx).astype(int), 0, len(gx) - 2)
    y0 = np.clip(np.floor(fy).astype(int), 0, len(gy) - 2)
    tx = np.clip(fx - x0, 0, 1)
    ty = np.clip(fy - y0, 0, 1)
    return (
        tab[y0, x0] * (1 - tx) * (1 - ty)
        + tab[y0, x0 + 1] * tx * (1 - ty)
        + tab[y0 + 1, x0] * (1 - tx) * ty
        + tab[y0 + 1, x0 + 1] * tx * ty
    )


def grzbiet(xy, a_, b_, amp, szer):
    a_ = np.array(a_) - [0, 0.36]
    b_ = np.array(b_) - [0, 0.36]
    ab = b_ - a_
    aq = xy - a_
    t = np.clip((aq @ ab) / (ab @ ab), 0, 1)
    d = np.linalg.norm(aq - np.outer(t, ab), axis=1)
    return 1.5 * amp * np.exp(-((d / szer) ** 1.6)) * np.sin(np.pi * t) ** 0.7


FALDY = [  # Opis obejmuje: (poczatek, koniec, amplituda m, szerokosc m).
    ((0.25, 0.47), (0.08, 0.25), 0.0065, 0.018),
    ((0.21, 0.43), (0.03, 0.29), -0.0035, 0.013),
    ((-0.25, 0.47), (-0.06, 0.31), 0.0055, 0.016),
    ((-0.19, 0.40), (0.00, 0.22), -0.0030, 0.014),
    ((-0.24, 0.15), (0.19, 0.11), 0.0045, 0.024),
    ((-0.21, 0.075), (0.21, 0.085), -0.0030, 0.016),
    ((0.25, 0.60), (0.39, 0.53), 0.0050, 0.014),
    ((-0.24, 0.61), (-0.38, 0.545), 0.0040, 0.012),
    ((-0.29, 0.46), (-0.35, 0.585), 0.0035, 0.010),
    ((0.12, 0.66), (0.05, 0.55), 0.0025, 0.010),
    ((-0.12, 0.66), (-0.04, 0.56), 0.0022, 0.010),
    ((0.17, 0.02), (0.235, 0.24), 0.0032, 0.013),
    ((-0.10, 0.20), (-0.20, 0.33), 0.0028, 0.015),
    ((0.02, 0.36), (0.15, 0.40), -0.0018, 0.02),
    ((-0.11, 0.535), (0.13, 0.445), 0.0026, 0.016),
    ((-0.05, 0.585), (0.06, 0.60), -0.0012, 0.01),
]
KLEKSY = [
    ((0.10, 0.18), 0.05, 0.003),
    ((-0.12, 0.48), 0.06, -0.002),
    ((0.17, 0.33), 0.045, 0.0025),
    ((-0.16, 0.10), 0.05, 0.002),
]


def wysokosc(xy, z_otworem=True):
    P = probka(puch, xy)
    h = 0.0065 * P
    w = np.zeros(len(xy))
    for a_, b_, amp, sz in FALDY:
        w += grzbiet(xy, a_, b_, amp, sz)
    for c0, r0, amp in KLEKSY:
        w += amp * np.exp(-((np.linalg.norm(xy - (np.array(c0) - [0, 0.36]), axis=1) / r0) ** 2))
    w += 0.0014 * np.sin(xy[:, 0] * 23 + 0.7) * np.sin(xy[:, 1] * 17 + 1.3) + 0.0006 * np.sin(
        xy[:, 0] * 41 - xy[:, 1] * 29
    )
    h = h + w * P
    if z_otworem:
        h = h - 0.0042 * probka(wglebienie, xy) * P
    return 0.0022 + np.maximum(h, -0.0010)


# Poniższa sekcja obejmuje: siatka koszulki (CDT: obrys + siatka punktow).
KROK = 0.0042
ix = np.arange(X0, X1, KROK)
iy = np.arange(Y0, Y1, KROK)
IX, IY = np.meshgrid(ix, iy)
IY = IY + (np.arange(len(ix))[None, :] % 2) * KROK / 2
wn = np.c_[IX.ravel(), IY.ravel()]
wn = wn[w_wielokacie(wn, obrys)]
wn = wn[odl_do_lamanej(wn, obrys) > KROK * 0.6]
# Opis obejmuje: zageszczenie obrysu.
gesty = []
for i in range(len(obrys)):
    p0, p1 = obrys[i], obrys[(i + 1) % len(obrys)]
    k = max(1, int(np.linalg.norm(p1 - p0) / (KROK * 0.8)))
    for j in range(k):
        gesty.append(p0 + (p1 - p0) * j / k)
gesty = np.array(gesty)
nb = len(gesty)
wsp = [Vector((float(x), float(y))) for x, y in np.vstack([gesty, wn])]
V2, E2, F2, _, _, _ = delaunay_2d_cdt(wsp, [], [list(range(nb))], 1, 1e-7, False)
xy = np.array([[v.x, v.y] for v in V2])
zz = wysokosc(xy)
V = [(float(x), float(y), float(z)) for (x, y), z in zip(xy, zz, strict=False)]
uv_bbox = [((x - X0) / (X1 - X0), (y - Y0) / (Y1 - Y0)) for x, y in xy]
me = bpy.data.meshes.new("koszulka")
me.from_pydata(V, [], [list(f) for f in F2])
me.update()
for pl in me.polygons:
    if pl.normal.z < 0:
        pl.flip()
me.update()
uvA = me.uv_layers.new(name="UV")
# Opis obejmuje: nadruk: prostokat na piersi (UV_druk 0..1).
if a.nadruk:
    NADRUK = a.nadruk
elif a.logo:
    NADRUK = a.logo
else:
    NADRUK = None
szer_n = a.szer_nadruku / 100
if NADRUK:
    Nd = mk.piksele(NADRUK)
    if Nd[..., 3].min() > 0.99:
        sys.exit("--nadruk / --logo musi miec przezroczyste tlo (PNG z kanalem alfa)")
    wys_n = szer_n * Nd.shape[0] / Nd.shape[1]
    if wys_n > 0.30:
        wys_n = 0.30
        szer_n = wys_n * Nd.shape[1] / Nd.shape[0]
else:
    wys_n = 0.1
NY1 = Y_PRZOD - a.wys_nadruku / 100 + 0.035
NCX, NCY = 0.0, NY1 - wys_n / 2
uvB = me.uv_layers.new(name="UV_druk")
for pl in me.polygons:
    for li, vi in zip(pl.loop_indices, pl.vertices, strict=False):
        x, y = xy[vi]
        uvA.data[li].uv = uv_bbox[vi]
        uvB.data[li].uv = ((x - NCX) / szer_n + 0.5, (y - NCY) / wys_n + 0.5)
me.shade_smooth()
kosz = mk.dodaj(bpy.data.objects.new("koszulka", me))
so = kosz.modifiers.new("grubosc", "SOLIDIFY")
so.thickness = 0.0018
so.offset = -1
so.use_even_offset = True
so.use_rim = True

# Poniższa sekcja obejmuje: mapa szwow (0.5 mm/px) w UV "UV".
SPX = 0.0005
sw, sh = int((X1 - X0) / SPX), int((Y1 - Y0) / SPX)
wysz = np.zeros((sh, sw), np.float32)


def stempel(tab, pkt, wart):
    ixs = np.clip(((pkt[:, 0] - X0) / SPX).astype(int), 0, sw - 1)
    iys = np.clip(((pkt[:, 1] - Y0) / SPX).astype(int), 0, sh - 1)
    np.add.at(tab, (iys, ixs), wart)


def linia(pkt, gestosc=0.0001):
    out = []
    for i in range(len(pkt) - 1):
        k = max(1, int(np.linalg.norm(pkt[i + 1] - pkt[i]) / gestosc))
        for j in range(k):
            out.append(pkt[i] + (pkt[i + 1] - pkt[i]) * j / k)
    return np.array(out)


def rownolegla(pkt, odl):
    t = np.gradient(pkt, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return pkt + np.stack([-t[:, 1], t[:, 0]], 1) * odl


def sciegi(pkt, dl=0.0028, przerwa=0.0012):
    L_ = linia(pkt)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L_, axis=0), axis=1))]
    on = (s % (dl + przerwa)) < dl
    return L_[on]


rowek = np.zeros_like(wysz)
scieg = np.zeros_like(wysz)
podwojne = np.zeros_like(wysz)
for sx in (1, -1):
    # Opis obejmuje: szew wszycia rekawa (lekki luk).
    b = np.array(
        bez(
            (BARK[0] * sx, BARK[1] - 0.36),
            ((0.236 if sx > 0 else -0.236), 0.585 - 0.36),
            (PACHA[0] * sx, PACHA[1] - 0.36),
            40,
        )
    )
    stempel(rowek, linia(b), 1.0)
    # Podlozenie rekawa: dwa rzedy sciegu 16 i 22 mm od krawedzi.
    kr = np.array([[REK_G[0] * sx, REK_G[1] - 0.36], [REK_D[0] * sx, REK_D[1] - 0.36]])
    n_ = kr[1] - kr[0]
    n_ = np.array([-n_[1], n_[0]]) / np.linalg.norm(n_) * (1 if sx > 0 else -1)
    for d in (0.016, 0.0215):
        stempel(scieg, sciegi(kr + n_ * d * -1), 1.0)
    pas = np.array([kr[0] - n_ * 0.023, kr[1] - n_ * 0.023])
    # Opis obejmuje: obszar podwojnej dzianiny (podlozenie).
    for d in np.arange(0, 0.023, 0.0006):
        stempel(podwojne, linia(kr - n_ * d, 0.0004), 1.0)
# Podlozenie dolu.
dol = np.array([[X0 - 0.01, Y0], [X1 + 0.01, Y0]])
for d in (0.017, 0.0225):
    stempel(scieg, sciegi(dol + [0, d]), 1.0)
for d in np.arange(0, 0.0245, 0.0006):
    stempel(podwojne, linia(dol + [0, d], 0.0004), 1.0)
rowek = mk.rozmyj(np.minimum(rowek, 1), 2)
scieg = mk.rozmyj(np.minimum(scieg, 1), 1)
podwojne = mk.rozmyj(np.minimum(podwojne, 1), 3)
mapa_w = np.clip(0.5 - rowek * 0.9 + scieg * 0.5 + podwojne * 0.18 - (scieg > 0.05) * 0.0, 0, 1)
sciezka_szwy = mk.zapisz_png(mapa_w.astype(np.float32), "szwy")


# Poniższa sekcja obejmuje: materialy.
def wezly_dzianiny(n, lt, pb, kolor, wektor_obj, sila_n=0.7, skala=0.24):
    """Kolor, szorstkosc i normalna dzianiny (Poly Haven albo proceduralnie) na Principled pb; zwraca wezel normalnej."""
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / skala,) * 3
    lt.new(wektor_obj, mp.inputs["Vector"])
    kol = mk.hex_lin(kolor)
    if a.dzianina != "proceduralna":
        _, P = mk._pliki_pbr("ph", a.dzianina)
        td = mk.tex_obraz(n, lt, mk.obraz(P["kolor"]), mp.outputs["Vector"], "Linear", "REPEAT")
        bw = n.new("ShaderNodeRGBToBW")
        lt.new(td.outputs["Color"], bw.inputs["Color"])
        # Opis obejmuje: jasnosc tekstury wzgledem sredniej: modulacja koloru (melanz silniej).
        srednia = 0.36 if a.dzianina == "cotton_jersey" else 0.30
        mm = n.new("ShaderNodeMath")
        mm.operation = "MULTIPLY"
        mm.inputs[1].default_value = 1 / srednia
        lt.new(bw.outputs["Val"], mm.inputs[0])
        pw = n.new("ShaderNodeMath")
        pw.operation = "POWER"
        pw.inputs[1].default_value = 0.8 if a.dzianina == "cotton_jersey" else 0.9
        lt.new(mm.outputs[0], pw.inputs[0])
        c = mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, kol, pw.outputs[0])
        tn = mk.tex_obraz(n, lt, mk.obraz(P["normalna"], False), mp.outputs["Vector"], "Linear", "REPEAT")
        nm = n.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = sila_n * 2.2
        lt.new(tn.outputs["Color"], nm.inputs["Color"])
        tr = mk.tex_obraz(n, lt, mk.obraz(P["szorstkosc"], False), mp.outputs["Vector"], "Linear", "REPEAT")
        lt.new(tr.outputs["Color"], pb.inputs["Roughness"])
        return c, nm
    wv = n.new("ShaderNodeTexWave")
    wv.bands_direction = "Y"
    wv.inputs["Scale"].default_value = 330
    wv.inputs["Distortion"].default_value = 2.0
    wv.inputs["Detail"].default_value = 3
    lt.new(mp.outputs["Vector"], wv.inputs["Vector"])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Distance"].default_value = 0.0002
    bu.inputs["Strength"].default_value = 0.5 * sila_n
    lt.new(wv.outputs["Fac"], bu.inputs["Height"])
    pb.inputs["Roughness"].default_value = 0.85
    return kol, bu


def material_koszulki():
    m = bpy.data.materials.new("dzianina")
    n, lt, pb, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    kol, nm = wezly_dzianiny(n, lt, pb, a.kolor_koszulki, tc.outputs["Object"])
    pb.inputs["Sheen Weight"].default_value = 0.45
    pb.inputs["Sheen Roughness"].default_value = 0.45
    pb.inputs["Sheen Tint"].default_value = (0.85, 0.85, 0.85, 1)
    pb.inputs["Specular IOR Level"].default_value = 0.3
    # Opis obejmuje: szwy: mapa wysokosci w UV.
    uvn = n.new("ShaderNodeUVMap")
    uvn.uv_map = "UV"
    ts = mk.tex_obraz(n, lt, mk.obraz(sciezka_szwy, False), uvn.outputs["UV"], "Linear")
    bs = n.new("ShaderNodeBump")
    bs.inputs["Distance"].default_value = 0.0012
    bs.inputs["Strength"].default_value = 1.0
    lt.new(ts.outputs["Color"], bs.inputs["Height"])
    lt.new(nm.outputs["Normal"], bs.inputs["Normal"])
    normal_tkaniny = bs.outputs["Normal"]
    if isinstance(kol, tuple):
        pb.inputs["Base Color"].default_value = kol
    else:
        lt.new(kol, pb.inputs["Base Color"])
    lt.new(normal_tkaniny, pb.inputs["Normal"])
    if not NADRUK:
        return m
    # Opis obejmuje: nadruk w UV_druk (poza prostokatem przezroczysty).
    uvd = n.new("ShaderNodeUVMap")
    uvd.uv_map = "UV_druk"
    tdr = mk.tex_obraz(n, lt, mk.obraz(NADRUK), uvd.outputs["UV"], "Cubic", "CLIP")
    alfa = tdr.outputs["Alpha"]
    pd = n.new("ShaderNodeBsdfPrincipled")
    lt.new(tdr.outputs["Color"], pd.inputs["Base Color"])
    if a.technika == "sitodruk":
        # Opis obejmuje: farba plastizolowa: polmat, splaszcza splot, ale podaza za faldami (ta sama geometria).
        nm2 = n.new("ShaderNodeNormalMap")
        nm2.inputs["Strength"].default_value = 1.3
        if nm.bl_idname == "ShaderNodeNormalMap":
            lt.new(nm.inputs["Color"].links[0].from_socket, nm2.inputs["Color"])
        bd = n.new("ShaderNodeBump")
        bd.inputs["Distance"].default_value = 0.00012
        bd.inputs["Strength"].default_value = 0.6
        lt.new(alfa, bd.inputs["Height"])
        lt.new(nm2.outputs["Normal"], bd.inputs["Normal"])
        # Opis obejmuje: drobne pekniecia/ziarno farby.
        nz = n.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 1400
        nz.inputs["Detail"].default_value = 3
        lt.new(tc.outputs["Object"], nz.inputs["Vector"])
        rr = n.new("ShaderNodeMapRange")
        rr.inputs["To Min"].default_value = 0.42
        rr.inputs["To Max"].default_value = 0.62
        lt.new(nz.outputs["Fac"], rr.inputs["Value"])
        lt.new(rr.outputs["Result"], pd.inputs["Roughness"])
        lt.new(bd.outputs["Normal"], pd.inputs["Normal"])
        pd.inputs["Specular IOR Level"].default_value = 0.45
        pd.inputs["Sheen Weight"].default_value = 0.1
    else:
        # Opis obejmuje: haft: nitki satynowe (skosne grzbiety ~0.8 mm) na wypuklej podkladce; wysokosc liczona w numpy.
        Mk = np.clip(Nd[..., 3], 0, 1).astype(np.float32)
        hN, wN = Mk.shape
        px_m = wN / szer_n
        ms = np.clip(mk.rozmyj(Mk, max(2, int(0.0009 * px_m))) * 1.6, 0, 1)
        yy, xx = np.mgrid[0:hN, 0:wN].astype(np.float32)
        faza = ((xx * 0.8 + yy * 0.6) / (0.0008 * px_m)) % 1.0
        nitka = np.sin(np.pi * faza) ** 0.6
        wys_h = ms * 0.8 + Mk * 0.2 * nitka
        tm = mk.tex_obraz(
            n,
            lt,
            mk.obraz(mk.zapisz_png(wys_h.astype(np.float32), "haft_wys"), False),
            uvd.outputs["UV"],
            "Linear",
            "CLIP",
        )
        tn_ = mk.tex_obraz(
            n,
            lt,
            mk.obraz(mk.zapisz_png((0.8 + 0.28 * nitka).astype(np.float32), "haft_nitki"), False),
            uvd.outputs["UV"],
            "Linear",
            "CLIP",
        )
        bd = n.new("ShaderNodeBump")
        bd.inputs["Distance"].default_value = 0.005
        bd.inputs["Strength"].default_value = 1.0
        lt.new(tm.outputs["Color"], bd.inputs["Height"])
        lt.new(bd.outputs["Normal"], pd.inputs["Normal"])
        cc = mk.mix_rgb_blend(n, lt, "MULTIPLY", 1.0, tdr.outputs["Color"], tn_.outputs["Color"])
        lt.new(cc, pd.inputs["Base Color"])
        pd.inputs["Roughness"].default_value = 0.32
        pd.inputs["Sheen Weight"].default_value = 0.5
        pd.inputs["Sheen Roughness"].default_value = 0.3
        pd.inputs["Specular IOR Level"].default_value = 0.6
        pd.inputs["Anisotropic"].default_value = 0.6
    mx = n.new("ShaderNodeMixShader")
    lt.new(alfa, mx.inputs["Fac"])
    lt.new(pb.outputs["BSDF"], mx.inputs[1])
    lt.new(pd.outputs["BSDF"], mx.inputs[2])
    lt.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m


def material_sciagacza():
    """Lamowka kolnierza: dzianina 1x1 (prazki w poprzek tasmy) + scieg przy szwie."""
    m = bpy.data.materials.new("sciagacz")
    n, lt, pb, out = mk._uzyj(m)
    tc = n.new("ShaderNodeTexCoord")
    kol, nm = wezly_dzianiny(n, lt, pb, a.kolor_koszulki, tc.outputs["Object"], 0.4)
    if isinstance(kol, tuple):
        pb.inputs["Base Color"].default_value = kol
    else:
        lt.new(kol, pb.inputs["Base Color"])
    uvn = n.new("ShaderNodeUVMap")
    uvn.uv_map = "UV"
    sep = n.new("ShaderNodeSeparateXYZ")
    lt.new(uvn.outputs["UV"], sep.inputs[0])
    # Prazki: wzdluz u (dlugosc w m * 800 = ~1.25 mm).
    wv = n.new("ShaderNodeTexWave")
    wv.bands_direction = "X"
    wv.inputs["Scale"].default_value = DL_LAM / 0.00125
    wv.inputs["Distortion"].default_value = 0.0
    wv.wave_profile = "SIN"
    lt.new(uvn.outputs["UV"], wv.inputs["Vector"])
    # Opis obejmuje: scieg przy szwie (v ~ 0.85).
    wv2 = n.new("ShaderNodeTexWave")
    wv2.bands_direction = "X"
    wv2.wave_profile = "SAW"
    wv2.inputs["Scale"].default_value = DL_LAM / 0.0032
    lt.new(uvn.outputs["UV"], wv2.inputs["Vector"])
    pasek = n.new("ShaderNodeMapRange")
    pasek.interpolation_type = "SMOOTHSTEP"
    d = n.new("ShaderNodeMath")
    d.operation = "ABSOLUTE"
    s_ = n.new("ShaderNodeMath")
    s_.operation = "SUBTRACT"
    s_.inputs[1].default_value = 0.86
    lt.new(sep.outputs["Y"], s_.inputs[0])
    lt.new(s_.outputs[0], d.inputs[0])
    pasek.inputs["From Min"].default_value = 0.05
    pasek.inputs["From Max"].default_value = 0.0
    lt.new(d.outputs[0], pasek.inputs["Value"])
    st = n.new("ShaderNodeMath")
    st.operation = "LESS_THAN"
    st.inputs[1].default_value = 0.7
    lt.new(wv2.outputs["Fac"], st.inputs[0])
    sc_ = n.new("ShaderNodeMath")
    sc_.operation = "MULTIPLY"
    lt.new(st.outputs[0], sc_.inputs[0])
    lt.new(pasek.outputs["Result"], sc_.inputs[1])
    h = n.new("ShaderNodeMath")
    h.operation = "MULTIPLY_ADD"
    h.inputs[1].default_value = 0.8
    lt.new(sc_.outputs[0], h.inputs[0])
    lt.new(wv.outputs["Fac"], h.inputs[2])
    bu = n.new("ShaderNodeBump")
    bu.inputs["Distance"].default_value = 0.0004
    bu.inputs["Strength"].default_value = 0.9
    lt.new(h.outputs[0], bu.inputs["Height"])
    lt.new(nm.outputs["Normal"], bu.inputs["Normal"])
    lt.new(bu.outputs["Normal"], pb.inputs["Normal"])
    pb.inputs["Sheen Weight"].default_value = 0.45
    pb.inputs["Sheen Roughness"].default_value = 0.45
    pb.inputs["Specular IOR Level"].default_value = 0.3
    return m


# Poniższa sekcja obejmuje: lamowka kolnierza: tasma wokol otworu.
kol_ = np.vstack([otwor, otwor[:1]])
Ls = np.r_[0, np.cumsum(np.linalg.norm(np.diff(kol_, axis=0), axis=1))]
DL_LAM = Ls[-1]
sp_ = np.arange(0, DL_LAM, 0.0015)
c_ = np.stack([np.interp(sp_, Ls, kol_[:, 0]), np.interp(sp_, Ls, kol_[:, 1])], 1)
# Wygladzenie.
for _ in range(3):
    c_ = (np.roll(c_, 1, 0) + 2 * c_ + np.roll(c_, -1, 0)) / 4
t_ = np.roll(c_, -1, 0) - np.roll(c_, 1, 0)
t_ /= np.linalg.norm(t_, axis=1, keepdims=True)
nz_ = np.stack([t_[:, 1], -t_[:, 0]], 1)  # Opis obejmuje: na zewnatrz otworu (obieg przeciwny do zegara).
if w_wielokacie(c_[:1] + nz_[:1] * 0.005, otwor)[0]:
    nz_ = -nz_
K = 14
Vl, Fl, UVl = [], [], {}
for i in range(len(c_)):
    for j in range(K):
        v = j / (K - 1)  # Opis obejmuje: 0 = krawedz otworu, 1 = szew.
        pxy = c_[i] + nz_[i] * (LAM * v - 0.0005)
        prof = math.sin(math.pi * min(1.0, v * 1.15 + 0.08)) ** 0.5
        Vl.append((pxy, 0.0012 * prof - 0.0016 * (1 - v) ** 3, v))
xyl = np.array([q[0] for q in Vl])
zl = wysokosc(xyl, z_otworem=False)
Vw = [(float(q[0][0]), float(q[0][1]), float(z + q[1] + 0.0006)) for q, z in zip(Vl, zl, strict=False)]
nn = len(c_)
for i in range(nn):
    for j in range(K - 1):
        a_ = i * K + j
        b_ = ((i + 1) % nn) * K + j
        Fl.append((a_, b_, b_ + 1, a_ + 1))
for fi, f in enumerate(Fl):
    i0 = divmod(f[0], K)[0]
    for vi in f:
        i, j = divmod(vi, K)
        UVl[(fi, vi)] = (1.0 if (i == 0 and i0 == nn - 1) else sp_[i] / DL_LAM, j / (K - 1))
lam = mk.siatka("lamowka", Vw, Fl, UVl, None, gladko=True)
lam.data.uv_layers[0].name = "UV"
for pl in lam.data.polygons:
    if pl.normal.z < 0:
        pl.flip()
so2 = lam.modifiers.new("grubosc", "SOLIDIFY")
so2.thickness = 0.0012
so2.offset = -1

m_kosz = material_koszulki()
kosz.data.materials.append(m_kosz)
lam.data.materials.append(material_sciagacza())

# Opis obejmuje: metka (tkana) przy tylnym kolnierzu.
if a.metka == "tak":
    MW, MH = 0.032, 0.016
    if a.logo:
        L_ = mk.piksele(a.logo)
        L_[..., :3] = mk.hex_srgb("#15131A") if mk.jasnosc(a.kolor_koszulki) < 0.5 else mk.hex_srgb("#FBF9F7")
        tmp = mk.zapisz_png(L_, "metka_znak")
        met, _ = mk.sklad(
            640, 320, "#F3F0EA" if mk.jasnosc(a.kolor_koszulki) < 0.5 else "#1D1B22", tmp, 0.5, 0.5, 0.26
        )
        m_met = mk.material_druku("metka", met, podloze="tkanina", wykonczenie="satyna")
    else:
        m_met = mk.material_prosty("metka", "#F3F0EA", 0.6)
    ym = Y_TYL - LAM - MH / 2 + 0.002
    zm = float(wysokosc(np.array([[0.0, ym]]))[0]) + 0.0003
    mo = mk.kartka(
        "metka",
        MW,
        MH,
        m_met,
        grubosc=0.0003,
        poz=(0.0, ym, zm),
        rot_z=math.radians(1.5),
        podzial=12,
        falowanie=0.0004,
    )

# Poniższa sekcja obejmuje: otoczenie.
mk.podloze(a, rozmiar=5.0)
mk.swiat(a)
mk.oswietlenie_stolowe(a, cel=(0, 0, 0), skala=1.5, moc=80, azymut=-70, wysokosc=34)
# Swiatlo skosne wydobywajace faldy.
mk.swiatlo(
    "skosne", (0, 0, 0), -95 + a.kat_swiatla, 16, 2.4, 210 * a.swiatlo, rozmiar=0.35, kolor=(1.0, 0.97, 0.93)
)


def calosc():
    return mk.kamera_orbita(
        (0.0, 0.004, 0),
        1.72,
        0,
        90 - a.kat,
        ogniskowa=50,
        przyslona=max(a.przyslona, 8.0) if a.przyslona else 0,
        fokus=(0, 0, 0.005),
    )


def detal():
    c = (NCX + 0.015, NCY + wys_n * 0.05, 0.006)
    return mk.kamera_orbita(c, 0.42, -24, 36, ogniskowa=100, przyslona=a.przyslona, fokus=c)


mk.renderuj(a, {"calosc": calosc, "detal": detal})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
